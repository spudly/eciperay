import type {PageHeadConfig} from '@eciperay/client/pageHead';

import type {SsrDocumentTemplate} from './ssrDocumentTemplate.js';

/**
 * Substitute a page's shared #414 head config into the SSR document
 * template's head (#961): the template ships the generic SPA head
 * verbatim, so without this the initial HTML for an SSR page carries
 * the site title on every page and none of the page's meta, canonical,
 * social cards, or JSON-LD — crawlers that do not run the client bundle
 * (which re-applies the same config after hydration) see the wrong
 * head, and Google indexed a public recipe as "Untitled".
 *
 * The values come only from the shared builders in
 * @eciperay/client/pageHead (the same values the web PageHead
 * components apply client-side); this module only serializes them.
 */

const escapeHtmlAttribute = (value: string): string =>
  value
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');

const escapeHtmlText = (value: string): string =>
  value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');

const serializeJsonLd = (jsonLd: Record<string, unknown>): string =>
  // A literal "</script>" inside a JSON string would close the tag
  // early; unicode-escape "<" so the payload stays inert text.
  JSON.stringify(jsonLd).replaceAll('<', '\\u003c');

export const renderPageHeadTags = (
  config: PageHeadConfig,
  jsonLd?: Record<string, unknown>,
): string => {
  const tags: string[] = [
    `<title>${escapeHtmlText(config.title)}</title>`,
    `<meta name="robots" content="${escapeHtmlAttribute(config.robots)}" />`,
  ];
  if (config.description) {
    tags.push(
      `<meta name="description" content="${escapeHtmlAttribute(config.description)}" />`,
    );
  }
  if (config.canonicalUrl) {
    tags.push(
      `<link rel="canonical" href="${escapeHtmlAttribute(config.canonicalUrl)}" />`,
    );
  }
  if (config.openGraph) {
    const og = config.openGraph;
    tags.push(
      `<meta property="og:title" content="${escapeHtmlAttribute(og.title)}" />`,
      `<meta property="og:description" content="${escapeHtmlAttribute(og.description)}" />`,
      `<meta property="og:url" content="${escapeHtmlAttribute(og.url)}" />`,
      `<meta property="og:type" content="${escapeHtmlAttribute(og.type)}" />`,
    );
    if (og.imageUrl) {
      tags.push(
        `<meta property="og:image" content="${escapeHtmlAttribute(og.imageUrl)}" />`,
      );
    }
  }
  if (config.twitter) {
    const twitter = config.twitter;
    tags.push(
      `<meta name="twitter:card" content="${escapeHtmlAttribute(twitter.card)}" />`,
      `<meta name="twitter:title" content="${escapeHtmlAttribute(twitter.title)}" />`,
      `<meta name="twitter:description" content="${escapeHtmlAttribute(twitter.description)}" />`,
    );
    if (twitter.imageUrl) {
      tags.push(
        `<meta name="twitter:image" content="${escapeHtmlAttribute(twitter.imageUrl)}" />`,
      );
    }
  }
  if (jsonLd) {
    tags.push(
      `<script type="application/ld+json">${serializeJsonLd(jsonLd)}</script>`,
    );
  }
  return tags.map(tag => `    ${tag}`).join('\n');
};

// The tags this module manages: any copy already in the template head
// (the generic SPA defaults) is removed before the page's tags are
// inserted, so the served head carries exactly one of each.
const MANAGED_HEAD_TAG_PATTERNS: readonly RegExp[] = [
  /<title\b[^>]*>[\s\S]*?<\/title\s*>/gi,
  /<meta\b[^>]*\bname\s*=\s*"(?:description|robots)"[^>]*>/gi,
  /<meta\b[^>]*\bproperty\s*=\s*"og:[^"]*"[^>]*>/gi,
  /<meta\b[^>]*\bname\s*=\s*"twitter:[^"]*"[^>]*>/gi,
  /<link\b[^>]*\brel\s*=\s*"canonical"[^>]*>/gi,
  /<script\b[^>]*\btype\s*=\s*"application\/ld\+json"[^>]*>[\s\S]*?<\/script\s*>/gi,
];

const stripManagedHeadTags = (head: string): string => {
  let stripped = head;
  for (const pattern of MANAGED_HEAD_TAG_PATTERNS) {
    stripped = stripped.replace(pattern, '');
  }
  return stripped;
};

/**
 * Return the template with the page's head config substituted into its
 * head. A template head with no closing </head> tag cannot be safely
 * rewritten, so it is returned unchanged (the page still renders; its
 * head is refined client-side after hydration, as before #961).
 */
export const applyPageHeadToTemplate = (
  template: SsrDocumentTemplate,
  config: PageHeadConfig,
  jsonLd?: Record<string, unknown>,
): SsrDocumentTemplate => {
  if (!template.head.includes('</head>')) {
    return template;
  }
  const head = stripManagedHeadTags(template.head).replace(
    '</head>',
    `${renderPageHeadTags(config, jsonLd)}\n  </head>`,
  );
  return {...template, head};
};
