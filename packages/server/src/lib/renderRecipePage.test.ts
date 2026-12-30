import {load} from 'cheerio';

import {parseSchemaOrg, findEmptyRecipeShell} from './parseSchemaOrg.js';
import {
  DynamicRecipeShellError,
  isBlockedRenderHost,
  renderRecipePageHtml,
} from './renderRecipePage.js';

// Webflow-style page (#1453): the Recipe JSON-LD is an empty shell in
// the served HTML and an inline script scrapes the visible lists
// into it at render time.
const SHELL_HTML = `<html><head>
<script type="application/ld+json">
{"@type":"Recipe","name":"Miso Maple Butter French Toast","recipeYield":"4"}
</script>
<script>
document.addEventListener('DOMContentLoaded', () => {
  const node = document.querySelector('script[type="application/ld+json"]');
  const data = JSON.parse(node.textContent);
  data.recipeIngredient = [...document.querySelectorAll('.ingredients-list li')].map(li => li.textContent);
  data.recipeInstructions = [...document.querySelectorAll('.directions-list li')].map(li => ({text: li.textContent}));
  node.textContent = JSON.stringify(data);
});
</script></head>
<body>
<ul class="ingredients-list"><li>4 slices brioche</li><li>1 tbsp miso</li></ul>
<ol class="directions-list"><li>Fry the brioche until golden.</li></ol>
</body></html>`;

describe('findEmptyRecipeShell (#1453)', () => {
  test('reports both missing parts for an empty shell', () => {
    expect(findEmptyRecipeShell(load(SHELL_HTML))).toEqual({
      missingIngredients: true,
      missingInstructions: true,
    });
  });

  test('reports only the missing part for a partial shell', () => {
    const html = `<html><head><script type="application/ld+json">
{"@type":"Recipe","name":"Pasta","recipeIngredient":["200g pasta"]}
</script></head></html>`;
    expect(findEmptyRecipeShell(load(html))).toEqual({
      missingIngredients: false,
      missingInstructions: true,
    });
  });

  test('returns null for a complete recipe and for no recipe', () => {
    const complete = `<html><head><script type="application/ld+json">
{"@type":"Recipe","name":"Pasta","recipeIngredient":["200g pasta"],"recipeInstructions":[{"text":"Boil water"}]}
</script></head></html>`;
    expect(findEmptyRecipeShell(load(complete))).toBeNull();
    expect(
      findEmptyRecipeShell(load('<html><head></head></html>')),
    ).toBeNull();
  });

  test('a present field whose steps parse to empty text is not a shell (#1285)', () => {
    const emptySteps = `<html><head><script type="application/ld+json">
{"@type":"Recipe","name":"Pasta","recipeIngredient":["200g pasta"],"recipeInstructions":[{"text":""}]}
</script></head></html>`;
    expect(findEmptyRecipeShell(load(emptySteps))).toBeNull();
  });
});

