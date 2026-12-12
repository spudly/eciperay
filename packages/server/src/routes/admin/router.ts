import type {Request} from 'express';
import {Router} from 'express';

import {query as defaultQuery} from '../../db/query.js';
import {requireAdmin} from '../../middleware/requireAdmin.js';
import {requireAuth, type AuthedRequest} from '../../middleware/requireAuth.js';

import {
  adminGenerateImage,
  adminMakePublic,
  adminRunLinking,
  adminSetProvenance,
} from './actions.js';
import {adminGenerateAllImages} from './backfillImages.js';
import {deleteAdminUser} from './deleteUser.js';
import {getDataQuality} from './getDataQuality.js';
import {getAdminUsers} from './getUsers.js';
import {
  adminConfirmNutritionMatch,
  adminRejectNutritionMatch,
} from './nutritionMatches.js';
import {adminRewordRecipe} from './rewordRecipe.js';
import {
  setUserAdminRole,
  setUserInternalTestRole,
} from './setUserRole.js';

type QueryFn = typeof defaultQuery;

const a = (req: Request) => req as AuthedRequest;

/**
 * Admin data-quality routes (#831): every route sits behind
 * requireAuth + requireAdmin — the queue spans all users' recipes,
 * so admin is checked in the database on every call (#621 pattern).
 */
export const createAdminRouter = (queryFn: QueryFn) => {
  const router = Router();
  router.get('/data-quality', requireAuth, requireAdmin(queryFn), (_req, res) =>
    getDataQuality(res, queryFn),
  );
  // User management (#978): list/search users and toggle the
  // Admin / QA (internal-test) role flags, behind the same
  // requireAuth + requireAdmin gate as every admin route.
  router.get('/users', requireAuth, requireAdmin(queryFn), (req, res) =>
    getAdminUsers(req, res, queryFn),
  );
  router.post(
    '/users/:userId/admin',
    requireAuth,
    requireAdmin(queryFn),
    (req, res) => setUserAdminRole(a(req), res, queryFn),
  );
  router.delete(
    '/users/:userId',
    requireAuth,
    requireAdmin(queryFn),
    (req, res) => deleteAdminUser(a(req), res, queryFn),
  );
  router.post(
    '/users/:userId/internal-test',
    requireAuth,
    requireAdmin(queryFn),
    (req, res) => setUserInternalTestRole(a(req), res, queryFn),
  );
  router.post(
    '/data-quality/generate-images',
    requireAuth,
    requireAdmin(queryFn),
    (_req, res) => adminGenerateAllImages(res, queryFn),
  );
  router.post(
    '/data-quality/:recipeId/generate-image',
    requireAuth,
    requireAdmin(queryFn),
    (req, res) => adminGenerateImage(a(req), res, queryFn),
  );
  router.post(
    '/data-quality/:recipeId/link-ingredients',
    requireAuth,
    requireAdmin(queryFn),
    (req, res) => adminRunLinking(a(req), res, queryFn),
  );
  router.post(
    '/data-quality/:recipeId/provenance',
    requireAuth,
    requireAdmin(queryFn),
    (req, res) => adminSetProvenance(a(req), res, queryFn),
  );
  router.post(
    '/data-quality/:recipeId/reword',
    requireAuth,
    requireAdmin(queryFn),
    (req, res) => adminRewordRecipe(a(req), res, queryFn),
  );
  router.post(
    '/data-quality/:recipeId/make-public',
    requireAuth,
    requireAdmin(queryFn),
    (req, res) => adminMakePublic(a(req), res, queryFn),
  );
  // Nutrition matching confirmation (#1051): confirm one proposed
  // USDA/OFF entry for an unconfirmed AI estimate, or reject the
  // whole proposed set. Keyed by the shared cache row id, not a
  // recipe id — one decision heals every consumer of the ingredient.
  router.post(
    '/data-quality/nutrition-matches/:nutritionId/confirm',
    requireAuth,
    requireAdmin(queryFn),
    (req, res) => adminConfirmNutritionMatch(a(req), res, queryFn),
  );
  router.post(
    '/data-quality/nutrition-matches/:nutritionId/reject',
    requireAuth,
    requireAdmin(queryFn),
    (req, res) => adminRejectNutritionMatch(a(req), res, queryFn),
  );
  return router;
};
