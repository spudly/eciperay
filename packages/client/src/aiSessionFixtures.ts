import type {BigFooterData} from '@spudly/ui';

import type {
  AiSessionPageConfig,
  AiSessionPageSession,
} from './AiSessionPage.js';

/**
 * Story fixtures for the migrated AiSessionPage (#994), copied
 * from spudly/design-system `main` (src/pages/shared/fixtures/):
 * the generate flow's config strings are app content, the session
 * fixtures are view-models in the shape the host supplies (the
 * phase resolved to its label, the stage booleans derived), and
 * the footer fixture carries the Legal column convention
 * (Privacy, Terms, and "Do Not Sell or Share My Personal
 * Information", #408) as caller data. Hrefs are root-relative
 * story destinations.
 */
export const aiSessionGenerateConfigFixture: AiSessionPageConfig = {
  title: 'Generate',
  intro:
    "Tell me what you'd like to cook. I'll sketch a plan first — you approve it before I write the full recipe.",
  promptPlaceholder: 'e.g. A cozy vegetarian dinner for four…',
  startLabel: 'Start planning',
  startPendingLabel: 'Starting…',
  previewTitle: 'Proposed recipe',
  finalizeLabel: 'Save recipe',
  finalizePendingLabel: 'Saving…',
};

export const aiSessionPlanningFixture: AiSessionPageSession = {
  phaseLabel: 'Planning',
  messages: [
    {
      role: 'user',
      content:
        'A cozy vegetarian dinner for four, something with mushrooms.',
    },
    {
      role: 'assistant',
      content:
        'How about a creamy mushroom stroganoff over egg noodles? Serves four, about 35 minutes, with a simple green salad on the side.',
    },
  ],
  canRefine: true,
  canCancel: true,
};

export const aiSessionPreviewFixture: AiSessionPageSession = {
  phaseLabel: 'Preview ready',
  messages: [
    {
      role: 'user',
      content:
        'A cozy vegetarian dinner for four, something with mushrooms.',
    },
    {
      role: 'assistant',
      content:
        "Creamy mushroom stroganoff it is — here's the full recipe for your review.",
    },
  ],
  canRefine: false,
  canCancel: true,
};

export const eciperayFooterFixture: BigFooterData = {
  brand: {label: 'Eciperay', href: '/', mark: 'eciperay'},
  columns: [
    {
      title: 'Product',
      links: [
        {label: 'Recipes', href: '/recipes'},
        {label: 'Meal plans', href: '/meal-plans'},
        {label: 'Discover', href: '/discover'},
      ],
    },
    {
      title: 'Company',
      links: [
        {label: 'About', href: '/about'},
        {label: 'Feedback', href: '/feedback'},
      ],
    },
    {
      title: 'Legal',
      links: [
        {label: 'Privacy Policy', href: '/privacy'},
        {label: 'Terms of Service', href: '/terms'},
        {
          label: 'Do Not Sell or Share My Personal Information',
          href: '/do-not-sell-or-share',
        },
      ],
    },
  ],
  storeLinks: [
    {label: 'Download on the App Store', href: '/app-store', store: 'app-store'},
    {label: 'Get it on Google Play', href: '/google-play', store: 'google-play'},
  ],
  socialLinks: [
    {label: 'Eciperay on Facebook', href: '/social/facebook', icon: 'facebook'},
    {label: 'Eciperay on Instagram', href: '/social/instagram', icon: 'instagram'},
    {label: 'Eciperay on Twitter', href: '/social/twitter', icon: 'twitter'},
  ],
};