describe('renderRecipePageHtml (#1453)', () => {
  test(
    'runs the injection script so re-extraction finds the full recipe',
    async () => {
      const rendered = await renderRecipePageHtml(
        SHELL_HTML,
        'https://www.joshuaweissman.com/recipes/miso-maple-butter-french-toast-recipe',
      );
      expect(rendered).not.toBeNull();
      const parsed = parseSchemaOrg(load(rendered ?? ''));
      expect(parsed?.title).toBe('Miso Maple Butter French Toast');
      expect(parsed?.ingredients.map(i => i.name)).toEqual(
        expect.arrayContaining(['brioche', 'miso']),
      );
      expect(parsed?.instructions).toHaveLength(1);
      expect(findEmptyRecipeShell(load(rendered ?? ''))).toBeNull();
    },
    30_000,
  );

  test(
    'returns the page unchanged when its scripts cannot fill the shell',
    async () => {
      const html = `<html><head><script type="application/ld+json">
{"@type":"Recipe","name":"Dynamic Toast"}</script>
<script>throw new Error('needs a real browser');</script></head>
<body><p>No lists here.</p></body></html>`;
      const rendered = await renderRecipePageHtml(
        html,
        'https://recipe.example.com/dynamic',
      );
      expect(rendered).not.toBeNull();
      expect(findEmptyRecipeShell(load(rendered ?? ''))).toEqual({
        missingIngredients: true,
        missingInstructions: true,
      });
    },
    30_000,
  );

  test('refuses private and metadata hosts without rendering', async () => {
    for (const url of [
      'http://127.0.0.1:8080/admin',
      'http://169.254.169.254/latest/meta-data/',
      'http://metadata.google.internal/',
      'http://192.168.1.10/recipe',
      'http://localhost/recipe',
    ]) {
      await expect(renderRecipePageHtml(SHELL_HTML, url)).resolves.toBeNull();
    }
  });

  test('refuses oversized input, invalid URLs, and non-http URLs', async () => {
    await expect(
      renderRecipePageHtml('x'.repeat(2_000_001), 'https://example.com/r'),
    ).resolves.toBeNull();
    await expect(renderRecipePageHtml(SHELL_HTML, 'not a url')).resolves.toBeNull();
    await expect(
      renderRecipePageHtml(SHELL_HTML, 'ftp://example.com/r'),
    ).resolves.toBeNull();
  });

  test('finds a shell in a later script when an earlier one is malformed', () => {
    const html = `<html><head>
<script type="application/ld+json">{ not json</script>
<script type="application/ld+json">{"@type":"Recipe","name":"Late Shell"}</script>
</head></html>`;
    expect(findEmptyRecipeShell(load(html))).toEqual({
      missingIngredients: true,
      missingInstructions: true,
    });
  });

  test('a blank ingredient entry does not count as served content', () => {
    const html = `<html><head><script type="application/ld+json">
{"@type":"Recipe","name":"Odd","recipeIngredient":[""],"recipeInstructions":[{"text":"Boil"}]}
</script></head></html>`;
    expect(findEmptyRecipeShell(load(html))).toEqual({
      missingIngredients: true,
      missingInstructions: false,
    });
  });

  test('isBlockedRenderHost covers loopback, RFC-1918, and link-local ranges', () => {
    expect(isBlockedRenderHost('10.0.0.5')).toBe(true);
    expect(isBlockedRenderHost('172.16.0.9')).toBe(true);
    expect(isBlockedRenderHost('172.32.0.9')).toBe(false);
    expect(isBlockedRenderHost('[::1]')).toBe(true);
    expect(isBlockedRenderHost('recipe.example.com')).toBe(false);
    expect(isBlockedRenderHost('foo.localhost')).toBe(true);
    expect(isBlockedRenderHost('printer.local')).toBe(true);
    expect(isBlockedRenderHost('metadata.google')).toBe(true);
    expect(isBlockedRenderHost('::')).toBe(true);
    expect(isBlockedRenderHost('0.0.0.0')).toBe(true);
    expect(isBlockedRenderHost('127.0.0.1')).toBe(true);
    expect(isBlockedRenderHost('169.254.169.254')).toBe(true);
    expect(isBlockedRenderHost('192.168.0.1')).toBe(true);
    expect(isBlockedRenderHost('224.0.0.1')).toBe(true);
    expect(isBlockedRenderHost('172.15.0.9')).toBe(false);
    expect(isBlockedRenderHost('8.8.8.8')).toBe(false);
    expect(isBlockedRenderHost('fd00::1')).toBe(true);
    expect(isBlockedRenderHost('fe80::1')).toBe(true);
    expect(isBlockedRenderHost('2001:db8::1')).toBe(false);
  });
});

describe('DynamicRecipeShellError (#1453)', () => {
  test('names the missing parts instead of claiming no recipe was found', () => {
    const error = new DynamicRecipeShellError({
      missingIngredients: true,
      missingInstructions: false,
    });
    expect(error.message).toContain('loads its ingredients dynamically');
    expect(error.message).not.toContain("couldn't find a recipe");
    expect(
      new DynamicRecipeShellError({
        missingIngredients: false,
        missingInstructions: true,
      }).message,
    ).toContain('loads its instructions dynamically');
  });
});
