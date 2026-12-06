import type {Response} from 'express';
import {load} from 'cheerio';

import {query as defaultQuery} from '../../db/query.js';
import {
  checkRecipeCap,
  consumeAiCall,
  quotaExhaustedBody,
  refundAiCall,
  withRecipeCap,
} from '../../lib/aiMetering.js';
import type {EntitledRequest} from '../../middleware/loadEntitlement.js';
import {parseSchemaOrg} from '../../lib/parseSchemaOrg.js';
import {parseWithClaude} from '../../lib/parseWithClaude.js';
import {RecipeImportError} from '../../lib/recipeImportToInput.js';
import {prepareImportedRecipeInput} from '../../lib/prepareImportedRecipeInput.js';
import {saveNewRecipeFromInput} from '../../lib/saveRecipeFromInput.js';
import {ImportUrlSchema, validate} from '../../lib/schemas.js';
import {AiResponseParseError} from '../../lib/validate.js';
import {findDuplicateRecipe} from '../../lib/findDuplicateRecipe.js';
import {logger} from '../../lib/logger.js';
import {recordHandledFailure} from '../../lib/handledFailures.js';
import {serverLog} from '../../lib/posthogLogs.js';

import {duplicateRecipeBody} from './respondIfDuplicateImport.js';

type QueryFn = typeof defaultQuery;

// User-actionable URL-import failures (#297). These map to 422s here in
// the route instead of escaping to the global error handler, which can
// only emit the generic 'AI service error' / 'Internal server error'
// strings and gives the user nothing to act on.
const URL_IMPORT_FETCH_ERROR =
  "We couldn't fetch that page — the site may be blocking imports. Try pasting the recipe text instead.";
const URL_IMPORT_NO_RECIPE_ERROR =
  "Sorry, we weren't able to find the recipe on that page.";

// Some recipe sites refuse the bot user agent from datacenter IPs
// (#400: browneyedbaker.com answered 403 to EciperayBot while serving
// browsers normally, which surfaced to the user as a 500 before #297
// and as a fetch-failure 422 after it). When the site answers with a
// bot-style refusal, retry once with ordinary browser headers before
// giving up; a refusal of the browser request too is a genuine fetch
// failure and keeps the #297 422 mapping.
const BROWSER_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  'Accept-Language': 'en-US,en;q=0.9',
};
const BOT_REFUSAL_STATUSES = new Set([401, 403, 429]);

// Token-free fetch telemetry (#497): every URL-import fetch failure used
// to be indistinguishable from every other — fetchPage swallowed the
// Crawlbase outcome entirely, which is how the #476 fallback shipped
// "working" while never working end-to-end. Fetch errors now carry the
// outcome class only (HTTP status / timeout / network, plus the proxy's
// original-status where relevant) so fetchPage can log one structured
// line per fallback attempt. The log line never carries the token, the
// token-bearing proxy URL, or the target URL beyond its host.
type FetchErrorClass = 'http' | 'timeout' | 'network';

class FetchFailure extends Error {
  readonly status: number | null;
  readonly errorClass: FetchErrorClass;
  readonly originalStatus: number | null;

  constructor(
    message: string,
    status: number | null,
    errorClass: FetchErrorClass,
    originalStatus: number | null = null,
  ) {
    super(message);
    this.name = 'FetchFailure';
    this.status = status;
    this.errorClass = errorClass;
    this.originalStatus = originalStatus;
  }
}

const fetchErrorClassOf = (error: unknown): FetchErrorClass => {
  if (error instanceof FetchFailure) {
    return error.errorClass;
  }
  const name = (error as {name?: unknown} | null)?.name;
  return name === 'TimeoutError' || name === 'AbortError'
    ? 'timeout'
    : 'network';
};

const fetchStatusOf = (error: unknown): number | null =>
  error instanceof FetchFailure ? error.status : null;

const hostOf = (url: string): string => {
  try {
    return new URL(url).host;
    /* c8 ignore start -- the route validates the URL with z.url() before any hostOf call, so this fallback is defensive only */
  } catch {
    return 'unknown';
  }
  /* c8 ignore stop */
};

type FetchOutcomeFields = {
  event: 'url_import_fetch';
  host: string;
  directStatus: number | null;
  directErrorClass: FetchErrorClass;
  proxyOutcome: 'success' | 'failure' | 'skipped';
  proxyStatus: number | null;
  originalStatus: number | null;
  proxyErrorClass: FetchErrorClass | null;
  crawlbaseTokenPresent: boolean;
};

