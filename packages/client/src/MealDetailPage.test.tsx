import {screen} from '@testing-library/react';

import {renderWithProviders} from './test/pageTestUtils.js';
import {mealDetailFixture} from './mealDetailFixtures.js';
import {
  MealDetailPage,
  type MealDetailPageProps,
} from './MealDetailPage.js';

const fixture = mealDetailFixture;

const baseProps: MealDetailPageProps = {
  title: fixture.title,
  notes: fixture.notes,
  nutritionLabel: fixture.nutritionLabel,
  members: fixture.members,
  cookHref: '/meals/sunday-chicken-dinner/cook',
  editHref: '/meals/sunday-chicken-dinner/edit',
};

// Dedicated tests for the migrated MealDetailPage host module
// (#1010, DS #1137; per DS #1103 the page has its own test
// file), written directly in the client package's Jest setup
// (renderWithProviders from pageTestUtils, jest-dom matchers).
// The module carries the page implementation copied from the
// DS page source, and the pins are the DS page test's
// (MealDetailPage.test.tsx in spudly/design-system), translated
// to rendered-DOM assertions: the title, notes, and nutrition
// line in order; the Cook/Edit href links; member rows in
// host order, each carrying its pre-composed subtitle, with
// the unavailable member disabled and suffixed; the
// direct-ingredients section only for a non-empty list, as
// plain rows with their subtitles; and the loading skeleton —
// title and meta bones, the Cook/Edit actions inert, exactly
// three dummy member rows, and no real meal content, including
// no ingredients section even when a populated list is passed.
// The hosts' data fetching stays covered by web's
// MealDetailPage test and native's MealDetailScreen test.
describe('MealDetailPage', () => {
  test('renders title, notes, and nutrition in order, then the Cook/Edit links', async () => {
    await renderWithProviders(<MealDetailPage {...baseProps} />);
    const title = screen.getByText('Sunday Chicken Dinner');
    const notes = screen.getByText(
      'The kids asked for the Tuscan chicken again.',
    );
    const nutrition = screen.getByText('1,240 cal · 82g protein');
    expect(
      title.compareDocumentPosition(notes) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      notes.compareDocumentPosition(nutrition) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(screen.getByRole('link', {name: 'Cook meal'})).toHaveAttribute(
      'href',
      '/meals/sunday-chicken-dinner/cook',
    );
    expect(screen.getByRole('link', {name: 'Edit'})).toHaveAttribute(
      'href',
      '/meals/sunday-chicken-dinner/edit',
    );
  });

  test('omits the notes and nutrition lines when they are absent', async () => {
    await renderWithProviders(
      <MealDetailPage
        title={fixture.title}
        members={fixture.members.slice(0, 1)}
        cookHref={baseProps.cookHref}
        editHref={baseProps.editHref}
      />,
    );
    expect(screen.getByText('Sunday Chicken Dinner')).toBeInTheDocument();
    expect(
      screen.queryByText('The kids asked for the Tuscan chicken again.'),
    ).not.toBeInTheDocument();
    expect(screen.queryByText('1,240 cal · 82g protein')).not.toBeInTheDocument();
  });

  test('renders member rows in host order, each with its pre-composed subtitle; the unavailable member is suffixed and not a link', async () => {
    await renderWithProviders(<MealDetailPage {...baseProps} />);
    expect(
      screen.getByRole('link', {name: /Creamy Tuscan Garlic Chicken/}),
    ).toHaveAttribute('href', '/recipes/tuscan-chicken');
    expect(
      screen.getByRole('link', {name: /Fudgy Brownies/}),
    ).toHaveAttribute('href', '/recipes/fudgy-brownies');
    // Member order and subtitles (the DS test's pins): each
    // member's title renders in host order, followed by its own
    // pre-composed subtitle before the next member's title.
    const firstTitle = screen.getByText('Creamy Tuscan Garlic Chicken');
    const firstSubtitle = screen.getByText(
      '6 servings · 640 cal · 42g protein · satiety 74',
    );
    const secondTitle = screen.getByText('Fudgy Brownies');
    const secondSubtitle = screen.getByText(
      '12 servings · 310 cal · 4g protein · satiety 38',
    );
    const thirdTitle = screen.getByText('Arroz con Pollo (unavailable)');
    const thirdSubtitle = screen.getByText('8 servings');
    expect(
      firstTitle.compareDocumentPosition(firstSubtitle) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      firstSubtitle.compareDocumentPosition(secondTitle) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      secondTitle.compareDocumentPosition(secondSubtitle) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      secondSubtitle.compareDocumentPosition(thirdTitle) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      thirdTitle.compareDocumentPosition(thirdSubtitle) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      screen.queryByRole('link', {name: /Arroz con Pollo/}),
    ).not.toBeInTheDocument();
  });

  test('renders the direct-ingredients section only for a non-empty list, as plain rows with their subtitles', async () => {
    await renderWithProviders(
      <MealDetailPage {...baseProps} ingredients={fixture.ingredients} />,
    );
    const recipesHeading = screen.getByText('Recipes');
    const ingredientsHeading = screen.getByText('Ingredients');
    expect(
      recipesHeading.compareDocumentPosition(ingredientsHeading) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(screen.getByText('Olive oil')).toBeInTheDocument();
    expect(screen.getByText('2 tbsp · 240 cal')).toBeInTheDocument();
    expect(screen.getByText('Parmesan')).toBeInTheDocument();
    expect(
      screen.getByText('1/2 cup · 210 cal · 19g protein'),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('link', {name: /Olive oil/}),
    ).not.toBeInTheDocument();
  });

  test('omits the direct-ingredients section when no ingredients are passed', async () => {
    await renderWithProviders(<MealDetailPage {...baseProps} />);
    expect(screen.queryByText('Ingredients')).not.toBeInTheDocument();
    expect(screen.queryByText('Olive oil')).not.toBeInTheDocument();
  });

  test('omits the direct-ingredients section for an empty ingredients list', async () => {
    await renderWithProviders(<MealDetailPage {...baseProps} ingredients={[]} />);
    expect(screen.queryByText('Ingredients')).not.toBeInTheDocument();
    expect(screen.queryByText('Olive oil')).not.toBeInTheDocument();
  });

  test('loading renders the skeleton layout: header bones, inert actions, exactly three dummy member rows, no real content', async () => {
    const view = await renderWithProviders(
      <MealDetailPage {...baseProps} ingredients={fixture.ingredients} loading />,
    );
    // Positive skeleton pins, preserving the DS regression
    // test's checks (MealDetailPage.test.tsx in the DS repo).
    // Bones are the elements the DS hiddenBones helper counts:
    // name="SkeletonBone" and aria-hidden="true" — 10 in
    // total: the title bone and the two meta-line bones in the
    // header, the Recipes section's title bone, and exactly
    // three dummy member rows at a title bone and a subtitle
    // bone each. The busy regions pin the same structure: the
    // loading Recipes section (7 bones — its title bone plus
    // the three rows') and each dummy row itself (2 bones).
    const bones = view.container.querySelectorAll(
      '[name="SkeletonBone"][aria-hidden="true"]',
    );
    expect(bones.length).toBe(10);
    const busyBoneCounts = [
      ...view.container.querySelectorAll('[aria-busy="true"]'),
    ].map(
      (region) =>
        region.querySelectorAll('[name="SkeletonBone"][aria-hidden="true"]')
          .length,
    );
    expect(busyBoneCounts.filter((count) => count === 7).length).toBe(1);
    expect(busyBoneCounts.filter((count) => count === 2).length).toBe(3);
    // The Cook/Edit actions stay in place as inert skeleton
    // buttons: rendered, disabled, and linking nowhere — the
    // loading render contains no anchors at all.
    const buttons = [...view.container.querySelectorAll('button')];
    expect(buttons.map((button) => button.textContent)).toEqual([
      'Cook meal',
      'Edit',
    ]);
    for (const button of buttons) {
      expect(button).toBeDisabled();
      expect(button).toHaveAttribute('aria-disabled', 'true');
    }
    expect(view.container.querySelectorAll('a').length).toBe(0);
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    // No real meal content renders while loading — including
    // the populated ingredients list passed above: loading
    // hides the ingredients section along with its rows.
    expect(
      screen.queryByText('Sunday Chicken Dinner'),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText('Creamy Tuscan Garlic Chicken'),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText('The kids asked for the Tuscan chicken again.'),
    ).not.toBeInTheDocument();
    expect(screen.queryByText('1,240 cal · 82g protein')).not.toBeInTheDocument();
    expect(screen.queryByText('Ingredients')).not.toBeInTheDocument();
    expect(screen.queryByText('Olive oil')).not.toBeInTheDocument();
    expect(screen.queryByText('Parmesan')).not.toBeInTheDocument();
  });
});
