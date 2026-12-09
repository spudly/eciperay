import type {PageHeadConfig} from '@eciperay/client/pageHead';

import {applyPageHeadToTemplate, renderPageHeadTags} from './ssrHead.js';
import type {SsrDocumentTemplate} from './ssrDocumentTemplate.js';

const fullConfig: PageHeadConfig = {
  title: 'Pasta & "Sauce" <Special> | Eciperay',
  description: 'A "tasty" dish & more',
  canonicalUrl: 'https://www.eciperay.com/recipe/r1/pasta?x=1&y=2',
  robots: 'index, follow',
  openGraph: {
    title: 'Pasta | Eciperay',
    description: 'A tasty dish',
    url: 'https://www.eciperay.com/recipe/r1/pasta',
    type: 'article',
    imageUrl: 'https://cdn.example/pasta.jpg',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Pasta | Eciperay',
    description: 'A tasty dish',
    imageUrl: 'https://cdn.example/pasta.jpg',
  },
};

const minimalConfig: PageHeadConfig = {
  title: 'Consent Preferences | Eciperay',
  robots: 'noindex, nofollow',
};

describe('renderPageHeadTags', () => {
  test('renders title, robots, description, canonical, social cards, and JSON-LD with escaping', () => {
    const tags = renderPageHeadTags(fullConfig, {
      '@type': 'Recipe',
      name: 'Pasta </script><script>alert(1)</script>',
    });

    expect(tags).toContain(
      '<title>Pasta &amp; "Sauce" &lt;Special&gt; | Eciperay</title>',
    );
    expect(tags).toContain('<meta name="robots" content="index, follow" />');
    expect(tags).toContain(
      '<meta name="description" content="A &quot;tasty&quot; dish &amp; more" />',
    );
    expect(tags).toContain(
      '<link rel="canonical" href="https://www.eciperay.com/recipe/r1/pasta?x=1&amp;y=2" />',
    );
    expect(tags).toContain(
      '<meta property="og:title" content="Pasta | Eciperay" />',
    );
    expect(tags).toContain(
      '<meta property="og:image" content="https://cdn.example/pasta.jpg" />',
    );
    expect(tags).toContain(
      '<meta name="twitter:card" content="summary_large_image" />',
    );
    expect(tags).toContain(
      '<meta name="twitter:image" content="https://cdn.example/pasta.jpg" />',
    );
    // The JSON-LD payload cannot break out of its script tag.
    expect(tags).not.toContain('</script><script>alert(1)');
    expect(tags).toContain('\\u003c/script>');
    expect(tags).toContain('"@type":"Recipe"');
  });

  test('omits optional tags when the config carries none', () => {
    const tags = renderPageHeadTags(minimalConfig);

    expect(tags).toContain('<title>Consent Preferences | Eciperay</title>');
    expect(tags).toContain(
      '<meta name="robots" content="noindex, nofollow" />',
    );
    expect(tags).not.toContain('name="description"');
    expect(tags).not.toContain('rel="canonical"');
    expect(tags).not.toContain('og:');
    expect(tags).not.toContain('twitter:');
    expect(tags).not.toContain('application/ld+json');
  });

  test('omits image tags when the social cards have no image', () => {
    const tags = renderPageHeadTags({
      ...fullConfig,
      openGraph: {
        title: 'Pasta | Eciperay',
        description: 'A tasty dish',
        url: 'https://www.eciperay.com/recipe/r1/pasta',
        type: 'article',
      },
      twitter: {
        card: 'summary',
        title: 'Pasta | Eciperay',
        description: 'A tasty dish',
      },
    });

    expect(tags).not.toContain('og:image');
    expect(tags).not.toContain('twitter:image');
  });
});

describe('applyPageHeadToTemplate', () => {
  const template: SsrDocumentTemplate = {
    head:
      '<!doctype html><html><head><meta charset="UTF-8" />' +
      '<title>Eciperay — generic</title>' +
      '<meta name="description" content="Generic description" />' +
      '<meta property="og:title" content="Generic" />' +
      '<meta property="og:type" content="website" />' +
      '<meta name="twitter:card" content="summary" />' +
      '<link rel="canonical" href="https://www.eciperay.com/" />' +
      '</head><body><div id="root">',
    tail: '</div></body></html>',
  };

  test('replaces the generic template head tags with the page head, in the head', () => {
    const result = applyPageHeadToTemplate(template, fullConfig, {
      '@type': 'Recipe',
    });

    expect(result.tail).toBe(template.tail);
    expect(result.head).toContain('<meta charset="UTF-8" />');
    expect(result.head).not.toContain('Eciperay — generic');
    expect(result.head).not.toContain('Generic description');
    expect(result.head).not.toContain('content="Generic"');
    expect(result.head.match(/<title>/g)).toHaveLength(1);
    expect(result.head.match(/rel="canonical"/g)).toHaveLength(1);
    const headSection = result.head.slice(
      result.head.indexOf('<head>'),
      result.head.indexOf('</head>'),
    );
    expect(headSection).toContain('<title>Pasta &amp;');
    expect(headSection).toContain('og:title');
    expect(headSection).toContain('application/ld+json');
    expect(result.head.indexOf('application/ld+json')).toBeLessThan(
      result.head.indexOf('</head>'),
    );
  });

  test('returns the template unchanged when its head has no closing tag', () => {
    const broken: SsrDocumentTemplate = {
      head: '<html><body><div id="root">',
      tail: '</div></body></html>',
    };

    expect(applyPageHeadToTemplate(broken, fullConfig)).toBe(broken);
  });
});
