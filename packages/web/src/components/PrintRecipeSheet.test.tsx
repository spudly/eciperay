import {fireEvent, render} from '@testing-library/react';

import {makeRecipeDetail} from '../test/fixtures/recipe.js';

import {PrintRecipeSheet} from './PrintRecipeSheet.js';

describe('PrintRecipeSheet (#1065)', () => {
  test('is absent from the DOM during normal (non-print) rendering', () => {
    render(<PrintRecipeSheet recipe={makeRecipeDetail()} />);

    // No duplicate recipe text in the normal DOM: text queries and
    // Playwright strict mode must resolve to the on-screen copy only.
    expect(document.body.querySelector('#print-recipe-sheet')).toBeNull();
    expect(document.body.textContent).not.toContain('Test Recipe');
  });

  test('mounts the clean recipe format on beforeprint and unmounts on afterprint', () => {
    render(<PrintRecipeSheet recipe={makeRecipeDetail()} />);

    fireEvent(window, new Event('beforeprint'));

    const sheet = document.body.querySelector('#print-recipe-sheet');
    expect(sheet).not.toBeNull();
    // Portaled to <body> so the print CSS can hide the app root and
    // show only the sheet under @media print.
    expect(sheet?.parentElement).toBe(document.body);
    expect(sheet).toHaveAttribute('aria-hidden', 'true');
    expect(sheet?.querySelector('h1')?.textContent).toBe('Test Recipe');
    expect(sheet?.textContent).toContain('Flour');
    expect(sheet?.textContent).toContain('Mix dry ingredients');

    fireEvent(window, new Event('afterprint'));

    expect(document.body.querySelector('#print-recipe-sheet')).toBeNull();
  });

  test('escapes recipe markup in the sheet, like the print document', () => {
    render(
      <PrintRecipeSheet
        recipe={makeRecipeDetail({title: 'Fish <Deluxe> & Chips'})}
      />,
    );

    fireEvent(window, new Event('beforeprint'));

    const sheet = document.body.querySelector('#print-recipe-sheet');
    expect(sheet?.querySelector('h1')?.textContent).toBe(
      'Fish <Deluxe> & Chips',
    );
    expect(sheet?.querySelector('deluxe')).toBeNull();
  });
});
