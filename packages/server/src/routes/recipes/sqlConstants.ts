import type {RecipeListSort, RecipeListSortDir} from '@eciperay/types';

import {
  communityRatingSelectSql,
  ingredientFilterSql,
  nutritionFilterSql,
  nutritionSelectSql,
  orderBySql,
} from './listFilterParams.js';

const listNutritionAndRatingSelect = `
         ${nutritionSelectSql},
         ${communityRatingSelectSql}
`;

export const buildListRecipesSql = (
  sort: RecipeListSort,
  sortDir: RecipeListSortDir,
  searchSql = '',
  relevanceScore = '(0)',
) => `
  select r.id, r.visibility, r.slug, r.content_revision,
         r.cloned_from_recipe_id, r.star_rating, r.active_version_id,
         rv.id as version_id, rv.version_number, rv.title, rv.description,
         rv.servings, rv.yield_text, rv.prep_time_min, rv.cook_time_min, rv.total_time_min, rv.image_url,
         rv.source_url, rv.created_via, rv.created_at, rv.updated_at,
         ${listNutritionAndRatingSelect},
         coalesce(
           json_agg(
             json_build_object('id', t.id, 'name', t.name, 'color', t.color)
           ) filter (where t.id is not null),
           '[]'
         ) as tags
  from recipes r
  join recipe_versions rv on rv.id = r.active_version_id
  left join recipe_tags rt on rt.recipe_version_id = rv.id
  left join tags t on t.id = rt.tag_id
  where r.user_id = $1
    ${ingredientFilterSql(4)}
    ${nutritionFilterSql(5)}${searchSql}
  group by r.id, rv.id
  order by ${orderBySql(sort, sortDir, {relevanceScore})}
  limit $2 offset $3
`;

export const buildListSharedWithMeSql = (
  sort: RecipeListSort,
  sortDir: RecipeListSortDir,
  searchSql = '',
  relevanceScore = '(0)',
) => `
  select r.id, r.visibility, r.slug, r.content_revision,
         r.cloned_from_recipe_id, r.star_rating, r.active_version_id,
         rv.id as version_id, rv.version_number, rv.title, rv.description,
         rv.servings, rv.yield_text, rv.prep_time_min, rv.cook_time_min, rv.total_time_min, rv.image_url,
         rv.source_url, rv.created_via, rv.created_at, rv.updated_at,
         case when g.recipe_id is not null then 'individual' else 'family' end as shared_via,
         coalesce(g.granted_at, fg.created_at) as shared_granted_at,
         ${listNutritionAndRatingSelect},
         coalesce(
           json_agg(
             json_build_object('id', t.id, 'name', t.name, 'color', t.color)
           ) filter (where t.id is not null),
           '[]'
         ) as tags
  from recipes r
  join recipe_versions rv on rv.id = r.active_version_id
  left join recipe_share_grants g
    on g.recipe_id = r.id and g.user_id = $1
  left join family_share_grants fg
    on fg.owner_user_id = r.user_id and fg.recipient_user_id = $1
  left join recipe_tags rt on rt.recipe_version_id = rv.id
  left join tags t on t.id = rt.tag_id
  where r.user_id <> $1
    and (g.recipe_id is not null or fg.recipient_user_id is not null)
    ${ingredientFilterSql(4)}
    ${nutritionFilterSql(5)}${searchSql}
  group by r.id, rv.id, g.recipe_id, g.granted_at, fg.created_at
  order by ${
    sort === 'newest'
      ? // Same total-order requirement as orderBySql (#359): granted_at
        // ties need the unique r.id tie-breaker for offset pagination.
        `shared_granted_at ${sortDir === 'asc' ? 'asc' : 'desc'}, r.id ${sortDir === 'asc' ? 'asc' : 'desc'}`
      : orderBySql(sort, sortDir, {relevanceScore})
  }
  limit $2 offset $3
`;

