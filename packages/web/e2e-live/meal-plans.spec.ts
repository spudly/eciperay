import {expect, test} from '@playwright/test';

import {
  createRecipeViaUi,
  deleteMealPlanViaApi,
  deleteRecipeViaApi,
  type CreatedRecipe,
} from './flows.js';
import {QA_SKIP_REASON, hasQaAccount, uniqueCiName} from './qa.js';

/**
 * Meal plan flow (issue #233): create a plan containing a CI recipe, generate
 * its shopping list, and check an item off.
 */
test.skip(!hasQaAccount, QA_SKIP_REASON);

test.describe('live meal plans', () => {
  let recipe: CreatedRecipe | null = null;
  let planId: string | null = null;

  test.afterEach(async ({page}) => {
    if (planId) {
      await deleteMealPlanViaApi(page, planId);
      planId = null;
    }
    if (recipe) {
      await deleteRecipeViaApi(page, recipe.id);
      recipe = null;
    }
  });

  test('create a plan, add the recipe, check off the shopping list', async ({
    page,
  }) => {
    recipe = await createRecipeViaUi(page, uniqueCiName('Planned'), value => {
      recipe = value;
    });
    const planTitle = uniqueCiName('Week Plan');

    await page.goto('/meal-plans/new');
    await page.getByPlaceholder('Plan title').fill(planTitle);
    // Set a one-week dated window (today through +7 days). Dated plans
    // are covered again now that issue #251 is fixed: it made dated
    // plan create/edit/detail 500 server-side, so this spec previously
    // had to leave the dates unset to pass.
    const toDateOnly = (date: Date) =>
      [
        date.getFullYear(),
        String(date.getMonth() + 1).padStart(2, '0'),
        String(date.getDate()).padStart(2, '0'),
      ].join('-');
    const startsOn = new Date();
    const endsOn = new Date(startsOn);
    endsOn.setDate(endsOn.getDate() + 7);
    await page.getByLabel('Starts on').fill(toDateOnly(startsOn));
    await page.getByLabel('Ends on').fill(toDateOnly(endsOn));
    // The plan form is details-only since #646 tranche 1: saving creates
    // the plan empty and lands on the detail (view) page, where entries
    // are added inline. Entries are no longer picked on the create form.
    await page.getByRole('button', {name: 'Save plan'}).click();

    // Plan ids are UUIDs — matching the bare segment would also match
    // /meal-plans/new, which masked a failed save in earlier rounds.
    await expect(page).toHaveURL(/\/meal-plans\/[0-9a-f-]{36}$/, {
      timeout: 15_000,
    });
    planId = page.url().split('/meal-plans/')[1]!;
    await expect(page.getByText(planTitle)).toBeVisible();

    // Add the CI recipe to the plan's first day through the detail
    // page's inline picker: the day's "Add recipe" action opens a
    // search-first panel (field labeled "Search recipes to add"); results only
    // appear after typing, and the result row is a button labeled
    // "Add <title>" whose text carries the DS kind prefix
    // ("Recipe · <title>"). Picking it performs the add and closes the
    // panel; quantity defaults to 1 — what this spec wants.
    // Since #646 tranche 3 the dated detail page opens on the DS
    // month grid, where a day's "Add recipe" action does not render:
    // enter the plan's first day (today) through its month cell first.
    // The cell's "View <weekday> on its own" button repeats weekly, so
    // pick the one in today's week row of the grid (the grid starts on
    // the Sunday of the week containing the 1st of today's month).
    const monthGridStart = new Date(
      startsOn.getFullYear(),
      startsOn.getMonth(),
      1,
    );
    monthGridStart.setDate(
      monthGridStart.getDate() - monthGridStart.getDay(),
    );
    const gridWeek = Math.floor(
      (Date.UTC(
        startsOn.getFullYear(),
        startsOn.getMonth(),
        startsOn.getDate(),
      ) -
        Date.UTC(
          monthGridStart.getFullYear(),
          monthGridStart.getMonth(),
          monthGridStart.getDate(),
        )) /
        (7 * 24 * 60 * 60 * 1000),
    );
    const weekday = startsOn.toLocaleDateString('en-US', {weekday: 'long'});
    await page
      .getByRole('button', {name: `View ${weekday} on its own`})
      .nth(gridWeek)
      .click();
    await page.getByRole('button', {name: 'Add recipe'}).first().click();
    // The picker's search field is labeled "Search recipes to add" —
    // the AppShell header search carries the plain "Search recipes"
    // label/placeholder, so an unscoped placeholder match is ambiguous.
    const pickerSearch = page.getByRole('textbox', {
      name: 'Search recipes to add',
    });
    await pickerSearch.fill(recipe.title);
    await page
      .getByRole('button', {name: `Add ${recipe.title}`})
      .click();
    await expect(pickerSearch).toBeHidden({timeout: 15_000});
    // The recipe title renders in several places on the detail page
    // (entry row, nutrition, shopping preview) — one visible match is
    // enough to prove the recipe is on the plan.
    await expect(page.getByText(recipe.title).first()).toBeVisible();

    // Shopping list: the recipe's ingredient appears and can be checked.
    // The DS detail page renders the action in its href form (#248), so
    // it is a link, not a button.
    await page.getByRole('link', {name: 'Shopping list'}).click();
    await expect(page).toHaveURL(/\/shopping-list$/);
    await expect(page.getByText('CI Test Ingredient')).toBeVisible({
      timeout: 15_000,
    });
    // Target the ingredient's own row: the list is generated from a
    // persistent dataset, so "the first checkbox" is not a stable
    // identity for this item. On the DS shopping-list page the row
    // itself carries the checkbox semantics (role + aria-checked,
    // accessible name "CI Test Ingredient, <quantity>") — there is no
    // listitem wrapper or nested control to scope through.
    const checkbox = page.getByRole('checkbox', {name: /CI Test Ingredient/});
    await checkbox.check();
    await expect(checkbox).toBeChecked();
  });
});
