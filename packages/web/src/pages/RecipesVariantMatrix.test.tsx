import {screen, waitFor} from '@testing-library/react';
import {http, HttpResponse} from 'msw';

import {server} from '../test/msw/server.js';
import {renderWithProviders} from '../test/testUtils.js';

import {RecipesPage} from './RecipesPage.js';

/**
 * Variant matrix for the recipes list page, web host (#840).
 *
 * Enumerated like the detail matrix: every viewer variant in
 * `VIEWER_VARIANTS` must have a case, and the completeness test
 * fails loudly when one is missing.
 *
 * Composition contract (the unified browse, #409/#622):
 * - owner (signed-in, with own recipes) → the unified browse: the
 *   "Your recipes" section with a log-cook control on own rows,
 *   shared rows badged in the same section, and Discover below.
 * - signed-in non-owner (no own recipes; recipes shared with them
 *   and the public catalog) → the same unified browse with NO own
 *   rows and no log-cook control for an own recipe: shared rows and
 *   Discover still render.
 * - signed-out → the public variant of the same page: the
 *   "Discover recipes" public browse only — no "Your recipes"
 *   section and no log-cook controls at all.
 */
const VIEWER_VARIANTS = ['owner', 'signed-in-non-owner', 'signed-out'] as const;
type ViewerVariant = (typeof VIEWER_VARIANTS)[number];

const API = 'http://localhost:8080';

type MatrixCase = {
  variant: ViewerVariant;
  scenario: string;
  withAuth: boolean;
  setup?: () => void;
  presentTexts: string[];
  absentTexts: string[];
  presentButtons: string[];
  absentButtonPattern?: RegExp;
};

const MATRIX: MatrixCase[] = [
  {
    variant: 'owner',
    scenario: 'signed-in with own recipes, shared rows, and discovery',
    withAuth: true,
    presentTexts: ['Your recipes', 'Discover', 'Test Recipe', 'Shared'],
    absentTexts: ['Discover recipes'],
    presentButtons: ['Log a cook of Test Recipe'],
  },
  {
    variant: 'signed-in-non-owner',
    scenario: 'signed-in with no own recipes — shared and discovery only',
    withAuth: true,
    setup: () => {
      server.use(
        http.get(`${API}/api/recipes`, () => HttpResponse.json([])),
      );
    },
    presentTexts: ['Your recipes', 'Discover', 'Shared Pasta', 'Shared'],
    absentTexts: ['Test Recipe', 'Discover recipes'],
    presentButtons: [],
    absentButtonPattern: /^Log a cook of Test Recipe$/,
  },
  {
    variant: 'signed-out',
    scenario: 'no session — the public browse only',
    withAuth: false,
    presentTexts: ['Discover recipes', 'Shared Pasta'],
    absentTexts: ['Your recipes', 'Test Recipe'],
    presentButtons: [],
    absentButtonPattern: /Log a cook/,
  },
];

describe('RecipesPage viewer variant matrix (#840, web)', () => {
  test.each(MATRIX)(
    '$variant — $scenario',
    async ({
      withAuth,
      setup,
      presentTexts,
      absentTexts,
      presentButtons,
      absentButtonPattern,
    }) => {
      setup?.();
      await renderWithProviders(<RecipesPage />, {withAuth});
      for (const text of presentTexts) {
        // getAllByText: a title can legitimately appear in two
        // sections at once (the shared row and the discovery row
        // both carry the default fixture's "Shared Pasta").
        await waitFor(() => {
          expect(screen.getAllByText(text).length).toBeGreaterThan(0);
        });
      }
      for (const name of presentButtons) {
        expect(
          screen.getByRole('button', {name}),
        ).toBeInTheDocument();
      }
      for (const text of absentTexts) {
        expect(screen.queryByText(text)).not.toBeInTheDocument();
      }
      if (absentButtonPattern) {
        expect(
          screen.queryByRole('button', {name: absentButtonPattern}),
        ).not.toBeInTheDocument();
      }
    },
  );

  test('the matrix enumerates every viewer variant', () => {
    const covered = new Set(MATRIX.map(entry => entry.variant));
    expect([...covered].sort()).toEqual([...VIEWER_VARIANTS].sort());
  });
});
