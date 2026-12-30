import type {RecipeImport} from '@eciperay/types';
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
import {extractPageBodyText} from '../../lib/extractPageBodyText.js';
import {
  extractPageDescription,
  isUsableDescriptionText,
  NoUsableRecipeTextError,
} from '../../lib/extractPageDescription.js';
import {parseSchemaOrg, findEmptyRecipeShell} from '../../lib/parseSchemaOrg.js';
import {
  DynamicRecipeShellError,
  renderRecipePageHtml,
} from '../../lib/renderRecipePage.js';
import {parseWithClaude} from '../../lib/parseWithClaude.js';
import {RecipeImportError} from '../../lib/recipeImportToInput.js';
import {loadReferenceWeightsForImport} from '../../lib/importReferenceWeights.js';
import {prepareImportedRecipeInput} from '../../lib/prepareImportedRecipeInput.js';
import {logDroppedSourceTagNames} from '../../lib/resolveSourceTagIds.js';
import {saveNewRecipeFromInput} from '../../lib/saveRecipeFromInput.js';
import {ImportUrlSchema, validate} from '../../lib/schemas.js';
import {AiResponseParseError} from '../../lib/validate.js';
import {findDuplicateRecipe} from '../../lib/findDuplicateRecipe.js';
import {
  buildYouTubeImportText,
  fetchYouTubeVideoText,
  parseYouTubeVideoId,
  YouTubeImportError,
} from '../../lib/youtubeImport.js';
import {
  IMPORT_REWORD_CHANGE_SUMMARY,
  IMPORT_REWORD_FAILED_CHANGE_SUMMARY,
  tryRewordImportedRecipe,
} from '../../lib/rewordRecipe.js';
import {logger} from '../../lib/logger.js';
import {isAiRefusalText} from '../../lib/aiRefusal.js';
import {hasRecipeContent} from '../../lib/recipeContent.js';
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
// #873: the page carried nothing to extract from — no structured
// recipe data and no usable description text (the fallback source for
// video pages like Facebook Reels and TikTok). Name both missing
// sources so the failure is specific and actionable, not generic.
const URL_IMPORT_NO_DESCRIPTION_ERROR =
  "We couldn't find a recipe on that page — it has no structured recipe data and no recipe text in its description. If the recipe is in the video or post text, try pasting that text instead.";

// Body text shorter than this is a shell or a stub (a JS app shell, a
// login wall, a one-line placeholder), not page content a recipe could
// be read from: when the description fallback is also unusable, a
// parse failure on such a page is the #873 no-usable-text case.
const MIN_USABLE_PAGE_TEXT_LENGTH = 200;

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

// Bot-challenge interstitials (#1352): some sites answer a fetch with
// HTTP 200/202 and a challenge page instead of a refusal status —
// SiteGround's "Robot Challenge Screen" (a tiny meta-refresh body to
// /.well-known/sgcaptcha/), Cloudflare's "Just a moment" page, captcha
// interstitial hosts. The recipe may well exist behind the wall; the
// fetch simply never saw it, so these classify as the #297 blocked
// fetch, never as the #873 no-recipe case. Detection runs on the
// fetched HTML before any extraction or AI spend.
const BLOCKED_BY_SITE_ERROR_CODE = 'blocked_by_site';
const CHALLENGE_TARGET_MARKERS = [
  'sgcaptcha',
  '/cdn-cgi/challenge-platform',
] as const;
const CHALLENGE_TEXT_MARKERS = [
  'robot challenge',
  'just a moment',
  'checking the site connection security',
] as const;
// A body this small whose only content is a challenge script or
// redirect is an interstitial stub, never page content.
const MAX_CHALLENGE_STUB_LENGTH = 1024;

