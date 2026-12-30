// Sandboxed render worker for URL imports (#1453). Executed as a
// SEPARATE Node process by renderRecipePage.ts (never imported by
// the server): page scripts are untrusted code, so they run here —
// with a scrubbed environment, a hard parent timeout, and NO network
// access at all (jsdom loads no external resources in this setup, so
// page scripts can only work with the HTML they were served with).
// Input: one JSON document on stdin — {html, url}.
// Output: the serialized rendered HTML on stdout, exit code 0.
import process from 'node:process';
import {setTimeout} from 'node:timers';
import {URL} from 'node:url';

import {JSDOM, VirtualConsole} from 'jsdom';

const MAX_RENDER_WAIT_MS = 3000;

// Hosts a user-supplied import URL must never point at: loopback,
// RFC-1918, link-local (cloud metadata), and the metadata names.
// The parent checks this too; the worker re-checks because it is
// the process that would act on the URL.
const isBlockedHost = hostname => {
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
  // IPv6 unique-local / link-local prefixes.
  return /^(fc|fd|fe[89ab])/i.test(host) && host.includes(':');
};

const readInput = async () => {
  let input = '';
  process.stdin.setEncoding('utf8');
  for await (const chunk of process.stdin) {
    input += chunk;
  }
  return JSON.parse(input);
};

const waitForLoad = dom =>
  new Promise(resolve => {
    if (dom.window.document.readyState === 'complete') {
      resolve();
      return;
    }
    dom.window.addEventListener('load', resolve);
    setTimeout(resolve, MAX_RENDER_WAIT_MS);
  });

const render = async (html, url) => {
  const dom = new JSDOM(html, {
    url,
    runScripts: 'dangerously',
    pretendToBeVisual: false,
    // Page console output is untrusted noise; never let it reach
    // this process's stdout, which is the parent's result channel.
    virtualConsole: new VirtualConsole(),
  });
  try {
    await waitForLoad(dom);
    return dom.serialize();
  } finally {
    dom.window.close();
  }
};

const main = async () => {
  const {html, url} = await readInput();
  const pageUrl = new URL(url);
  if (
    (pageUrl.protocol !== 'https:' && pageUrl.protocol !== 'http:') ||
    isBlockedHost(pageUrl.hostname)
  ) {
    process.exit(2);
  }
  process.stdout.write(await render(html, url));
};

main().catch(() => {
  process.exit(1);
});