export const buildListPublicRecipesSql = (
  sort: RecipeListSort,
  sortDir: RecipeListSortDir,
  searchSql = '',
  relevanceScore = '(0)',
  // Per-user hard-hide exclusion (#794 tranche 1): when the caller resolved
  // an authenticated viewer, it passes the bind index holding that viewer's
  // user id and the viewer's recipe_disinterest set is excluded. Anonymous
  // callers pass nothing, so their SQL is byte-identical to before.
  hideExclusionUserParam?: number,
) => `
  select r.id, r.slug, r.visibility,
         r.provenance_source, r.provenance_detail, r.provenance_author,
         rv.title, rv.description, rv.servings, rv.yield_text, rv.prep_time_min,
         rv.cook_time_min, rv.total_time_min, rv.image_url, rv.updated_at,
         case when u.show_author_on_public_recipes
           then u.display_name else null end as author_display_name,
         ${listNutritionAndRatingSelect},
         coalesce(
           json_agg(
             json_build_object('id', t.id, 'name', t.name, 'color', t.color)
           ) filter (where t.id is not null),
           '[]'
         ) as tags
  from recipes r
  join recipe_versions rv on rv.id = r.active_version_id
  join users u on u.id = r.user_id
  left join recipe_tags rt on rt.recipe_version_id = rv.id
  left join tags t on t.id = rt.tag_id
  where r.visibility = 'public'
    ${ingredientFilterSql(3)}
    ${nutritionFilterSql(4)}${searchSql}${
      hideExclusionUserParam === undefined
        ? ''
        : `
    and not exists (
      select 1 from recipe_disinterest rd
      where rd.recipe_id = r.id and rd.user_id = $${hideExclusionUserParam}
    )`
    }
  group by r.id, rv.id, u.display_name, u.show_author_on_public_recipes
  order by ${orderBySql(sort, sortDir, {relevanceScore})}
  limit $1 offset $2
`;

/**
 * Distinct ingredient names for the By-ingredient browse picker
 * (#794 tranche 3): every ingredient name on the active version of a
 * recipe in the requester's own library — recipes they own, recipes
 * shared with them (per-recipe or family grant), and recipes they
 * saved. A saved recipe contributes only while it stays visible to
 * the saver under the tranche-1 saved-list guard (public, owned, or
 * shared); heading rows and blank names are not ingredients.
 *
 * Deduped with GROUP BY, never SELECT DISTINCT: Postgres rejects
 * ORDER BY lower(i.name) over DISTINCT because the expression is not
 * in the select list (42P10) — the DISTINCT form 500'd in prod (#1090).
 */
export const LIST_INGREDIENT_NAMES_SQL = `
  select i.name
  from ingredients i
  join recipe_versions rv on rv.id = i.recipe_version_id
  join recipes r on r.active_version_id = rv.id
  where coalesce(i.kind, 'ingredient') = 'ingredient'
    and btrim(i.name) <> ''
    and (
      r.user_id = $1
      or exists (
        select 1 from recipe_share_grants g
        where g.recipe_id = r.id and g.user_id = $1
      )
      or exists (
        select 1 from family_share_grants fg
        where fg.owner_user_id = r.user_id and fg.recipient_user_id = $1
      )
      or (
        r.visibility = 'public'
        and exists (
          select 1 from saved_recipes sr
          where sr.recipe_id = r.id and sr.user_id = $1
        )
      )
    )
  group by i.name
  order by lower(i.name) asc
`;

export const LIST_PUBLIC_RECIPES_SITEMAP_SQL = `
  select r.id, r.slug, rv.updated_at
  from recipes r
  join recipe_versions rv on rv.id = r.active_version_id
  where r.visibility = 'public'
  order by rv.updated_at desc
`;

export const GET_RECIPE_DETAIL_SQL = `
  select r.id, r.user_id, r.visibility, r.slug, r.share_token_hash,
         r.content_revision, r.cloned_from_recipe_id,
         r.provenance_source, r.provenance_detail, r.provenance_author,
         r.instructions_reworded_at,
         r.star_rating, r.active_version_id,
         rv.id as version_id, rv.version_number, rv.title, rv.description,
         rv.servings, rv.yield_text, rv.prep_time_min, rv.cook_time_min, rv.total_time_min, rv.image_url,
         rv.source_url, coalesce(rv.tips, '[]'::jsonb) as tips,
         rv.change_summary,
         rv.created_via, rv.created_at, rv.updated_at,
         ${nutritionSelectSql},
    coalesce((
      select json_agg(
        jsonb_build_object(
          'id', i.id, 'recipeVersionId', i.recipe_version_id,
          'sortOrder', i.sort_order, 'kind', i.kind, 'name', i.name,
          'quantity', i.quantity, 'unit', i.unit, 'notes', i.notes,
          'isOptional', i.is_optional, 'componentRecipeId', i.component_recipe_id
        ) order by i.sort_order
      )
      from ingredients i
      where i.recipe_version_id = rv.id
    ), '[]') as ingredients,
    coalesce((
      select json_agg(
        jsonb_build_object(
          'id', ins.id, 'recipeVersionId', ins.recipe_version_id,
          'stepNumber', ins.step_number, 'kind', ins.kind, 'title', ins.title, 'body', ins.body,
          'estimatedDurationMin', ins.estimated_duration_min,
          'ingredientReferences', ins.ingredient_references
        ) order by ins.step_number
      )
      from instructions ins
      where ins.recipe_version_id = rv.id
    ), '[]') as instructions,
    coalesce(json_agg(distinct jsonb_build_object(
      'id', t.id, 'name', t.name, 'color', t.color
    )) filter (where t.id is not null), '[]') as tags
  from recipes r
  join recipe_versions rv on rv.id = r.active_version_id
  left join recipe_tags rt on rt.recipe_version_id = rv.id
  left join tags t on t.id = rt.tag_id
  where r.id = $1 and r.user_id = $2
  group by r.id, rv.id
`;

