import React from 'react';

import {
  makePublicRecipeDiscoveryItem,
  makeRecipeDetail,
} from '../__tests__/fixtures/recipe';
import {renderWithProviders} from '../__tests__/testUtils';
import {eciperay} from '../lib/api';

import {RecipesScreen} from './RecipesScreen';

jest.mock('../lib/api');

const mockList = eciperay.recipes.list as jest.Mock;
const mockListSharedWithMe = eciperay.recipes.listSharedWithMe as jest.Mock;
const mockListPublic = eciperay.recipes.listPublic as jest.Mock;

/**
 * Variant matrix for the recipes list page, native host (#840).
 *
 * Enumerated like the web matrix: every viewer variant in
 * `VIEWER_VARIANTS` must have a case, and the completeness test
 * fails loudly when one is missing.
 *
 * Composition contract (the unified browse, #412): the screen
 * drives own / shared-with-me / public-discovery queries from one
 * filter state.
 * - owner (signed-in, with own recipes) → own rows WITH their
 *   log-cook control, shared rows after them badged "Shared" with
 *   NO log-cook control, and the discovery section below.
 * - signed-in non-owner (no own recipes) → no own rows and no own
 *   log-cook control; the shared rows (badged, no log-cook) and the
 *   discovery section still render.
 * - signed-out → the app is auth-gated at the root navigator, so a
 *   signed-out viewer never reaches this screen in the app; the
 *   host-level composition for a viewer with no own and no shared
 *   recipes is the discovery-only browse (the public catalog alone),
 *   which is what this case pins.
 */
const VIEWER_VARIANTS = ['owner', 'signed-in-non-owner', 'signed-out'] as const;
type ViewerVariant = (typeof VIEWER_VARIANTS)[number];

const ownRecipe = () =>
  makeRecipeDetail({id: 'own-1', title: 'Pasta Night'});
const sharedRecipe = () =>
  makeRecipeDetail({
    id: 'shared-1',
    slug: 'shared-soup',
    title: 'Shared Soup',
    userId: 'other-user',
  });
const discoveryRecipe = () =>
  makePublicRecipeDiscoveryItem({
    id: 'public-1',
    slug: 'public-pie',
    title: 'Public Pie',
  });

type MatrixCase = {
  variant: ViewerVariant;
  own: ReturnType<typeof makeRecipeDetail>[];
  shared: ReturnType<typeof makeRecipeDetail>[];
  expectOwnRow: boolean;
  expectSharedRow: boolean;
};

const MATRIX: MatrixCase[] = [
  {
    variant: 'owner',
    own: [ownRecipe()],
    shared: [sharedRecipe()],
    expectOwnRow: true,
    expectSharedRow: true,
  },
  {
    variant: 'signed-in-non-owner',
    own: [],
    shared: [sharedRecipe()],
    expectOwnRow: false,
    expectSharedRow: true,
  },
  {
    variant: 'signed-out',
    own: [],
    shared: [],
    expectOwnRow: false,
    expectSharedRow: false,
  },
];

describe('RecipesScreen viewer variant matrix (#840, native)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockListPublic.mockResolvedValue([discoveryRecipe()]);
  });

  test.each(MATRIX)(
    '$variant',
    async ({own, shared, expectOwnRow, expectSharedRow}) => {
      mockList.mockResolvedValue(own);
      mockListSharedWithMe.mockResolvedValue(shared);
      const utils = await renderWithProviders(<RecipesScreen />);

      // The discovery (public catalog) row renders for every variant.
      expect(await utils.findByLabelText(/^Public Pie/)).toBeTruthy();

      if (expectOwnRow) {
        expect(await utils.findByLabelText('Pasta Night')).toBeTruthy();
        // Own rows keep their log-cook control (cook logs are owner-only).
        expect(utils.queryByLabelText('Log a cook of Pasta Night')).toBeTruthy();
      } else {
        expect(utils.queryByLabelText('Pasta Night')).toBeNull();
        expect(utils.queryByLabelText('Log a cook of Pasta Night')).toBeNull();
      }

      if (expectSharedRow) {
        expect(await utils.findByLabelText('Shared Soup')).toBeTruthy();
        // The Shared badge folds into the row's composite label, and
        // shared rows render no log-cook control.
        expect(utils.getByLabelText(/, Shared$/)).toBeTruthy();
        expect(utils.queryByLabelText('Log a cook of Shared Soup')).toBeNull();
      } else {
        expect(utils.queryByLabelText('Shared Soup')).toBeNull();
      }
    },
  );

  test('the matrix enumerates every viewer variant', () => {
    const covered = new Set(MATRIX.map(entry => entry.variant));
    expect([...covered].sort()).toEqual([...VIEWER_VARIANTS].sort());
  });
});
