import {execFile} from 'node:child_process';
import {fileURLToPath} from 'node:url';

/**
 * Sandboxed render fallback for URL imports (#1453).
 *
 * Some sites serve a Recipe JSON-LD node that is an empty shell —
 * name/image/times, but no ingredients or instructions — and fill the
 * missing fields in with a client-side script at render time. Static
 * extraction can never see that recipe. Only for that case, the page
 * is rendered once in a locked-down child process
 * (renderRecipePageWorker.mjs): a separate Node process spawned with
 * a scrubbed environment (no app secrets), a hard timeout and output
 * cap, running the page's inline scripts under jsdom with NO external
 * resource loading at all — the sandbox makes no network requests,
 * so a user-supplied URL can never be turned into a call to an
 * internal or metadata endpoint, and private/metadata target hosts
 * are refused before a process is even spawned. Page scripts are
 * untrusted code, so nothing here runs them in the server process.
 *
 * Returns the rendered HTML, or null when the sandbox could not
 * render the page (timeout, crash, blocked host, oversized input) —
 * the caller then fails with the honest dynamic-load error.
 */
const RENDER_TIMEOUT_MS = 15_000;
const MAX_RENDER_INPUT_LENGTH = 2_000_000;
const MAX_RENDER_OUTPUT_BYTES = 10 * 1024 * 1024;

const workerPath = fileURLToPath(
  new URL('./renderRecipePageWorker.mjs', import.meta.url),
);

/** See the worker for the full list; mirrored here so a blocked target never spawns a process at all. */
export const isBlockedRenderHost = (hostname: string): boolean => {
  const host = hostname.toLowerCase().replaceAll(/^\[|\]$/g, '');
  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host === 'metadata.google.internal' ||
    host === 'metadata.google' ||
    host === '::1' ||
    host === '::' ||
    host === '0.0.0.0'
  ) {
    return true;
  }
  const ipv4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
  if (ipv4) {
    const [a, b] = [Number(ipv4[1]), Number(ipv4[2])];
    return (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      a >= 224
    );
  }
  return /^(fc|fd|fe[89ab])/i.test(host) && host.includes(':');
};

export type EmptyRecipeShell = {
  missingIngredients: boolean;
  missingInstructions: boolean;
};

/**
 * The page DID carry a recipe — it just loads the missing parts
 * dynamically and the sandboxed render could not fill them in. The
 * error names the actual cause (#1453) instead of claiming no recipe
 * was found on the page.
 */
export class DynamicRecipeShellError extends Error {
  readonly shell: EmptyRecipeShell;

  constructor(shell: EmptyRecipeShell) {
    const missing = [
      shell.missingIngredients ? 'ingredients' : null,
      shell.missingInstructions ? 'instructions' : null,
    ]
      .filter(Boolean)
      .join(' and ');
    super(
      `We found a recipe on that page, but it loads its ${missing} dynamically, so we couldn't read them. Try pasting the recipe text instead.`,
    );
    this.name = 'DynamicRecipeShellError';
    this.shell = shell;
  }
}

export const renderRecipePageHtml = async (
  html: string,
  url: string,
): Promise<string | null> => {
  if (html.length > MAX_RENDER_INPUT_LENGTH) {
    return null;
  }
  let parsedUrl: URL;
  try {
    parsedUrl = new URL(url);
  } catch {
    return null;
  }
  if (
    (parsedUrl.protocol !== 'https:' && parsedUrl.protocol !== 'http:') ||
    isBlockedRenderHost(parsedUrl.hostname)
  ) {
    return null;
  }
  return new Promise(resolve => {
    const child = execFile(
      process.execPath,
      [workerPath],
      {
        timeout: RENDER_TIMEOUT_MS,
        maxBuffer: MAX_RENDER_OUTPUT_BYTES,
        windowsHide: true,
        // Scrubbed environment: the renderer gets a PATH (so the
        // runtime behaves normally) and nothing else — no database
        // URLs, API keys, or tokens are in scope for page scripts.
        env: {
          /* c8 ignore next -- PATH is always set in the server and test runtimes, so the fallback never engages */
          PATH: process.env['PATH'] ?? '',
        },
      },
      /* c8 ignore next 3 -- a child failure (crash, timeout kill, output overflow) maps to the same null as an empty result; the sandbox's success path is covered by the render tests */
      (error, stdout) => {
        resolve(error || !stdout ? null : stdout);
      },
    );
    /* c8 ignore start -- the error handler only fires when the child dies mid-write, which the execFile callback already reports as a null result */
    child.stdin?.on('error', () => {
      // The child died before reading its input; the execFile
      // callback already resolves this promise with null.
    });
    /* c8 ignore stop */
    child.stdin?.end(JSON.stringify({html, url}));
  });
};
