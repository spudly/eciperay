import type {UnifiedLandingFeature} from './unifiedLandingCopy.js';

// The cook mode showcase for the unified landing page: the meal
// cook mode unified timeline (#964, folded into #832) — when a
// meal has more than one recipe, cook mode merges every recipe's
// steps into one back-scheduled timeline so every dish finishes
// at the same time. Kept in its own module so
// unifiedLandingFeatures stays under the max-lines limit.

const unsplashImage = (photoId: string): string =>
  `https://images.unsplash.com/${photoId}?auto=format&fit=crop&w=1200&q=80`;

export const UNIFIED_LANDING_COOK_MODE_FEATURE: UnifiedLandingFeature = {
  // The meal cook mode unified timeline (#964, folded into #832):
  // when a meal has more than one recipe, cook mode merges every
  // recipe's steps into one back-scheduled timeline so every dish
  // finishes at the same time.
  title: 'Every dish, done at the same time',
  description:
    "Cooking a meal from more than one recipe? I'll line up every recipe's steps in a single timeline, starting each dish at just the right moment so they all finish together — you just follow the next step.",
  detail:
    'The longest recipe sets the total time and shorter recipes start later, each one back-scheduled from the shared finish. Steps interleave by start time, timers are named for the step that started them, and cook mode keeps one step at a time on screen in big, readable type with the screen awake — made for messy hands, whether the meal is one recipe or five.',
  imageUrl: unsplashImage('photo-1556910103-1c02745aae4d'),
  imageAlt: 'Cooking at the stove in a home kitchen',
  href: '/meals',
  ctaLabel: 'Cook a meal',
  examplesTitle: 'One timeline for the whole meal',
  examples: [
    {
      label: 'Every dish together',
      prompt:
        'Start cooking tonight’s meal — roast chicken, mashed potatoes, and green beans',
      result:
        'Your timeline is ready: potatoes on first, chicken in at 0:10, beans starting at 0:38 — everything lands done at 1:05. Just follow the next step.',
    },
    {
      label: 'Timers that keep up',
      prompt: 'Start a timer for the pasta',
      result:
        '“Pasta — 10:00” is running and labeled, right beside the step that needs it. Start as many as the meal calls for.',
    },
  ],
};
