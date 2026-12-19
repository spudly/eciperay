import {makeRecipeDetail} from '../test/fixtures/recipe.js';
import {makeRecipeDetailRow} from '../test/fixtures/recipeRow.js';

import {
  mapRowToPublicRecipeDetail,
  mapRowToPublicRecipeDiscoveryItem,
  mapRowToRecipeDetail,
  mapRowToRecipeListItem,
} from './mapRowToRecipeDetail.js';

describe('mapRowToRecipeDetail', () => {
  test('maps snake_case recipe row to camelCase RecipeDetail', () => {
    expect(mapRowToRecipeDetail(makeRecipeDetailRow())).toEqual(
      makeRecipeDetail(),
    );
  });

  test('maps provenance onto the detail, defaulting a missing detail to null', () => {
    const mapped = mapRowToRecipeDetail({
      ...makeRecipeDetailRow(),
      provenance_source: 'import_url',
      provenance_detail: null,
    });
    expect(mapped.provenance).toEqual({
      source: 'import_url',
      detail: null,
      author: null,
    });
  });

  test('maps the captured source author onto the detail (#900)', () => {
    const mapped = mapRowToRecipeDetail({
      ...makeRecipeDetailRow(),
      provenance_source: 'import_url',
      provenance_detail: 'https://www.juliasalbum.com/recipes/pasta',
      provenance_author: 'Julia',
    });
    expect(mapped.provenance).toEqual({
      source: 'import_url',
      detail: 'https://www.juliasalbum.com/recipes/pasta',
      author: 'Julia',
    });
  });

  test('maps reworded-at and change summary when the row carries them (#1285 tranche 6)', () => {
    const mapped = mapRowToRecipeDetail({
      ...makeRecipeDetailRow(),
      instructions_reworded_at: '2026-12-01T00:00:00.000Z',
      change_summary: 'Fixed the seasoning',
    });
    expect(mapped.instructionsRewordedAt).toBe('2026-12-01T00:00:00.000Z');
    expect(mapped.activeVersionChangeSummary).toBe('Fixed the seasoning');
  });

  test('returns the stored slug verbatim, suffix included (#498)', () => {
    // The stored slug is the canonical slug (the same value Discover
    // and the sitemap serve): the detail DTO must not re-derive,
    // strip, or otherwise rewrite it.
    const mapped = mapRowToRecipeDetail(
      makeRecipeDetailRow({slug: 'qa-finalization-public-pie-3'}),
    );
    expect(mapped.slug).toBe('qa-finalization-public-pie-3');
  });
});

describe('mapRowToPublicRecipeDetail', () => {
  test('omits owner userId from mapped recipe', () => {
    const mapped = mapRowToPublicRecipeDetail(
      makeRecipeDetailRow({user_id: 'owner-uuid'}),
    );
    expect(mapped).toEqual({
      ...makeRecipeDetail({userId: 'owner-uuid'}),
      userId: undefined,
      authorDisplayName: null,
    });
    expect('userId' in mapped).toBe(false);
  });

  test('exposes the author display name the query resolved', () => {
    const mapped = mapRowToPublicRecipeDetail(
      makeRecipeDetailRow({author_display_name: 'Chef Alex'}),
    );
    expect(mapped.authorDisplayName).toBe('Chef Alex');
  });
});

const emptyNutritionColumns = {
  calories: null,
  protein_g: null,
  carbs_g: null,
  fat_g: null,
  fiber_g: null,
  sugar_g: null,
  sodium_mg: null,
  prepared_weight_g: null,
  satiety_score: null,
  nutrition_status: null,
  nutrition_disclaimer: null,
  nutrition_updated_at: null,
  community_rating_average: null,
  community_rating_count: 0,
};

describe('mapRowToRecipeListItem', () => {
  test('maps list row fields including imageUrl', () => {
    const mapped = mapRowToRecipeListItem({
      id: 'recipe-uuid-1',
      visibility: 'private',
      slug: 'pasta',
      content_revision: 1,
      cloned_from_recipe_id: null,
      star_rating: null,
      active_version_id: 'version-uuid-1',
      version_id: 'version-uuid-1',
      version_number: 1,
      title: 'Pasta',
      description: 'Tasty',
      servings: 4,
      prep_time_min: 10,
      cook_time_min: 20,
      image_url: 'https://cdn.example/pasta.jpg',
      source_url: null,
      created_via: 'manual',
      created_at: '2024-01-01T00:00:00.000Z',
      updated_at: '2024-01-01T00:00:00.000Z',
      tags: [],
      ...emptyNutritionColumns,
    });
    expect(mapped.imageUrl).toBe('https://cdn.example/pasta.jpg');
    expect(mapped.ingredients).toEqual([]);
    expect(mapped.instructions).toEqual([]);
    expect(mapped.satietyScore).toBeNull();
  });

  test('maps shared_via onto the list item as sharedVia', () => {
    const mapped = mapRowToRecipeListItem({
      id: 'recipe-uuid-1',
      visibility: 'private',
      slug: 'pasta',
      content_revision: 1,
      cloned_from_recipe_id: null,
      star_rating: null,
      active_version_id: 'version-uuid-1',
      version_id: 'version-uuid-1',
      version_number: 1,
      title: 'Pasta',
      description: 'Tasty',
      servings: 4,
      prep_time_min: 10,
      cook_time_min: 20,
      image_url: null,
      source_url: null,
      created_via: 'manual',
      created_at: '2024-01-01T00:00:00.000Z',
      updated_at: '2024-01-01T00:00:00.000Z',
      shared_via: 'family',
      tags: [],
      ...emptyNutritionColumns,
    });
    expect(mapped.sharedVia).toBe('family');
  });
});