// Emit one fallback outcome to both observability pipelines: the pino
// logger (local + Fly stdout) and serverLog (PostHog, the production
// pipeline the rest of the server uses). serverLog attributes are
// scalars only, so absent statuses flatten to 'none'. Every field is
// an outcome class or a status — never the token, the proxy URL, or
// the target URL beyond its host.
const logFetchOutcome = (
  level: 'info' | 'warn',
  fields: FetchOutcomeFields,
  message: string,
) => {
  logger[level](fields, message);
  serverLog(level, message, {
    event: fields.event,
    host: fields.host,
    directStatus: fields.directStatus ?? 'none',
    directErrorClass: fields.directErrorClass,
    proxyOutcome: fields.proxyOutcome,
    proxyStatus: fields.proxyStatus ?? 'none',
    originalStatus: fields.originalStatus ?? 'none',
    proxyErrorClass: fields.proxyErrorClass ?? 'none',
    crawlbaseTokenPresent: fields.crawlbaseTokenPresent,
  });
  if (level === 'warn') {
    recordHandledFailure('recipe_import', fields.directErrorClass, {
      event: fields.event,
      host: fields.host,
    });
  }
};

const fetchDirect = async (url: string): Promise<string> => {
  const response = await fetch(url, {
    headers: {'User-Agent': 'EciperayBot/1.0'},
    signal: AbortSignal.timeout(10_000),
  });
  if (response.ok) {
    return response.text();
  }
  if (!BOT_REFUSAL_STATUSES.has(response.status)) {
    throw new FetchFailure(
      `Failed to fetch ${url}: ${response.status}`,
      response.status,
      'http',
    );
  }
  // Release the refused response's connection for reuse before retrying.
  await response.body?.cancel().catch(() => {
    // Best effort: releasing the connection must never mask the
    // fetch outcome that follows.
  });
  const retry = await fetch(url, {
    headers: BROWSER_HEADERS,
    signal: AbortSignal.timeout(10_000),
  });
  if (!retry.ok) {
    await retry.body?.cancel().catch(() => {
      // Best effort: releasing the connection must never mask the
      // fetch outcome that follows.
    });
    throw new FetchFailure(
      `Failed to fetch ${url}: ${retry.status}`,
      retry.status,
      'http',
    );
  }
  return retry.text();
};

// Crawlbase fallback (#476, Stephen's adjustment 2026-11-09): the proxy
// is used ONLY when the direct fetches above have already failed, so
// Crawlbase tokens are spent only on pages that block direct imports.
// When CRAWLBASE_TOKEN is unset the direct behavior is exactly as
// before. The token travels in the proxy request URL, so that URL is
// never logged and never appears in an error message.
// Crawlbase reports the origin's own status in a response header
// alongside its proxy status; a missing or unparsable header yields
// null and the proxy status alone decides.
const originalStatusOf = (headers: Headers): number | null => {
  const raw =
    headers.get('original-status') ?? headers.get('original_status');
  if (raw === null) {
    return null;
  }
  const parsed = Number(raw);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
};

// Crawlbase's own clients default to a 90s request timeout: rendering
// or proxying a slow origin routinely takes longer than the 30s budget
// this fallback originally allowed, so a slow proxy success was
// discarded as a timeout before it could return (#497).
export const CRAWLBASE_TIMEOUT_MS = 90_000;

type CrawlbaseResult = {
  html: string;
  proxyStatus: number;
  originalStatus: number | null;
};

const fetchViaCrawlbase = async (url: string): Promise<CrawlbaseResult> => {
  const token = process.env['CRAWLBASE_TOKEN']?.trim();
  /* c8 ignore next 3 -- fetchPage checks the token before calling fetchViaCrawlbase and re-checks are impossible here, so this guard is defensive only */
  if (!token) {
    throw new FetchFailure(`Failed to fetch ${url}`, null, 'network');
  }
  const proxyUrl = `https://api.crawlbase.com/?token=${encodeURIComponent(token)}&url=${encodeURIComponent(url)}`;
  const response = await fetch(proxyUrl, {
    signal: AbortSignal.timeout(CRAWLBASE_TIMEOUT_MS),
  });
  const originalStatus = originalStatusOf(response.headers);
  const originalFailed = originalStatus !== null && originalStatus >= 400;
  if (!response.ok || originalFailed) {
    await response.body?.cancel().catch(() => {
      // Best effort: releasing the connection must never mask the
      // fetch outcome that follows.
    });
    const status = originalFailed ? originalStatus : response.status;
    throw new FetchFailure(
      `Failed to fetch ${url}: ${status}`,
      response.status,
      'http',
      originalStatus,
    );
  }
  return {
    html: await response.text(),
    proxyStatus: response.status,
    originalStatus,
  };
};

