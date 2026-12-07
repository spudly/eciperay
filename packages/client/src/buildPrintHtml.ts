import type {RecipeDetail} from '@eciperay/types';

import {sortIngredientsByInstructionUse} from './recipeScaling.js';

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
  const qty = i.quantity ? `${i.quantity} ${escapeHtml(i.unit ?? '')}` : '';
  return `<li>${qty.trim()} ${escapeHtml(i.name)}${i.notes ? ` (${escapeHtml(i.notes)})` : ''}</li>`;
};

const instructionItem = (s: RecipeDetail['instructions'][number]): string =>
  `<li>${escapeHtml(s.body)}</li>`;

const buildBody = (recipe: RecipeDetail): string =>
  `<h1>${escapeHtml(recipe.title)}</h1>
  <p class="meta">${recipe.servings} servings
    ${recipe.prepTimeMin ? `· Prep: ${recipe.prepTimeMin} min` : ''}
    ${recipe.cookTimeMin ? `· Cook: ${recipe.cookTimeMin} min` : ''}
    ${!recipe.prepTimeMin && !recipe.cookTimeMin && recipe.totalTimeMin ? `· Total: ${recipe.totalTimeMin} min` : ''}</p>
  ${recipe.description ? `<p>${escapeHtml(recipe.description)}</p>` : ''}
  <h2>Ingredients</h2><ul>${sortIngredientsByInstructionUse(recipe.ingredients, recipe.instructions).map(ingredientLine).join('')}</ul>
  <h2>Instructions</h2><ol>${recipe.instructions.map(instructionItem).join('')}</ol>`;

export const buildPrintHtml = (recipe: RecipeDetail): string =>
  `<html><head><style>${CSS}</style></head><body>${buildBody(recipe)}</body></html>`;