/**
 * Batched variant of GET_RECIPE_DETAIL_SQL (#957): the identical
 * projection and grouping, with the single-recipe owner-scoped
 * predicate replaced by an any-id predicate, so a caller spanning
 * many owners (the admin data-quality queue) loads every candidate's
 * detail in ONE query instead of one query per recipe. Derived by
 * replacement so the projection can never drift from the single-row
 * query; if the source predicate ever changes shape, the replacement
 * stops matching and the #957 tests fail on the missing `any($1)`.
 */
export const GET_RECIPE_DETAILS_BATCH_SQL = GET_RECIPE_DETAIL_SQL.replace(
  'where r.id = $1 and r.user_id = $2',
  'where r.id = any($1)',
);

export const GET_PUBLIC_RECIPE_DETAIL_SQL = `
  select r.id, r.user_id, r.visibility, r.slug, r.share_token_hash,
         r.content_revision, r.cloned_from_recipe_id,
         r.provenance_source, r.provenance_detail, r.provenance_author,
         r.instructions_reworded_at,
         r.star_rating, r.active_version_id,
         rv.id as version_id, rv.version_number, rv.title, rv.description,
         rv.servings, rv.yield_text, rv.prep_time_min, rv.cook_time_min, rv.total_time_min, rv.image_url,
         rv.source_url, coalesce(rv.tips, '[]'::jsonb) as tips,
         rv.created_via, rv.created_at, rv.updated_at,
         case when u.show_author_on_public_recipes
           then u.display_name else null end as author_display_name,
         ${nutritionSelectSql},
    coalesce((
      select json_agg(
        jsonb_build_object(
          'id', i.id, 'recipeVersionId', i.recipe_version_id,
          'sortOrder', i.sort_order, 'kind', i.kind, 'name', i.name,
          'quantity', i.quantity, 'unit', i.unit, 'notes', i.notes,
          'isOptional', i.is_optional, 'componentRecipeId', i.component_recipe_id
        ) order by i.sort_order
      )
      from ingredients i
      where i.recipe_version_id = rv.id
    ), '[]') as ingredients,
    coalesce((
      select json_agg(
        jsonb_build_object(
          'id', ins.id, 'recipeVersionId', ins.recipe_version_id,
          'stepNumber', ins.step_number, 'kind', ins.kind, 'title', ins.title, 'body', ins.body,
          'estimatedDurationMin', ins.estimated_duration_min,
          'ingredientReferences', ins.ingredient_references
        ) order by ins.step_number
      )
      from instructions ins
      where ins.recipe_version_id = rv.id
    ), '[]') as instructions,
    coalesce(json_agg(distinct jsonb_build_object(
      'id', t.id, 'name', t.name, 'color', t.color
    )) filter (where t.id is not null), '[]') as tags
  from recipes r
  join recipe_versions rv on rv.id = r.active_version_id
  join users u on u.id = r.user_id
  left join recipe_tags rt on rt.recipe_version_id = rv.id
  left join tags t on t.id = rt.tag_id
  where r.id = $1
  group by r.id, rv.id, u.display_name, u.show_author_on_public_recipes
`;

export {
  GET_VERSION_DETAIL_SQL,
  LIST_VERSIONS_SQL,
} from './versionSqlConstants.js';