const fetchPage = async (url: string): Promise<string> => {
  try {
    return await fetchDirect(url);
  } catch (directError) {
    const directFields = {
      event: 'url_import_fetch' as const,
      host: hostOf(url),
      directStatus: fetchStatusOf(directError),
      directErrorClass: fetchErrorClassOf(directError),
    };
    if (!process.env['CRAWLBASE_TOKEN']?.trim()) {
      // A missing token silently skipped the fallback before #497's
      // review round — indistinguishable in the logs from a fallback
      // that ran and failed. Record the skip (token presence only,
      // never the value) so the config question is answerable from
      // the logs alone.
      logFetchOutcome(
        'warn',
        {
          ...directFields,
          proxyOutcome: 'skipped',
          proxyStatus: null,
          originalStatus: null,
          proxyErrorClass: null,
          crawlbaseTokenPresent: false,
        },
        'URL import Crawlbase fallback skipped: token not configured',
      );
      throw directError;
    }
    try {
      const result = await fetchViaCrawlbase(url);
      logFetchOutcome(
        'info',
        {
          ...directFields,
          proxyOutcome: 'success',
          proxyStatus: result.proxyStatus,
          originalStatus: result.originalStatus,
          proxyErrorClass: null,
          crawlbaseTokenPresent: true,
        },
        'URL import fetch fell back to Crawlbase',
      );
      return result.html;
    } catch (proxyError) {
      // The direct failure is the user-relevant one; the proxy attempt
      // (and its token-bearing URL) must not leak into errors. The log
      // line here carries only outcome classes and statuses (#497).
      logFetchOutcome(
        'warn',
        {
          ...directFields,
          proxyOutcome: 'failure',
          proxyStatus: fetchStatusOf(proxyError),
          originalStatus:
            proxyError instanceof FetchFailure
              ? proxyError.originalStatus
              : null,
          proxyErrorClass: fetchErrorClassOf(proxyError),
          crawlbaseTokenPresent: true,
        },
        'URL import Crawlbase fallback failed',
      );
      throw directError;
    }
  }
};

const parseFromHtml = async (html: string, url: string) => {
  const $ = load(html);
  const schemaResult = parseSchemaOrg($);
  if (schemaResult) {
    return {...schemaResult, sourceUrl: url};
  }
  const pageText = $('body').text().replaceAll(/\s+/g, ' ').trim();
  return parseWithClaude(pageText, url);
};

