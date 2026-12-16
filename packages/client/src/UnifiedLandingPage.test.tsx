import {fireEvent, screen} from '@testing-library/react';

import {
  eciperayInstallBannerFixture,
  shellConsentBannerFixture,
} from './appShellFixtures.js';
import {renderWithProviders} from './test/pageTestUtils.js';
import {eciperayFooterFixture} from './tagsFixtures.js';
import {
  unifiedLandingGuestFixture,
  unifiedLandingSharedFixture,
  unifiedLandingSignedInFixture,
} from './tranche2PageFixtures.js';
import {UnifiedLandingPage} from './UnifiedLandingPage.js';
import {UnifiedLandingPageGuestLead} from './UnifiedLandingPageGuestLead.js';
import {UnifiedLandingPageRecipeRailSection} from './UnifiedLandingPageRecipeRailSection.js';
import {UnifiedLandingPageSignedInLead} from './UnifiedLandingPageSignedInLead.js';

// Dedicated tests for the migrated UnifiedLandingPage host module
// (#1022, DS #1137): the guest lead renders the hero and CTAs, the
// signed-in lead renders today's meal plan and recent recipes (with the
// cook-log form as the open row's accessory), the shared rail and
// feature sections render in both variants, and the banners render
// when supplied.
describe('UnifiedLandingPage', () => {
  test('renders the guest lead, rail, features, and banners', async () => {
    await renderWithProviders(
      <UnifiedLandingPage
        footer={eciperayFooterFixture}
        consentBanner={shellConsentBannerFixture}
        installBanner={eciperayInstallBannerFixture}
        {...unifiedLandingSharedFixture}
        {...unifiedLandingGuestFixture}
      />,
    );
    expect(
      screen.getByText('Your recipes, organized and ready to cook'),
    ).toBeInTheDocument();
    expect(screen.getByText('Sign in')).toBeInTheDocument();
    expect(screen.getByText('Sign up free')).toBeInTheDocument();
    expect(screen.getByText('From the community')).toBeInTheDocument();
    expect(screen.getByText('Tuscan Chicken')).toBeInTheDocument();
    expect(screen.getByText('Everything you need to cook')).toBeInTheDocument();
    expect(screen.getByText('Tweak any recipe')).toBeInTheDocument();
  });

  test('renders the guest lead without CTAs or banners', async () => {
    await renderWithProviders(
      <UnifiedLandingPageGuestLead heroTitle="Hero" heroSubtitle="Sub" />,
    );
    expect(screen.getByText('Hero')).toBeInTheDocument();
    expect(screen.getByText('Sub')).toBeInTheDocument();
    expect(screen.queryByText('Sign in')).toBeNull();
  });

  test('renders the signed-in lead with meal plan, recent rows, and cook-log form', async () => {
    const onLogCookPress = jest.fn();
    await renderWithProviders(
      <UnifiedLandingPage
        {...unifiedLandingSharedFixture}
        {...unifiedLandingSignedInFixture}
        onLogCookPress={onLogCookPress}
        cookLogForm={{
          recipeId: 'tuscan-chicken',
          onSubmit: () => {
            /* noop */
          },
          onSkip: () => {
            /* noop */
          },
          isPending: false,
          title: 'How did it go?',
          notesPlaceholder: 'Notes',
          secondaryLabel: 'Skip',
        }}
      />,
    );
    expect(screen.getByText('Welcome back')).toBeInTheDocument();
    expect(screen.getByText('Pick up where you left off.')).toBeInTheDocument();
    expect(screen.getByText("Today's meal plan")).toBeInTheDocument();
    expect(screen.getByText('Weeknight plan')).toBeInTheDocument();
    expect(screen.getByText('Fudgy Brownies')).toBeInTheDocument();
    expect(screen.getByText('Recently viewed')).toBeInTheDocument();
    expect(screen.getByText('How did it go?')).toBeInTheDocument();
  });

  test('renders the signed-in lead loading and empty states without subtitle or meal plan', async () => {
    await renderWithProviders(
      <UnifiedLandingPageSignedInLead
        title="Welcome"
        recentTitle="Recently viewed"
        recentEmptyMessage="Nothing yet"
        loadingRecent
      />,
    );
    expect(screen.getByText('Welcome')).toBeInTheDocument();
    await renderWithProviders(
      <UnifiedLandingPageSignedInLead
        title="Welcome"
        recentTitle="Recently viewed"
        recentEmptyMessage="Nothing yet"
        recentRecipes={[]}
      />,
    );
    expect(screen.getByText('Nothing yet')).toBeInTheDocument();
  });

  test('renders the rail loading state and empty rail without a message', async () => {
    await renderWithProviders(
      <UnifiedLandingPageRecipeRailSection
        recipeRailTitle="Rail"
        recipeRail={[]}
        loadingRecipeRail
      />,
    );
    expect(screen.getByText('Rail')).toBeInTheDocument();
    await renderWithProviders(
      <UnifiedLandingPageRecipeRailSection recipeRailTitle="Rail" recipeRail={[]} />,
    );
    expect(screen.queryByText('No public recipes yet — check back soon.')).toBeNull();
  });

  test('renders the empty rail message when one is supplied', async () => {
    await renderWithProviders(
      <UnifiedLandingPageRecipeRailSection
        recipeRailTitle="Rail"
        recipeRail={[]}
        recipeRailEmptyMessage="No public recipes yet — check back soon."
      />,
    );
    expect(
      screen.getByText('No public recipes yet — check back soon.'),
    ).toBeInTheDocument();
  });

  test('renders recent rows without a cook-log form for them', async () => {
    const recentRecipes = [
      {
        id: 'tuscan-chicken',
        href: '/recipes/tuscan-chicken',
        title: 'Tuscan Chicken',
        subtitle: '4 servings · 45 min',
        rating: 4,
      },
    ];
    await renderWithProviders(
      <UnifiedLandingPageSignedInLead
        title="Welcome"
        recentTitle="Recently viewed"
        recentRecipes={recentRecipes}
      />,
    );
    expect(screen.getByText('Tuscan Chicken')).toBeInTheDocument();
    await renderWithProviders(
      <UnifiedLandingPageSignedInLead
        title="Welcome"
        recentTitle="Recently viewed"
        recentRecipes={recentRecipes}
        cookLogForm={{
          recipeId: 'some-other-recipe',
          onSubmit: () => {
            /* noop */
          },
          onSkip: () => {
            /* noop */
          },
          isPending: false,
          title: 'How did it go?',
          notesPlaceholder: 'Notes',
          secondaryLabel: 'Skip',
        }}
      />,
    );
    expect(screen.queryByText('How did it go?')).toBeNull();
  });

  test('toggles the showcase comparison through the page', async () => {
    await renderWithProviders(
      <UnifiedLandingPage
        {...unifiedLandingSharedFixture}
        {...unifiedLandingGuestFixture}
      />,
    );
    expect(screen.getByText('The recipe as written.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('switch', {name: 'Show tweaked version'}));
    expect(screen.getByText('The recipe as you made it.')).toBeInTheDocument();
  });
});
