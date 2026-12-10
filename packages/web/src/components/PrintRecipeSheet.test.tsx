import {render} from '@testing-library/react';

import {makeRecipeDetail} from '../test/fixtures/recipe.js';

import {PrintRecipeSheet} from './PrintRecipeSheet.js';

describe('PrintRecipeSheet (#1065)', () => {
  test('renders the clean recipe format into a body-level print sheet', () => {
    render(<PrintRecipeSheet recipe={makeRecipeDetail()} />);

    const sheet = document.body.querySelector('.print-recipe-sheet');
    expect(sheet).not.toBeNull();
    // Portaled to <body> so the print CSS can hide the app root and
    // show only the sheet under @media print.
    expect(sheet?.parentElement).toBe(document.body);
    expect(sheet).toHaveAttribute('aria-hidden', 'true');
    expect(sheet?.querySelector('h1')?.textContent).toBe('Test Recipe');
    expect(sheet?.textContent).toContain('Flour');
    expect(sheet?.textContent).toContain('Mix dry ingredients');
  });

  test('escapes recipe markup in the sheet, like the print document', () => {
    render(
      <PrintRecipeSheet
        recipe={makeRecipeDetail({title: 'Fish <Deluxe> & Chips'})}
      />,
    );

    const sheet = document.body.querySelector('.print-recipe-sheet');
    expect(sheet?.querySelector('h1')?.textContent).toBe(
      'Fish <Deluxe> & Chips',
    );
    expect(sheet?.querySelector('deluxe')).toBeNull();
  });
});