export const importFromUrl = async (
  req: EntitledRequest,
  res: Response,
  queryFn: QueryFn,
) => {
  const body = validate(ImportUrlSchema, req, res);
  if (!body.ok) {
    return;
  }
  const {url, allowDuplicate} = body.data;
  // URL imports create recipes, so the Free recipe cap applies. Check up
  // front so we fail fast before fetching the page or burning AI quota; the
  // save below re-checks atomically against concurrent imports.
  const earlyCap = await checkRecipeCap(
    req.userId,
    req.entitlement.plan,
    queryFn,
  );
  if (!earlyCap.ok) {
    res
      .status(402)
      .json(quotaExhaustedBody('recipe_limit', earlyCap.used, earlyCap.limit));
    return;
  }
  // A fetch failure (non-OK status, blocked scraper, network error,
  // timeout) is the site's answer, not a server fault: report it as
  // such instead of letting it escape as a generic 500 (#297).
  let html: string;
  try {
    html = await fetchPage(url);
  } catch {
    res.status(422).json({error: URL_IMPORT_FETCH_ERROR});
    return;
  }
  // The schema.org path is free; only the Claude fallback burns AI quota.
  // The parse itself is synchronous and cheap, so check up front.
  const needsAi = parseSchemaOrg(load(html)) === null;
  let aiConsumed = false;
  let aiPeriodStart: string | undefined;
  if (needsAi) {
    const quota = await consumeAiCall(
      req.userId,
      req.entitlement.plan,
      queryFn,
      {unlimited: req.entitlement.unlimited},
    );
    if (!quota.ok) {
      res
        .status(402)
        .json({
          ...quotaExhaustedBody('ai_quota_exhausted', quota.used, quota.limit),
          message:
            'AI import quota exhausted for this month. Pages with recipe markup still import for free.',
        });
      return;
    }
    aiConsumed = true;
    aiPeriodStart = quota.periodStart;
  }
  try {
    const parsed = await parseFromHtml(html, url);
    const result = await withRecipeCap(
      req.userId,
      req.entitlement.plan,
      queryFn,
      async q => {
        const input = await prepareImportedRecipeInput({
          recipe: parsed,
          userId: req.userId,
          queryFn: q,
          options: {sourceUrl: url},
          // #609 tranche 2: the source page's narrative prose (above
          // all its description) is rewritten or dropped, never saved
          // verbatim. The source site's photograph is likewise never
          // assigned: neither parser maps a source image (see
          // parseSchemaOrg), so the saved recipe's imageUrl stays null
          // and the auto-image flow supplies one later.
          cleanDescription: true,
        });
        // An import whose steps all came back empty used to save
        // silently (#871); count it as a handled failure so the
        // data-quality signal exists even though the recipe itself saves.
        if (
          input.instructions.length === 0 ||
          input.instructions.every(step => step.body.trim().length === 0)
        ) {
          logger.warn(
            {event: 'url_import_parse', host: hostOf(url), outcome: 'empty_instructions'},
            'URL import produced no instruction steps with text',
          );
          serverLog('warn', 'URL import produced no instruction steps with text', {
            event: 'url_import_parse',
            host: hostOf(url),
            outcome: 'empty_instructions',
          });
          recordHandledFailure('recipe_import', 'empty_instructions', {
            event: 'url_import_parse',
            host: hostOf(url),
          });
        }
        // Duplicate warning (#296): checked inside the cap callback so a
        // warned import never saves; the match rides out as a sentinel
        // because this handler responds after the cap scope closes.
        const duplicate = allowDuplicate
          ? null
          : await findDuplicateRecipe(req.userId, input, q);
        if (duplicate) {
          return {kind: 'duplicate', duplicate} as const;
        }
        const saved = await saveNewRecipeFromInput(
          {userId: req.userId, supabaseUid: req.supabaseUid, input, createdVia: 'import_url'},
          q,
        );
        return {kind: 'saved', saved} as const;
      },
    );
    if (!result.ok) {
      res
        .status(402)
        .json(quotaExhaustedBody('recipe_limit', result.used, result.limit));
      return;
    }
    if (result.value.kind === 'duplicate') {
      // No AI refund on the duplicate path (#296): when the Claude
      // fallback consumed a call, the parse succeeded, so it stays
      // charged — refunding it would let repeated imports of an
      // already-owned recipe bypass the monthly quota (same as the
      // text/image paths). The schema.org path consumed no AI call.
      res.status(409).json(duplicateRecipeBody(result.value.duplicate));
      return;
    }
    const {recipeId, versionId, recipe} = result.value.saved;
    res.status(201).json({...recipe, recipeId, versionId});
  } catch (error) {
    if (aiConsumed) {
      await refundAiCall(req.userId, queryFn, aiPeriodStart);
    }
    if (error instanceof RecipeImportError) {
      res.status(422).json({error: error.message});
      return;
    }
    // The Claude fallback produced no schema-valid recipe from the
    // page text: the page doesn't contain a recipe (or not one the
    // parser can read). Say so instead of the global handler's
    // 'AI service error', which is reserved for genuine provider
    // failures (Anthropic.APIError still rethrows to it) (#297).
    if (error instanceof AiResponseParseError) {
      // Parse-stage outcome, logged token-free like the fetch stage
      // (#497): the page was fetched, but no recipe could be read
      // from it — distinct from every fetch failure above.
      logger.warn(
        {event: 'url_import_parse', host: hostOf(url), outcome: 'no_recipe'},
        'URL import fetched the page but found no readable recipe',
      );
      serverLog('warn', 'URL import fetched the page but found no readable recipe', {
        event: 'url_import_parse',
        host: hostOf(url),
        outcome: 'no_recipe',
      });
      recordHandledFailure('recipe_import', 'no_recipe', {
        event: 'url_import_parse',
        host: hostOf(url),
      });
      res.status(422).json({error: URL_IMPORT_NO_RECIPE_ERROR});
      return;
    }
    throw error;
  }
};
