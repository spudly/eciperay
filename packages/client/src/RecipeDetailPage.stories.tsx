/* eslint-disable max-lines -- single component's story catalog is one cohesive demo unit; splitting it across files would scatter the stories Chromatic and reviewers browse together (#902 T4) */
import {useState, type FC} from 'react';
import type {Meta, StoryObj} from '@storybook/react-vite';
import {tagColorNameForHex} from '@spudly/ui/themes/tagColors';

import {AppShellPage} from './AppShellPage.js';
import {eciperayFooterFixture} from './feedbackFixtures.js';
import {
  RecipeDetailPage,
  type RecipeDetailPageAttribution,
  type RecipeDetailPageIngredientsProps,
  type RecipeDetailPageInstructionsProps,
  type RecipeDetailPageProps,
} from './RecipeDetailPage.js';
import {recipeDetailFixture} from './recipeDetailFixtures.js';

// The DS stories pass the DS-internal story-image fixtures
// (storyImageRecipeHero / storyImagePortrait /
// storyImagePanorama asset imports); the host stories pass
// plain example image URLs instead, the convention the other
// migrated client stories use (ImportReviewPage, #1003).
const storyImageRecipeHero = 'https://example.com/recipe-hero.jpg';
const storyImagePortrait = 'https://example.com/recipe-portrait.jpg';
const storyImagePanorama = 'https://example.com/recipe-panorama.jpg';


/**
 * Stories for the migrated RecipeDetailPage (#1016, DS
 * #1137), adapted from the DS stories beside the page copy:
 * the owner and guest story sets carry over because the
 * page is fully controlled — its sections are story-supplied
 * data and the servings / missing / cook-log-form state is
 * held by the demos below, as the app hosts hold it. Host
 * adaptations: no DS theme global, host fixtures, plain
 * example image URLs, no DS-internal viewport parameters.
 */
const meta: Meta<typeof RecipeDetailPage> = {
  title: 'Pages/RecipeDetailPage',
  component: RecipeDetailPage,
};

export default meta;
type Story = StoryObj<typeof RecipeDetailPage>;

const noopStory = () => {
  /* noop */
};

const SCALE_MULTIPLIERS = [0.5, 1, 2, 3];

// Attribution fixtures (#945): a URL import's linked source and
// a cookbook import's text-only identification, as the host
// composes them from its provenance data.
const linkAttribution: RecipeDetailPageAttribution = {
  label: "Recipe from Example Kitchen",
  href: "https://example.com/recipes/tuscan-chicken",
};

const textAttribution: RecipeDetailPageAttribution = {
  label: "From The Weeknight Cookbook by A. Cook",
};

function scaleValueFor(baseServings: number, servings: number): string {
  const match = SCALE_MULTIPLIERS.find((multiplier) => {
    const scaled = Math.max(1, Math.round(baseServings * multiplier));
    return servings === scaled && (servings !== baseServings || multiplier === 1);
  });
  if (match !== undefined) {
    return String(match);
  }
  // No preset matches (a directly entered servings count, or the
  // custom scale field): the scale is the exact servings ratio, so
  // the page's custom scale chip shows it selected ("4×", "2.5×").
  return String(Math.round((servings / baseServings) * 100) / 100);
}

type DemoIngredient = {
  id: string;
  name: string;
  /** Quantity prefix per reachable servings count; the demo
   * recomputes the formatted line the way the app would. */
  quantityByServings?: Record<number, string>;
  isOptional?: boolean;
};

const fullIngredients: DemoIngredient[] = [
  {
    id: "chicken",
    name: "chicken breasts, sliced",
    quantityByServings: { 2: "3/4 lb", 4: "1 1/2 lb", 8: "3 lb", 12: "4 1/2 lb" },
  },
  {
    id: "garlic",
    name: "garlic cloves, minced",
    quantityByServings: { 2: "2", 4: "4", 8: "8", 12: "12" },
  },
  {
    id: "tomatoes",
    name: "sun-dried tomatoes, drained",
    quantityByServings: { 2: "1/4 cup", 4: "1/2 cup", 8: "1 cup", 12: "1 1/2 cups" },
  },
  {
    id: "heavy-cream",
    name: "heavy cream",
    quantityByServings: { 2: "1/2 cup", 4: "1 cup", 8: "2 cups", 12: "3 cups" },
  },
  {
    id: "spinach",
    name: "baby spinach",
    quantityByServings: { 2: "1 cup", 4: "2 cups", 8: "4 cups", 12: "6 cups" },
  },
  {
    id: "parmesan",
    name: "Parmesan cheese, grated",
    quantityByServings: { 2: "1/4 cup", 4: "1/2 cup", 8: "1 cup", 12: "1 1/2 cups" },
    isOptional: true,
  },
];