const isBotChallengePage = (html: string): boolean => {
  const lower = html.toLowerCase();
  if (
    CHALLENGE_TARGET_MARKERS.some(marker => lower.includes(marker)) ||
    CHALLENGE_TEXT_MARKERS.some(marker => lower.includes(marker))
  ) {
    return true;
  }
  // A meta-refresh (the interstitial's only move) pointing at a
  // captcha host, e.g. captcha.mysitearea.com.
  if (
    lower.includes('http-equiv="refresh"') &&
    lower.includes('captcha')
  ) {
    return true;
  }
  return (
    html.length < MAX_CHALLENGE_STUB_LENGTH &&
    (lower.includes('captcha') || lower.includes('challenge')) &&
    (lower.includes('refresh') || lower.includes('<script'))
  );
};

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
    // #1453: a Recipe node that lacks ingredients and/or instructions
    // is an empty shell — the site fills those fields in with a
    // client-side script at render time. Only then, render the page
    // once in the sandboxed renderer and re-extract from the rendered
    // HTML; static extraction stays the primary path and a complete
    // node never pays for a render. A shell the sandbox cannot fill
    // in fails with the honest dynamic-load error, never the generic
    // no-recipe message.
    const shell = findEmptyRecipeShell($);
    if (!shell) {
      return {...schemaResult, sourceUrl: url};
    }
    const renderedHtml = await renderRecipePageHtml(html, url);
    if (renderedHtml) {
      const rendered = load(renderedHtml);
      const renderedResult = parseSchemaOrg(rendered);
      if (renderedResult && !findEmptyRecipeShell(rendered)) {
        logger.info(
          {event: 'url_import_parse', host: hostOf(url), outcome: 'sandboxed_render'},
          'URL import recovered an empty-shell recipe via the sandboxed render fallback',
        );
        serverLog(
          'info',
          'URL import recovered an empty-shell recipe via the sandboxed render fallback',
          {event: 'url_import_parse', host: hostOf(url), outcome: 'sandboxed_render'},
        );
        return {...renderedResult, sourceUrl: url};
      }
    }
    throw new DynamicRecipeShellError(shell);
  }
  // No structured recipe: fall back to unstructured extraction through
  // the same Claude text-to-recipe path the pasted-text import uses.
  // Video pages (Facebook Reels, TikTok — #873) keep the recipe as
  // plain text in the video description, which lives in the page's
  // meta tags / embedded data rather than its rendered body (the body
  // of those pages is script noise or an empty shell), so the
  // description is extracted explicitly and placed FIRST: the parser
  // reads a bounded slice of the text, and the recipe must be inside
  // it. When neither source carries the recipe, the extracted body
  // text (#1222) is the remaining candidate. The sourceUrl stays the
  // original page URL either way, so a fallback import records the
  // same import_url provenance as a structured-data import.
  const description = extractPageDescription($);
  // #1222: pages with neither structured data nor a usable description
  // (smaller blogs that publish the recipe as ordinary post text) fall
  // back to the page body — but the extracted main content, with
  // boilerplate/nav stripped, not the raw body text: the raw text
  // buries the recipe under site chrome and script payloads, outside
  // the bounded slice the parser reads.
  const bodyText = extractPageBodyText($) ?? '';
  const pageTitle =
    $('meta[property="og:title"]').first().attr('content')?.trim() ??
    $('title').first().text().trim();
  const parts: string[] = [];
  if (pageTitle && !bodyText.includes(pageTitle)) {
    parts.push(pageTitle);
  }
  if (description && !bodyText.includes(description)) {
    parts.push(description);
  }
  if (bodyText) {
    parts.push(bodyText);
  }
  const pageText = parts.join('\n\n');
  if (pageText.length === 0) {
    // Nothing to extract from at all — fail specifically here instead
    // of spending a parse call on empty text (#873).
    throw new NoUsableRecipeTextError();
  }
  try {
    return await parseWithClaude(pageText, url);
  } catch (error) {
    // A parse failure on a page with no usable description and only a
    // stub of body text is the #873 case: neither extraction source
    // existed, so say exactly that instead of the generic no-recipe
    // message. A substantial body or a usable description means the
    // text was there and merely unreadable — the generic mapping in
    // the route still applies.
    if (
      error instanceof AiResponseParseError &&
      !isUsableDescriptionText(description) &&
      bodyText.length < MIN_USABLE_PAGE_TEXT_LENGTH
    ) {
      throw new NoUsableRecipeTextError();
    }
    throw error;
  }
};

const YOUTUBE_NO_RECIPE_ERROR =
  "Sorry, we weren't able to find a recipe in that video's description or transcript.";

type ParsedRecipe = Awaited<ReturnType<typeof parseFromHtml>>;

type SaveParsedArgs = {
  req: EntitledRequest;
  res: Response;
  queryFn: QueryFn;
  url: string;
  allowDuplicate: boolean | undefined;
  aiConsumed: boolean;
  aiPeriodStart: string | undefined;
  noRecipeError: string;
  getParsed: () => Promise<ParsedRecipe>;
};

