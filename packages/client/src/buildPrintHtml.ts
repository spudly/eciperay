import type {RecipeDetail} from '@eciperay/types';

import {
  formatComponentReferenceLine,
  sortIngredientsByInstructionUse,
} from './recipeScaling.js';

const CSS = `body{font-family:Georgia,serif;max-width:600px;margin:40px auto;padding:0 20px}
h1{font-size:28px;margin-bottom:4px}.meta{color:#666;font-size:14px;margin-bottom:24px}
h2{font-size:18px;border-bottom:1px solid #ddd;padding-bottom:4px;margin-top:24px}
ul,ol{padding-left:20px;line-height:1.8}`;

const escapeHtml = (value: string): string =>
  value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');

const ingredientLine = (i: RecipeDetail['ingredients'][number]): string => {
  // Component rows (#1063 tranche 2) print as their snapshot line in
  // plain text — print has no links or expansion, so the servings
  // amount and title are all a cook gets on paper.
  if (i.kind === 'recipe') {
    return `<li>${escapeHtml(formatComponentReferenceLine(i, 1))}${i.notes ? ` (${escapeHtml(i.notes)})` : ''}</li>`;
  }
  const qty = i.quantity ? `${i.quantity} ${escapeHtml(i.unit ?? '')}` : '';
  return `<li>${qty.trim()} ${escapeHtml(i.name)}${i.notes ? ` (${escapeHtml(i.notes)})` : ''}</li>`;
};

const instructionItem = (s: RecipeDetail['instructions'][number]): string =>
  `<li>${escapeHtml(s.body)}</li>`;

/**
 * Render a flat row list as HTML list segments split at heading rows
 * (#896): a heading row closes the current list, prints as a section
 * heading, and a fresh list opens for the rows that follow it.
 */
const buildSectionedList = (
  rows: {kind: string}[],
  listTag: 'ul' | 'ol',
  renderRow: (row: never) => string,
): string => {
  let html = '';
  let listOpen = false;
  for (const row of rows) {
    if (row.kind === 'heading') {
      if (listOpen) {
        html += `</${listTag}>`;
        listOpen = false;
      }
      html += `<h3>${(row as {name?: string; body?: string}).name ?? (row as {body?: string}).body ?? ''}</h3>`;
      continue;
    }
    if (!listOpen) {
      html += `<${listTag}>`;
      listOpen = true;
    }
    html += renderRow(row as never);
  }
  if (listOpen) {
    html += `</${listTag}>`;
  }
  return html;
};

/**
 * The recipe fields the print rendering reads. The full RecipeDetail
 * satisfies this; the web guest host's narrower recipe pick does too,
 * so both detail hosts can render the print sheet from the same source
 * (#1065).
 */
export type PrintRecipeSource = Pick<
  RecipeDetail,
  | 'title'
  | 'description'
  | 'servings'
  | 'prepTimeMin'
  | 'cookTimeMin'
  | 'totalTimeMin'
  | 'ingredients'
  | 'instructions'
>;

const buildBody = (recipe: PrintRecipeSource): string =>
  `<h1>${escapeHtml(recipe.title)}</h1>
  <p class="meta">${recipe.servings} servings
    ${recipe.prepTimeMin ? `· Prep: ${recipe.prepTimeMin} min` : ''}
    ${recipe.cookTimeMin ? `· Cook: ${recipe.cookTimeMin} min` : ''}
    ${!recipe.prepTimeMin && !recipe.cookTimeMin && recipe.totalTimeMin ? `· Total: ${recipe.totalTimeMin} min` : ''}</p>
  ${recipe.description ? `<p>${escapeHtml(recipe.description)}</p>` : ''}
  <h2>Ingredients</h2>${buildSectionedList(sortIngredientsByInstructionUse(recipe.ingredients, recipe.instructions), 'ul', ingredientLine)}
  <h2>Instructions</h2>${buildSectionedList(recipe.instructions, 'ol', instructionItem)}`;

/**
 * The print document's body markup on its own (#1065): the web recipe
 * details page renders this into its print-only sheet so the browser's
 * own print produces the same clean recipe format as the Print
 * button's iframe document. The sheet's scoped styles live in the web
 * app's print CSS and mirror the CSS above.
 */
export const buildPrintBodyHtml = (recipe: PrintRecipeSource): string =>
  buildBody(recipe);

export const buildPrintHtml = (recipe: PrintRecipeSource): string =>
  `<html><head><style>${CSS}</style></head><body>${buildBody(recipe)}</body></html>`;