const minimalIngredients: DemoIngredient[] = [
  { id: "pasta", name: "spaghetti" },
  { id: "tomatoes", name: "crushed tomatoes" },
];

/** Component references (#1063 tranche 2): the demo recomputes the
 * servings-anchored component line the way the host's view-model
 * does — 2 of the dressing's 8 servings at the salad's base size,
 * scaling with the salad's servings; a deleted component shows its
 * snapshot name with the unavailable marker and no link. */
const componentIngredients: DemoIngredient[] = [
  {
    id: "greens",
    name: "mixed greens",
    quantityByServings: { 2: "3 cups", 4: "6 cups", 8: "12 cups", 12: "18 cups" },
  },
  {
    id: "dressing",
    name: "Yogurt Ranch Dressing",
    quantityByServings: { 2: "1 serving", 4: "2 servings", 8: "4 servings", 12: "6 servings" },
  },
  { id: "gone", name: "Old Pesto (recipe unavailable)" },
  {
    id: "croutons",
    name: "croutons",
    quantityByServings: { 2: "1/2 cup", 4: "1 cup", 8: "2 cups", 12: "3 cups" },
    isOptional: true,
  },
];

/** Shared missing-ingredient toggle state for the demos (#979 tranche 2). */
function useMissingToggle(initialMissing: string[]) {
  const [missing, setMissing] = useState<ReadonlySet<string>>(() => new Set(initialMissing));
  const toggleMissing = (id: string) => {
    setMissing((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };
  return { missing, toggleMissing };
}

type IngredientsSectionArgs = {
  servings: number;
  baseServings: number;
  setServings: (value: number) => void;
  demoIngredients: DemoIngredient[];
  missing: ReadonlySet<string>;
  toggleMissing: (id: string) => void;
  isFull: boolean;
};

function mapDemoIngredients(args: IngredientsSectionArgs) {
  const { demoIngredients, servings, baseServings, missing } = args;
  return demoIngredients.map((ingredient) => {
    const prefix =
      ingredient.quantityByServings?.[servings] ?? ingredient.quantityByServings?.[baseServings];
    return {
      id: ingredient.id,
      label: prefix ? `${prefix} ${ingredient.name}` : ingredient.name,
      isOptional: ingredient.isOptional ?? false,
      isMissing: missing.has(ingredient.id),
    };
  });
}

function substitutionsFor(args: IngredientsSectionArgs) {
  return args.isFull && args.missing.has("heavy-cream")
    ? [
        {
          ingredient: "Heavy cream",
          suggestions: "Half-and-half, evaporated milk, or coconut cream",
        },
      ]
    : [];
}

/** The ingredients section both demos build identically (#979 tranche 2). */
function buildIngredientsSection(args: IngredientsSectionArgs): RecipeDetailPageIngredientsProps {
  const { servings, baseServings, setServings, toggleMissing } = args;
  return {
    servings,
    onServingsChange: setServings,
    scaleValue: scaleValueFor(baseServings, servings),
    onScaleChange: (value: string) => {
      setServings(Math.max(1, Math.round(baseServings * Number(value))));
    },
    ingredients: mapDemoIngredients(args),
    onIngredientPress: toggleMissing,
    substitutions: substitutionsFor(args),
  };
}

/** The instructions section both demos build identically (#979 tranche 2). */
function buildInstructionsSection(isFull: boolean): RecipeDetailPageInstructionsProps {
  return {
    instructions: isFull
      ? recipeDetailFixture.steps.map((body, i) => ({
          id: `step-${i + 1}`,
          stepNumber: i + 1,
          body,
        }))
      : [
          {
            id: "step-1",
            stepNumber: 1,
            body: "Boil the pasta, warm the tomatoes through, combine.",
          },
        ],
  };
}

const heroImageUrlFor = (heroImage: "wide" | "portrait" | "panorama"): string => {
  if (heroImage === "portrait") {
    return storyImagePortrait;
  }
  if (heroImage === "panorama") {
    return storyImagePanorama;
  }
  return storyImageRecipeHero;
};

type RecipeDetailPageDemoProps = {
  variant?: "full" | "minimal";
  initialMissing?: string[];
  cookLogFormOpen?: boolean;
  createDraft?: boolean;
  withCoverageSections?: boolean;
  /** The owner warnings block (#948): the host-supplied
   * heading + warning lines the page renders as a warning
   * Alert above the overview. */
  withWarnings?: boolean;
  restoreConfirmationOpen?: boolean;
  versionHistoryReadOnly?: boolean;
  /** The overview's attribution line (#945): a linked source
   * (URL import) or text-only (cookbook import). */
  attribution?: "link" | "text";
  /** Which fixture image the hero renders (#721): the turkey
   * hero photo (860×472, cropped from the visual direction —
   * the fidelity round's fixture), the portrait placeholder
   * (0.5 — clamps to the hero's 0.75 floor), or the panorama
   * placeholder (4.0 — clamps to the 2.25 ceiling). */
  heroImage?: "wide" | "portrait" | "panorama";
  /** The pending hero (#1068): the host declares its image
   * still in flight at this host-supplied aspect ratio — the
   * overview carries no imageUrl, only `isImagePending` plus
   * the ratio, and the hero slot renders the skeleton at that
   * ratio. The two pending stories use different ratios to
   * prove the shape is host-driven, not a DS constant. */
  pendingImageAspectRatio?: number;
  /** The arrived hero at a host-supplied ratio (#1068): the
   * image renders in the same box the pending skeleton held
   * at this ratio, so the swap shifts nothing. */
  heroImageAspectRatio?: number;
  /** Sectioned recipe (#1081): grouped instructions with
   * continuous numbering and titled steps, plus ingredient
   * group headings. */
  sectioned?: boolean;
  /** Component reference rows in the ingredients list (#1063 tranche 2). */
  withComponentReference?: boolean;
};

const RecipeDetailPageDemo: FC<RecipeDetailPageDemoProps> = ({
  variant = "full",
  initialMissing = [],
  cookLogFormOpen = false,
  createDraft = false,
  withCoverageSections = false,
  restoreConfirmationOpen = false,
  versionHistoryReadOnly = false,
  heroImage = "wide",
  attribution,
  withWarnings = false,
  pendingImageAspectRatio,
  heroImageAspectRatio,
  sectioned = false,
  withComponentReference = false,
}) => {
  const isFull = variant === "full";
  const baseServings = isFull ? 4 : 2;
  const demoIngredients = withComponentReference
    ? componentIngredients
    : isFull
      ? fullIngredients
      : minimalIngredients;

  const [servings, setServings] = useState(baseServings);
  const { missing, toggleMissing } = useMissingToggle(initialMissing);
  const [formOpen, setFormOpen] = useState(cookLogFormOpen);

  const readyProps: RecipeDetailPageProps = {
    state: "ready",
    ...(withWarnings
      ? {
          warnings: {
            heading: "Recipe warnings",
            lines: [
              "Missing photo: this recipe has no hero image yet.",
              "Nutrition has not been estimated for the current version.",
            ],
          },
        }
      : {}),
    versionHistory: {
      versions: isFull
        ? [
            {
              id: "version-3",
              versionNumber: 3,
              changeSummary: "Sear the chicken harder",
              dateLabel: "Oct 12, 2026",
              isCurrent: true,
            },
            {
              id: "version-2",
              versionNumber: 2,
              changeSummary: "Initial import",
              dateLabel: "Sep 28, 2026",
            },
            { id: "version-1", versionNumber: 1, dateLabel: "Sep 20, 2026" },
          ]
        : [{ id: "version-1", versionNumber: 1, dateLabel: "Sep 20, 2026", isCurrent: true }],
      ...(versionHistoryReadOnly
        ? {}
        : {
            onRestoreVersionPress: () => {
              /* noop */
            },
          }),
    },
    ...(restoreConfirmationOpen
      ? {
          restoreConfirmation: {
            open: true,
            onOpenChange: () => {
              /* noop */
            },
            title: "Restore this version?",
            description:
              "v2: Initial import becomes the current version. Meal plans, shopping lists, and API reads will serve it.",
            confirmLabel: "Restore",
            confirmTone: "primary" as const,
            cancelLabel: "Cancel",
            onConfirm: () => {
              /* noop */
            },
          },
        }
      : {}),
    overview: {
      title: isFull ? recipeDetailFixture.title : "Weeknight Tomato Pasta",
      ...(pendingImageAspectRatio === undefined
        ? {}
        : { isImagePending: true, imageAspectRatio: pendingImageAspectRatio }),
      ...(heroImageAspectRatio === undefined ? {} : { imageAspectRatio: heroImageAspectRatio }),
      ...(isFull && pendingImageAspectRatio === undefined
        ? {
            imageUrl: heroImageUrlFor(heroImage),
          }
        : {}),
      ...(isFull
        ? {
            description:
              "A one-pan weeknight chicken in a garlicky cream sauce with sun-dried tomatoes and spinach.",
            prepTimeLabel: "15m",
            cookTimeLabel: "30m",
            categoryLabel: "Chicken",
            totalTimeLabel: "45 min",
            cookingTipLabels: [
              "Tip: Spoon the pan sauce over just before serving.",
              "Tip: Let it rest five minutes for juicier meat.",
            ],
          }
        : {}),
      ...(attribution === "link"
        ? { attribution: linkAttribution }
        : attribution === "text"
          ? { attribution: textAttribution }
          : {}),
      servingsLabel: String(servings),
      cookingHref: "/recipes/1/cook",
      onPrintPress: () => {
        /* noop */
      },
      onSharePress: () => {
        /* noop */
      },
      editHref: "/recipes/1/edit",
      ...(isFull && !createDraft ? { editDraftHref: "/recipes/1/edit-draft" } : {}),
      ...(createDraft
        ? {
            onCreateDraftPress: () => {
              /* noop */
            },
          }
        : {}),
      onDeletePress: () => {
        /* noop */
      },
      lifecycle: isFull ? { isEditable: true } : null,
      onTweakManuallyPress: () => {
        /* noop */
      },
      tweakAiHref: "/recipes/1/tweak-ai",
      // Tag colors are names at the prop boundary (#207): stored
      // hexes convert through `tagColorNameForHex`, as the host's
      // data layer does — the two hex stand-ins below are legacy
      // palette values mapping to orange and teal.
      tags: isFull
        ? [
            { id: "dinner", name: "Dinner", color: tagColorNameForHex("#f97316") },
            { id: "chicken", name: "Chicken", color: "indigo" },
            { id: "one-pan", name: "One pan", color: tagColorNameForHex("#14b8a6") },
          ]
        : [],
      // The hero ratings overlay (#1067): only the personal
      // row (4 stars) renders — the community average (4.6)
      // shows only when there is no personal rating; the row's
      // press opens the story's cook-log form, the host flow
      // where the rating is entered.
      ratings: isFull
        ? {
            communityRating: 4.6,
            personalRating: 4,
            onCommunityRatingPress: () => {
              /* noop */
            },
            onPersonalRatingPress: () => {
              setFormOpen(true);
            },
          }
        : null,
      ...(withCoverageSections
        ? {
            sharing: {
              options: [
                {
                  value: "private",
                  label: "Private",
                  description: "Only you can see this recipe.",
                },
                {
                  value: "unlisted",
                  label: "Unlisted",
                  description: "Anyone with the link can view it.",
                },
                { value: "public", label: "Public", description: "Anyone can find and view it." },
              ],
              value: "unlisted",
              onValueChange: () => {
                /* noop */
              },
              onSave: () => {
                /* noop */
              },
              shareLinkUrl: "https://example.com/s/abc123",
              onRotateShareLink: () => {
                /* noop */
              },
              rotateShareLinkLabel: "Rotate share link",
              onCopyShareLink: () => {
                /* noop */
              },
            },
            comments: {
              comments: [
                {
                  id: "c1",
                  authorName: "Alex",
                  body: "Doubled the garlic — perfect.",
                  canEdit: true,
                  canDelete: true,
                },
                {
                  id: "c2",
                  authorName: "Sam",
                  body: "Worked great with chicken thighs instead.",
                  isStale: true,
                },
              ],
              staleHintLabel: "Based on an older version",
            },
          }
        : {}),
    },
    ingredients: sectioned
      ? {
          ...buildIngredientsSection({
            servings,
            baseServings,
            setServings,
            demoIngredients,
            missing,
            toggleMissing,
            isFull,
          }),
          ingredients: [
            { id: "grp-main", kind: "heading" as const, label: "For the chicken" },
            { id: "chicken", label: "1 1/2 lb chicken breasts, sliced" },
            { id: "garlic", label: "4 garlic cloves, minced" },
            { id: "grp-sauce", kind: "heading" as const, label: "For the sauce" },
            { id: "heavy-cream", label: "1 cup heavy cream" },
            { id: "parmesan", label: "1/2 cup Parmesan cheese, grated", isOptional: true },
          ],
        }
      : buildIngredientsSection({
          servings,
          baseServings,
          setServings,
          demoIngredients,
          missing,
          toggleMissing,
          isFull,
        }),
    instructions: sectioned
      ? {
          instructions: [
            { id: "sec-1", stepNumber: 1, kind: "heading" as const, body: "For the chicken" },
            {
              id: "step-1",
              stepNumber: 2,
              title: "Sear the chicken",
              body: "Season the chicken and sear in a large skillet until golden, about 5 minutes per side. Set aside.",
            },
            {
              id: "step-2",
              stepNumber: 3,
              body: "In the same skillet, cook the garlic and sun-dried tomatoes until fragrant, about 1 minute.",
            },
            { id: "sec-2", stepNumber: 4, kind: "heading" as const, body: "For the sauce" },
            {
              id: "step-3",
              stepNumber: 5,
              title: "Build the sauce",
              body: "Pour in the cream, simmer gently, and stir in the Parmesan until the sauce thickens.",
            },
            {
              id: "step-4",
              stepNumber: 6,
              body: "Wilt the spinach into the sauce, return the chicken, and simmer 5 minutes until cooked through.",
            },
          ],
        }
      : buildInstructionsSection(isFull),
    history: {
      cookLogs: isFull
        ? [
            {
              id: "log-1",
              dateLabel: "Oct 12, 2026",
              starRating: 5,
              notes: "Doubled the garlic — perfect.",
            },
            { id: "log-2", dateLabel: "Sep 28, 2026", starRating: 4, notes: null },
          ]
        : [],
      onLogCookPress: () => {
        setFormOpen(true);
      },
      onDeleteCookLogPress: () => {
        /* noop */
      },
      ...(formOpen
        ? {
            // The cook-log form renders from data (#687): the
            // page composes the DS RatingForm itself; submit and
            // skip close the story's form like the app's intents.
            cookLogForm: {
              onSubmit: () => {
                setFormOpen(false);
              },
              onSkip: () => {
                setFormOpen(false);
              },
              isPending: false,
            },
          }
        : {}),
    },
    nutrition: isFull
      ? {
          state: "ready",
          facts: {
            servingSizeLabel: "1 serving (310g)",
            servingsPerContainerLabel: "about 4 servings per container",
            caloriesLabel: "520",
            nutrients: [
              { kind: "totalFat", amountLabel: "31g", dailyValueLabel: "40%" },
              { kind: "saturatedFat", amountLabel: "9g", dailyValueLabel: "45%" },
              { kind: "transFat", amountLabel: "0g" },
              { kind: "cholesterol", amountLabel: "95mg", dailyValueLabel: "32%" },
              { kind: "sodium", amountLabel: "640mg", dailyValueLabel: "28%" },
              { kind: "totalCarbohydrate", amountLabel: "18g", dailyValueLabel: "7%" },
              { kind: "dietaryFiber", amountLabel: "3g", dailyValueLabel: "11%" },
              { kind: "totalSugars", amountLabel: "4g" },
              { kind: "addedSugars", amountLabel: "0g", dailyValueLabel: "0%" },
              { kind: "netCarbs", amountLabel: "15g" },
              { kind: "protein", amountLabel: "42g", dailyValueLabel: "84%" },
              { kind: "vitaminD", amountLabel: "1mcg", dailyValueLabel: "6%" },
              { kind: "calcium", amountLabel: "120mg", dailyValueLabel: "10%" },
              { kind: "iron", amountLabel: "2.7mg", dailyValueLabel: "15%" },
              { kind: "potassium", amountLabel: "620mg", dailyValueLabel: "15%" },
            ],
          },
          disclaimer:
            "I estimated these values from the ingredient list; they are approximate and not a substitute for professional nutrition advice.",
          onRefreshPress: () => {
            /* noop */
          },
        }
      : {
          state: "unavailable",
          onEstimatePress: () => {
            /* noop */
          },
        },
  };

  return (
    <>
      <RecipeDetailPage footer={eciperayFooterFixture} {...readyProps} />
    </>
  );
};

export const Default: Story = { render: () => <RecipeDetailPageDemo withCoverageSections /> };

export const Minimal: Story = { render: () => <RecipeDetailPageDemo variant="minimal" /> };

export const PortraitHero: Story = {
  // #721: a portrait image (0.5 natural ratio) — the hero frame
  // preserves the image's aspect, clamped at the 0.75 floor, so
  // the frame renders taller than the wide fixture's frame
  // without stretching to the image's full portrait height.
  render: () => <RecipeDetailPageDemo heroImage="portrait" />,
};

export const PanoramaHero: Story = {
  // #721: an extreme-wide image (4.0 natural ratio) — the hero
  // frame clamps at the 2.25 ceiling instead of rendering a
  // letterbox-thin strip.
  render: () => <RecipeDetailPageDemo heroImage="panorama" />,
};

export const PendingImageWide: Story = {
  // #1068: the hero image is still being generated and the
  // host supplies a wide 16:9 aspect for it — the hero slot
  // renders the loading skeleton in a 16:9 box, reserving the
  // exact space the image will occupy.
  render: () => <RecipeDetailPageDemo pendingImageAspectRatio={16 / 9} />,
};

export const PendingImageSquare: Story = {
  // #1068: the same pending state at a host-supplied square
  // (1:1) aspect — a different box from PendingImageWide,
  // proving the ratio comes from the host, not a DS constant.
  render: () => <RecipeDetailPageDemo pendingImageAspectRatio={1} />,
};

export const PendingImageArrived: Story = {
  // #1068: the image has arrived at the host-supplied 16:9
  // aspect — it renders through the hero frame at the same
  // ratio the PendingImageWide skeleton held, so the swap
  // changes no layout.
  render: () => <RecipeDetailPageDemo heroImageAspectRatio={16 / 9} />,
};

export const CreateDraft: Story = {
  // A Perfected recipe with no existing draft (#357): the
  // overview's "Edit draft" button is the create-a-draft callback
  // form (the host creates a draft, then opens it) — the same
  // button the href form renders in Default, with no editDraftHref
  // passed.
  render: () => <RecipeDetailPageDemo createDraft />,
};

export const Loading: Story = {
  render: () => (
    <>
      <RecipeDetailPage footer={eciperayFooterFixture} state="loading" />
    </>
  ),
};

// Section stories (#71): the page is a single scroll now, so there
// is no tab to preselect — each story below renders the full page
// with that section's state exercised (missing ingredient +
// substitutions, cook logs, ready nutrition). The screenshots pin
// the page as composed; the contract test pins the section order.
export const Ingredients: Story = {
  render: () => <RecipeDetailPageDemo initialMissing={["heavy-cream"]} />,
};

export const Instructions: Story = { render: () => <RecipeDetailPageDemo /> };

/** Sectioned recipe (#1081): instruction section headings
 * above each run of steps, continuous step numbers that skip
 * headings (1–2, then 3–4), step titles above step bodies,
 * and ingredient group headings in the ingredients list. */
export const SectionedInstructions: Story = {
  render: () => <RecipeDetailPageDemo sectioned />,
};

/** Component references (#1063 tranche 2): a live component row
 * with its servings-anchored line and a deleted component's
 * unavailable line, in the ingredients list. */
export const WithComponentReference: Story = {
  render: () => <RecipeDetailPageDemo withComponentReference />,
};

export const CookHistory: Story = { render: () => <RecipeDetailPageDemo /> };

export const CookLogFormOpen: Story = {
  // The form slot replaces the "Log a cook" button when it renders
  // content — the snapshot pins that swap.
  render: () => <RecipeDetailPageDemo cookLogFormOpen />,
};

export const Nutrition: Story = { render: () => <RecipeDetailPageDemo /> };

export const VersionsHistory: Story = {
  // #936: the history section's version rows — multiple
  // versions, the current version marked, Restore on the
  // non-current rows.
  render: () => <RecipeDetailPageDemo />,
};

export const RestoreConfirmationOpen: Story = {
  // #936: the host passes `restoreConfirmation` open over the
  // page — the deliberate-confirm safeguard before a version
  // restore fires (modeled on the former activation
  // confirmation, #532).
  render: () => <RecipeDetailPageDemo restoreConfirmationOpen />,
};

export const VersionsHistoryReadOnly: Story = {
  // #936: no restore callback — the version rows render
  // without Restore actions.
  render: () => <RecipeDetailPageDemo versionHistoryReadOnly />,
};

export const WithWarnings: Story = {
  // #948: owner warnings supplied as data — the page renders
  // them as a warning Alert (heading + one line per warning)
  // directly above the overview. Every other owner story omits
  // the prop, pinning the absent form (no alert renders).
  render: () => <RecipeDetailPageDemo withWarnings />,
};

export const AttributionWithLink: Story = {
  // #945: a URL-imported recipe — the attribution line under
  // the description links back to the original source.
  render: () => <RecipeDetailPageDemo attribution="link" />,
};

export const AttributionTextOnly: Story = {
  // #945: a cookbook-imported recipe — the attribution line is
  // plain text; no source URL exists to link to.
  render: () => <RecipeDetailPageDemo attribution="text" />,
};

export const SharingAndComments: Story = {
  // The #438 Part 3 data-prop sections: the overview renders
  // RecipeSharingView and RecipeCommentsView from the `sharing`
  // and `comments` data props (the migrated form of the two
  // render slots Default exercises with stand-ins).
  render: () => <RecipeDetailPageDemo withCoverageSections />,
};


// ---------------------------------------------------------------------------
// Guest mode (#757): the retired PublicRecipePage's stories,
// ported onto the merged page. (In the DS these stories pin a
// desktop viewport via DS-internal dsViewport parameters,
// dropped in this host copy per the header note.)
// ---------------------------------------------------------------------------

type RecipeDetailGuestDemoProps = {
  variant?: "full" | "minimal";
  signedIn?: boolean;
  initialMissing?: string[];
  showCommentsData?: boolean;
  /** The overview's attribution line (#945): a linked source
   * (URL import). */
  attribution?: "link";
};

const RecipeDetailGuestDemo: FC<RecipeDetailGuestDemoProps> = ({
  variant = "full",
  signedIn = false,
  initialMissing = [],
  showCommentsData = false,
  attribution,
}) => {
  const isFull = variant === "full";
  const baseServings = isFull ? 4 : 2;
  const demoIngredients = isFull ? fullIngredients : minimalIngredients;

  const [servings, setServings] = useState(baseServings);
  const { missing, toggleMissing } = useMissingToggle(initialMissing);

  const readyProps: RecipeDetailPageProps = {
    state: "ready",
    viewer: signedIn ? "signedIn" : "signedOut",
    overview: {
      title: isFull ? recipeDetailFixture.title : "Weeknight Tomato Pasta",
      ...(isFull
        ? {
            // The guest story carries the same hero photo as the
            // owner story (#974: the public page's first screen is
            // the photo — a guest fixture without one cannot show
            // the direction's composition).
            imageUrl: storyImageRecipeHero,
            description:
              "A one-pan weeknight chicken in a garlicky cream sauce with sun-dried tomatoes and spinach.",
            prepTimeLabel: "15m",
            cookTimeLabel: "30m",
          }
        : {}),
      ...(attribution === "link" ? { attribution: linkAttribution } : {}),
      servingsLabel: String(servings),
      ...(isFull
        ? {
            cookingTipLabels: [
              "Tip: Let the chicken rest 5 minutes before slicing.",
              "Tip: Warm the cream before adding it so the sauce stays silky.",
            ],
          }
        : {}),
      // Tag colors are names at the prop boundary (#207): stored
      // hexes convert through `tagColorNameForHex`, as the host's
      // data layer does — the two hex stand-ins below are legacy
      // palette values mapping to orange and teal.
      tags: isFull
        ? [
            { id: "dinner", name: "Dinner", color: tagColorNameForHex("#f97316") },
            { id: "chicken", name: "Chicken", color: "indigo" },
            { id: "one-pan", name: "One pan", color: tagColorNameForHex("#14b8a6") },
          ]
        : [],
    },
    ingredients: buildIngredientsSection({
      servings,
      baseServings,
      setServings,
      demoIngredients,
      missing,
      toggleMissing,
      isFull,
    }),
    instructions: buildInstructionsSection(isFull),
    ...(isFull
      ? {
          // The hero ratings overlay (#1067): signed out, the
          // personal rating is null, so the community row (4.6)
          // renders; signed in, it shows the viewer's 4 stars.
          ratings: {
            communityRating: 4.6,
            personalRating: signedIn ? 4 : null,
            onCommunityRatingPress: () => {
              /* noop */
            },
            onPersonalRatingPress: () => {
              /* noop */
            },
          },
        }
      : {}),
    ...(showCommentsData
      ? {
          // The comments section as data (#130 T7): the page renders
          // RecipeCommentsView from the view-model when the recipe
          // has comments; there is no composer (#1067).
          comments: {
            comments: [
              {
                id: "comment-1",
                authorName: "Jamie",
                body: "Made this last night — the sauce is excellent.",
              },
              {
                id: "comment-2",
                authorName: "Priya",
                body: "Doubled the garlic and would do it again.",
              },
            ],
          },
        }
      : {}),
  };

  return (
    <>
      <RecipeDetailPage footer={eciperayFooterFixture} {...readyProps} />
    </>
  );
};

export const SignedOut: Story = {
  render: () => <RecipeDetailGuestDemo showCommentsData />,
};

export const SignedInNonOwner: Story = {
  render: () => <RecipeDetailGuestDemo signedIn showCommentsData />,
};

export const SignedOutAttribution: Story = {
  // #945: the guest overview's attribution line — a URL-imported
  // recipe's source, linked back to the original.
  render: () => <RecipeDetailGuestDemo attribution="link" />,
};

export const CommentsAsData: Story = {
  // The comments section supplied as data (#130 T7): the page
  // renders RecipeCommentsView from the data, signed
  // out — the comment list with no composer.
  render: () => <RecipeDetailGuestDemo showCommentsData />,
};

export const SignedOutMinimal: Story = {
  render: () => <RecipeDetailGuestDemo variant="minimal" />,
};

// Section story: the full guest page with the ingredients
// section's state exercised (missing ingredient +
// substitutions). The screenshots pin the page as composed; the
// contract test pins the section order.
export const SignedOutIngredients: Story = {
  render: () => <RecipeDetailGuestDemo initialMissing={["heavy-cream"]} />,
};

export const NotFound: Story = {
  render: () => (
    <>
      <RecipeDetailPage footer={eciperayFooterFixture} state="notFound" />
    </>
  ),
};

export const Unavailable: Story = {
  render: () => (
    <>
      <RecipeDetailPage footer={eciperayFooterFixture} state="unavailable" />
    </>
  ),
};

// ---------------------------------------------------------------------------
// Slim-bar adoption (#974): the guest detail page composed inside
// AppShellPage's contextual-header mode — the composition a host
// renders on the detail route: slim bar (back + "Recipe" + share
// + favorite) directly over the hero-led page, no brand/nav/search
// chrome. The favorite state is host data, held locally here the
// way a host wires its own state through the header.
// ---------------------------------------------------------------------------

const RecipeDetailSlimBarDemo: FC = () => {
  const [isFavorite, setIsFavorite] = useState(false);
  const toggleFavorite = () => {
    setIsFavorite((value) => !value);
  };
  return (
    <AppShellPage
      contextualHeader={{
        title: "Recipe",
        back: { href: "/recipes" },
        share: { onPress: noopStory },
        favorite: { isFavorite, onPress: toggleFavorite },
      }}
      footer={eciperayFooterFixture}
    >
      <RecipeDetailGuestDemo showCommentsData />
    </AppShellPage>
  );
};

export const GuestInSlimBarShell: Story = {
  render: () => <RecipeDetailSlimBarDemo />,
};
