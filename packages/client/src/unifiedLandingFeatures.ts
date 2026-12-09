import {UNIFIED_LANDING_COOK_MODE_FEATURE} from './unifiedLandingCookModeFeature.js';
import type {UnifiedLandingFeature} from './unifiedLandingCopy.js';

// The five feature showcases for the unified landing page (#832),
// in render order — Tweak, recipe import, meal planning, cook mode
// (the meal timeline, #964), and the MCP server. Split out of
// unifiedLandingCopy so each module stays under the max-lines
// limit; unifiedLandingCopy re-exports the array, so the public
// contract is unchanged.

const unsplashImage = (photoId: string): string =>
  `https://images.unsplash.com/${photoId}?auto=format&fit=crop&w=1200&q=80`;

export const UNIFIED_LANDING_FEATURES: UnifiedLandingFeature[] = [
  {
    title: 'Tweak',
    description:
      "Love a recipe but need it to fit your life? Tell me what to change — in plain words — and I'll rewrite the recipe for you: ingredients, amounts, and steps, all adjusted together, saved as your own version alongside the original.",
    detail:
      'Most recipe apps make you do the math in the margins. I keep the original untouched and hand you a clean, complete copy that already reflects your change, so the version you cook from is the version you meant.',
    imageUrl: unsplashImage('photo-1466637574441-749b8f19452f'),
    imageAlt: 'Ingredients and a recipe laid out on a kitchen counter',
    href: '/recipes',
    ctaLabel: 'Find a recipe to tweak',
    examplesTitle: 'Ask in your own words',
    examples: [
      {
        label: 'Make it low-carb',
        prompt: 'Create a low-carb version of this recipe',
        result:
          'Done — I swapped the pasta for zucchini noodles, cut the sugar, and rebalanced the sauce. Your new version is saved as “Tuscan Chicken (low-carb)” — the original is unchanged.',
      },
      {
        label: 'Give it some heat',
        prompt:
          'This recipe is a bit bland. Increase the seasonings and give it a little heat',
        result:
          'Done — I doubled the garlic and smoked paprika, added red-pepper flakes and a pinch of cayenne, and noted where to taste and adjust. Saved as your own version.',
      },
    ],
    comparison: {
      toggleLabel: 'Show the tweaked version',
      beforeLabel: 'The original',
      beforeText:
        'Tuscan Chicken — serves 4 · 12 oz penne · 1 cup heavy cream · ½ tsp red-pepper flakes',
      afterLabel: 'After your tweak',
      afterText:
        'Tuscan Chicken (low-carb, with heat) — serves 4 · zucchini noodles · ¾ cup cream · 1½ tsp red-pepper flakes and a pinch of cayenne',
    },
  },
  {
    title: 'Import from anywhere',
    description:
      "Your recipes live everywhere — a blog post here, a photo of a handwritten card there, a wall of text in your notes. Send me any of them and I'll turn it into a proper recipe: titled, portioned, and broken into ingredients and steps you can cook from, search, and plan with.",
    detail:
      'No retyping, no reformatting, no scrolling past ads and life stories to reach the ingredients. A link, a photo, or pasted text is enough — I pull out the recipe, leave the rest behind, and show you the result to confirm before it joins your collection.',
    imageUrl: unsplashImage('photo-1547592180-85f173990554'),
    imageAlt: 'A pot of soup cooking on the stove',
    href: '/add',
    ctaLabel: 'Import a recipe',
    examplesTitle: 'Three ways to bring a recipe in',
    examples: [
      {
        label: 'From a link',
        prompt: 'Import the lasagna recipe from this blog post',
        result:
          "Imported “Best Lasagna” — 14 ingredients, 9 steps, serves 8. Take a look and save it when you're ready.",
      },
      {
        label: 'From a photo',
        prompt: "Import the photo of Mom's recipe card",
        result:
          'I read the handwriting and built the recipe: “Mom’s Apple Pie” — crust, filling, and bake times, ready for your edits.',
      },
      {
        label: 'From pasted text',
        prompt: 'Paste the recipe your sister texted you',
        result:
          'Turned your pasted text into a structured recipe with amounts, units, and steps in order.',
      },
    ],
  },
  {
    title: 'Meal planning',
    description:
      "Decide dinner once, not every night at 6 p.m. Line up the week's meals from your own recipes, and I'll build the shopping list from the plan — every ingredient across every recipe, combined and organized, so one trip covers the week.",
    detail:
      "Plans flex the way real weeks do: move a busy-night meal to the weekend, swap in leftovers, scale a recipe up for guests. Your list updates with the plan, and tonight's dinner is always one glance away on your home page.",
    imageUrl: unsplashImage('photo-1493770348161-369560ae357d'),
    imageAlt: 'A table of dishes shared family-style',
    href: '/meal-plans',
    ctaLabel: 'Plan your meals',
    examplesTitle: 'A week that plans itself',
    examples: [
      {
        label: 'Build the week',
        prompt: 'Plan dinners for Monday to Friday from my saved recipes',
        result:
          'Your week is set: Tuscan Chicken Monday, tacos Tuesday, soup Wednesday, pasta Thursday, and pizza night Friday — with a combined shopping list ready to go.',
      },
      {
        label: 'One trip, whole list',
        prompt: 'Make my shopping list for this plan',
        result:
          'I combined 5 recipes into one list of 32 items, merged the duplicates (olive oil three times, garlic twice), and grouped everything by store section.',
      },
    ],
  },
  UNIFIED_LANDING_COOK_MODE_FEATURE,
  {
    title: 'Connect your assistant',
    description:
      "Your recipes shouldn't be locked inside one app. Connect Eciperay to the assistant you already talk to, and your whole collection becomes something you can ask for out loud: imports, searches, and meal plans that draw on your real recipes and your real calendar.",
    detail:
      'It speaks the Model Context Protocol (MCP), the open standard assistants use to work with your tools — so the assistant you already use can read and organize your Eciperay recipes with your permission, and every change lands back here, in one place. Personal access tokens from your profile are what let it in.',
    imageUrl: unsplashImage('photo-1414235077428-338989a2e8c0'),
    imageAlt: 'A finished dish, plated and ready to serve',
    href: '/profile',
    ctaLabel: 'Connect your assistant',
    examplesTitle: 'Ask your assistant',
    examples: [
      {
        label: 'Bring everything together',
        prompt:
          'Pull all my recipes from Google Drive and import them into Eciperay so I can track them all from a single location',
        result:
          'Imported 43 recipes from your Drive into Eciperay — duplicates flagged, everything searchable in one place.',
      },
      {
        label: 'Plan around my week',
        prompt:
          'Help me create a meal plan using recipes from Eciperay that fit into my schedule from Google Calendar',
        result:
          "Built a plan around your week: quick recipes on your late nights, the big batch stew on Saturday, and nothing planned for Friday's dinner out.",
      },
    ],
  },
];
