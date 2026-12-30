// Sandboxed render worker for URL imports (#1453).
//
// This file is executed as a SEPARATE Node process by
// renderRecipePage.ts (never imported by the server). Page scripts are
// untrusted code: the parent spawns this process with a scrubbed
// environment (no app secrets), a hard timeout, and a capped output
// buffer, and this worker only ever talks to the target page's own
// origin (see SameOriginResourceLoader) before exiting.
//
// Input:  one JSON document on stdin — {html, url}.
// Output: the serialized rendered HTML on stdout, exit code 0.
// Any failure exits non-zero with no output; the parent treats that
// as "the sandbox could not render this page".
import {JSDOM, ResourceLoader, VirtualConsole} from 'jsdom';

const MAX_RENDER_WAIT_MS = 3000;

// Hosts a user-supplied import URL (or one of its same-origin assets)
// must never reach: loopback, RFC-1918, link-local (cloud metadata),
// and the metadata service names. DNS-rebinding defense beyond this
// list belongs to the network layer; this is the renderer's own
// SSRF discipline for the addresses it can see.
const isBlockedHost = hostname => {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '');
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
  // IPv6 unique-local / link-local prefixes.
  return /^(fc|fd|fe[89ab])/i.test(host) && host.includes(':');
};

class SameOriginResourceLoader extends ResourceLoader {
  constructor(pageUrl) {
    super();
    this.pageOrigin = new URL(pageUrl).origin;
  }

  fetch(url, options) {
    let parsed;
    try {
      parsed = new URL(url);
    } catch {
      return Promise.resolve(Buffer.from(''));
    }
    if (
      (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') ||
      parsed.origin !== this.pageOrigin ||
      isBlockedHost(parsed.hostname)
    ) {
      return Promise.resolve(Buffer.from(''));
    }
    return super.fetch(url, options);
  }
}

const main = async () => {
  let input = '';
  process.stdin.setEncoding('utf8');
  for await (const chunk of process.stdin) {
    input += chunk;
  }
  const {html, url} = JSON.parse(input);
  const pageUrl = new URL(url);
  if (
    (pageUrl.protocol !== 'https:' && pageUrl.protocol !== 'http:') ||
    isBlockedHost(pageUrl.hostname)
  ) {
    process.exit(2);
  }
  const dom = new JSDOM(html, {
    url,
    runScripts: 'dangerously',
    resources: new SameOriginResourceLoader(url),
    pretendToBeVisual: false,
    // Page console output is untrusted noise; never let it reach the
    // server's stdout (which is this process's result channel).
    virtualConsole: new VirtualConsole(),
  });
  try {
    await new Promise(resolve => {
      if (dom.window.document.readyState === 'complete') {
        resolve();
        return;
      }
      dom.window.addEventListener('load', resolve);
      setTimeout(resolve, MAX_RENDER_WAIT_MS);
    });
    process.stdout.write(dom.serialize());
  } finally {
    dom.window.close();
  }
};

main().catch(() => {
  process.exit(1);
});