// Shared tail of both URL-import paths (page scrape and YouTube
// #1403): once a parse exists, the reword / prepare / duplicate /
// save flow and every failure mapping are identical, and provenance
// records the original URL either way (createdVia import_url).
const saveParsedAndRespond = async (args: SaveParsedArgs): Promise<void> => {
  const {req, res, queryFn, url, allowDuplicate} = args;
  try {
    const parsed = await args.getParsed();
    // #1058: extraction that produced no ingredients and no
    // instructions found no recipe on the page — fail with the same
    // 422 other no-recipe pages get, before the reword step can turn
    // the empty parse into a placeholder recipe whose description is
    // a rewriter refusal. No recipe row is created.
    if (!hasRecipeContent(parsed)) {
      throw new RecipeImportError(args.noRecipeError);
    }
    const result = await withRecipeCap(
      req.userId,
      req.entitlement.plan,
      queryFn,
      async q => {
        let droppedSourceTagNames: string[] = [];
        // #970: reword at import time, before anything is saved. On
        // failure the import still completes, but private and flagged
        // for the Data Quality queue (see the save below) — never
        // public with verbatim source text.
        const rewordAttempt = await tryRewordImportedRecipe(
          parsed as RecipeImport,
        );
        // #1384: load the DB reference-weight store here (the route
        // sequences its queries; prepare adds none of its own) so a
        // quantity-less garnish line gets its default at import.
        const referenceWeights = await loadReferenceWeightsForImport(
          rewordAttempt.recipe.ingredients,
          q,
        );
        const preparedInput = await prepareImportedRecipeInput({
          recipe: rewordAttempt.recipe,
          userId: req.userId,
          queryFn: q,
          options: {sourceUrl: url, referenceWeights},
          onDroppedSourceTagNames: names => {
            droppedSourceTagNames = names;
          },
          // #609 tranche 2: the source page's narrative prose (above
          // all its description) is rewritten or dropped, never saved
          // verbatim. The source site's photograph is likewise never
          // assigned: neither parser maps a source image (see
          // parseSchemaOrg), so the saved recipe's imageUrl stays null
          // and the auto-image flow supplies one later.
          cleanDescription: true,
        });
        // #1058: never persist a rewriter refusal as the title or
        // description, and never save a recipe the reword/prepare
        // steps emptied of all content — that is the no-recipe case
        // again, so fail it the same way (the throw rolls the cap
        // transaction back; no recipe row is created).
        if (
          isAiRefusalText(preparedInput.title) ||
          !hasRecipeContent(preparedInput)
        ) {
          throw new RecipeImportError(args.noRecipeError);
        }
        // prepareImportedRecipeInput's clean pass already nulls
        // refusal descriptions (rewriteImportedDescription), so no
        // second refusal check is needed here.
        const input = rewordAttempt.reworded
          ? preparedInput
          : {...preparedInput, visibility: 'private' as const};
        // An import whose steps all came back empty used to save
        // silently (#871); count it as a handled failure so the
        // data-quality signal exists even though the recipe itself saves.
        // Step rows only (#896): a heading-only import is still an
        // empty import — headings are section markers, not steps.
        const stepRows = input.instructions.filter(
          step => (step.kind ?? 'step') === 'step',
        );
        if (
          stepRows.length === 0 ||
          stepRows.every(step => step.body.trim().length === 0)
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
          {
            userId: req.userId,
            supabaseUid: req.supabaseUid,
            input,
            createdVia: 'import_url',
            // #900: the schema.org author the parser captured rides
            // into the recipe's provenance record at save.
            provenanceAuthor: parsed.sourceAuthor ?? null,
            // #970: the reword outcome is recorded on the first
            // version; a failed reword lands private (input above)
            // and this summary flags it for the Data Quality queue.
            versionChangeSummary: rewordAttempt.reworded
              ? IMPORT_REWORD_CHANGE_SUMMARY
              : IMPORT_REWORD_FAILED_CHANGE_SUMMARY,
              instructionsReworded: rewordAttempt.reworded,
          },
          q,
        );
        logDroppedSourceTagNames(saved.recipeId, droppedSourceTagNames);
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
    const {recipeId, versionId, recipe, warnings} = result.value.saved;
    // #1068: warnings computed (and collectives repaired) pre-save ride
    // the response so the importer sees them at import time.
    res.status(201).json({...recipe, recipeId, versionId, warnings});
  } catch (error) {
    if (args.aiConsumed) {
      await refundAiCall(req.userId, queryFn, args.aiPeriodStart);
    }
    if (error instanceof RecipeImportError) {
      res.status(422).json({error: error.message});
      return;
    }
    // #1453: the page carried a recipe shell that loads its missing
    // parts dynamically and the sandboxed render could not fill them
    // in — the error names that cause specifically.
    if (error instanceof DynamicRecipeShellError) {
      logger.warn(
        {event: 'url_import_parse', host: hostOf(url), outcome: 'dynamic_shell'},
        'URL import page had a recipe that loads its content dynamically',
      );
      serverLog(
        'warn',
        'URL import page had a recipe that loads its content dynamically',
        {event: 'url_import_parse', host: hostOf(url), outcome: 'dynamic_shell'},
      );
      recordHandledFailure('recipe_import', 'dynamic_shell', {
        event: 'url_import_parse',
        host: hostOf(url),
      });
      res.status(422).json({error: error.message});
      return;
    }
    // #873: neither structured data nor usable description/body text
    // existed on the page. Report that specifically (and log it as its
    // own parse-stage outcome, token-free like the #497 lines) instead
    // of the generic no-recipe message.
    if (error instanceof NoUsableRecipeTextError) {
      logger.warn(
        {event: 'url_import_parse', host: hostOf(url), outcome: 'no_usable_text'},
        'URL import page had no structured recipe and no usable description text',
      );
      serverLog(
        'warn',
        'URL import page had no structured recipe and no usable description text',
        {
          event: 'url_import_parse',
          host: hostOf(url),
          outcome: 'no_usable_text',
        },
      );
      recordHandledFailure('recipe_import', 'no_usable_text', {
        event: 'url_import_parse',
        host: hostOf(url),
      });
      res.status(422).json({error: URL_IMPORT_NO_DESCRIPTION_ERROR});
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
      res.status(422).json({error: args.noRecipeError});
      return;
    }
    throw error;
  }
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
  // #1403: a YouTube video URL takes the video path, never the page
  // scrape — the watch page carries no recipe text to scrape, so the
  // scrape path could only ever answer the generic no-recipe error.
  // Description + transcript come from the innertube player API and
  // feed the same AI extraction the text importer runs; provenance
  // stays import_url with the video URL.
  const videoId = parseYouTubeVideoId(url);
  if (videoId !== null) {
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
    let video: Awaited<ReturnType<typeof fetchYouTubeVideoText>>;
    try {
      video = await fetchYouTubeVideoText(videoId);
    } catch (error) {
      await refundAiCall(req.userId, queryFn, quota.periodStart);
      if (error instanceof YouTubeImportError) {
        // Honest errors (#1403): name what actually happened —
        // YouTube refused, or the video has no transcript — never the
        // generic no-recipe message.
        logger.warn(
          {event: 'youtube_import_fetch', host: hostOf(url), outcome: error.kind},
          'YouTube import fetch failed',
        );
        serverLog('warn', 'YouTube import fetch failed', {
          event: 'youtube_import_fetch',
          host: hostOf(url),
          outcome: error.kind,
        });
        recordHandledFailure('recipe_import', `youtube_${error.kind}`, {
          event: 'youtube_import_fetch',
          host: hostOf(url),
        });
        res.status(422).json({error: error.message});
        return;
      }
      throw error;
    }
    logger.info(
      {
        event: 'youtube_import_fetch',
        host: hostOf(url),
        outcome: 'success',
        captionLanguage: video.captionLanguage,
        autoGenerated: video.isAutoGeneratedCaption,
      },
      'YouTube import fetched description and transcript',
    );
    await saveParsedAndRespond({
      req,
      res,
      queryFn,
      url,
      allowDuplicate,
      aiConsumed: true,
      aiPeriodStart: quota.periodStart,
      noRecipeError: YOUTUBE_NO_RECIPE_ERROR,
      getParsed: async () => {
        const parsed = await parseWithClaude(buildYouTubeImportText(video), url);
        return {...parsed, sourceAuthor: video.author};
      },
    });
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
  // #1352: a challenge/interstitial body is a blocked fetch, not a
  // page with no recipe — answer with the #297 fetch-failure copy,
  // carrying the machine-readable code so the client analytics can
  // classify it as blocked_by_site (#1341) instead of a generic 422.
  if (isBotChallengePage(html)) {
    logger.warn(
      {event: 'url_import_fetch', host: hostOf(url), outcome: 'blocked_by_site'},
      'URL import fetch was answered with a bot-challenge page',
    );
    serverLog('warn', 'URL import fetch was answered with a bot-challenge page', {
      event: 'url_import_fetch',
      host: hostOf(url),
      outcome: 'blocked_by_site',
    });
    recordHandledFailure('recipe_import', 'blocked_by_site', {
      event: 'url_import_fetch',
      host: hostOf(url),
    });
    res.status(422).json({
      error: BLOCKED_BY_SITE_ERROR_CODE,
      message: URL_IMPORT_FETCH_ERROR,
    });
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
  await saveParsedAndRespond({
    req,
    res,
    queryFn,
    url,
    allowDuplicate,
    aiConsumed,
    aiPeriodStart,
    noRecipeError: URL_IMPORT_NO_RECIPE_ERROR,
    getParsed: () => parseFromHtml(html, url),
  });
};