describe('mapRowToPublicRecipeDiscoveryItem', () => {
  test('maps discovery row fields including author display name', () => {
    const mapped = mapRowToPublicRecipeDiscoveryItem({
      id: 'recipe-public-1',
      slug: 'public-pasta',
      visibility: 'public',
      title: 'Public Pasta',
      description: 'Shared',
      servings: 2,
      prep_time_min: null,
      cook_time_min: 15,
      image_url: null,
      updated_at: '2024-01-01T00:00:00.000Z',
      author_display_name: 'Alex',
      tags: [],
      ...emptyNutritionColumns,
      satiety_score: 66,
      nutrition_status: 'ready',
      community_rating_average: 4,
      community_rating_count: 3,
    });
    expect(mapped).toEqual({
      id: 'recipe-public-1',
      slug: 'public-pasta',
      title: 'Public Pasta',
      description: 'Shared',
      servings: 2,
      yieldText: null,
      prepTimeMin: null,
      cookTimeMin: 15,
      totalTimeMin: null,
      imageUrl: null,
      visibility: 'public',
      authorDisplayName: 'Alex',
      updatedAt: '2024-01-01T00:00:00.000Z',
      tags: [],
      satietyScore: 66,
      nutritionStatus: 'ready',
      calories: null,
      proteinG: null,
      carbsG: null,
      fatG: null,
      fiberG: null,
      communityRating: {average: 4, count: 3, hasStaleRatings: false},
    });
  });
});

describe('mapRowToPublicRecipeDiscoveryItem provenance (#1132)', () => {
  test('maps provenance onto the discovery item so hosts can apply the byline rule', () => {
    const mapped = mapRowToPublicRecipeDiscoveryItem({
      id: 'recipe-imported-1',
      slug: 'whipped-greek-yogurt',
      visibility: 'public',
      title: 'Whipped Greek Yogurt',
      description: null,
      servings: 1,
      prep_time_min: null,
      cook_time_min: null,
      image_url: null,
      updated_at: '2024-01-01T00:00:00.000Z',
      author_display_name: 'Stephen Sorensen',
      provenance_source: 'import_url',
      provenance_detail: 'https://www.lilsipper.com/whipped-greek-yogurt',
      provenance_author: 'Lilsipper',
      tags: [],
      ...emptyNutritionColumns,
      satiety_score: null,
      nutrition_status: 'ready',
      community_rating_average: null,
      community_rating_count: 0,
    });
    expect(mapped.provenance).toEqual({
      source: 'import_url',
      detail: 'https://www.lilsipper.com/whipped-greek-yogurt',
      author: 'Lilsipper',
    });
    // The owner name still rides the payload (it is the byline only
    // for original provenance); the host-side resolution drops it here.
    expect(mapped.authorDisplayName).toBe('Stephen Sorensen');
  });
});

describe('mapRowToPublicRecipeDiscoveryItem nullish provenance fields (#1285 tranche 8)', () => {
  test('a discovery row with no provenance detail or author maps both to null', () => {
    const mapped = mapRowToPublicRecipeDiscoveryItem({
      id: 'recipe-imported-2',
      slug: 'plain-import',
      visibility: 'public',
      title: 'Plain Import',
      description: null,
      servings: 1,
      prep_time_min: null,
      cook_time_min: null,
      total_time_min: null,
      image_url: null,
      updated_at: '2024-01-01T00:00:00.000Z',
      author_display_name: 'Stephen Sorensen',
      provenance_source: 'import_url',
      provenance_detail: undefined,
      provenance_author: undefined,
      tags: [],
      ...emptyNutritionColumns,
      satiety_score: null,
      nutrition_status: 'ready',
      community_rating_average: null,
      community_rating_count: 0,
    });
    expect(mapped.provenance).toEqual({source: 'import_url', detail: null, author: null});
  });
});
