/* eslint-disable max-lines -- single component's story catalog is one cohesive demo unit; splitting it across files would scatter the stories Chromatic and reviewers browse together (#902 T4) */
import {useRef, useState, type FC, type ReactNode} from 'react';
import type {Meta, StoryObj} from '@storybook/react-vite';
import {Button} from '@spudly/ui/widgets/actions/Button';
import {Col} from '@spudly/ui/widgets/layout/Col';

import {eciperayFooterFixture} from './feedbackFixtures.js';
import {
  RecipeFormPage,
  type RecipeFormPageProps,
} from './RecipeFormPage.js';
import {recipeFormFixture, recipeTipStoryRows} from './recipeFormFixtures.js';
import {
  useCropStoryProps,
  useLinkingWalkthroughProps,
} from './recipeFormStoryHosts.js';

const noop = () => {
  /* noop */
};

// The DS stories pass the DS-internal story-image fixture
// (storyImageWide, an asset import); the host stories pass a
// plain example image URL instead, the convention the other
// migrated client stories use (ImportReviewPage, #1003).
const storyImageWide = 'https://example.com/recipe-wide.jpg';

// The list rows' view-model types live with their DS views
// at internal DS paths (not package root exports in the
// pinned @spudly/ui), so the harness takes its row shapes
// from the page's data props.
type IngredientRow = NonNullable<
  RecipeFormPageProps['ingredients']
>['rows'][number];
type InstructionRow = NonNullable<
  RecipeFormPageProps['instructions']
>['rows'][number];
type TipRow = NonNullable<RecipeFormPageProps['tips']>['rows'][number];

/**
 * Stories for the migrated RecipeFormPage (#1017, DS #1137), adapted from
 * spudly/design-system `main` (src/pages/eciperay/RecipeFormPage.stories.tsx)
 * beside the page copy; they run in the web host's Storybook (#991), which
 * globs @eciperay/client stories since the pages moved there (#1033).
 * The DS stories carry over — Default, Empty, ContentLocked, VersionDiff,
 * LoadingTags, Sectioned, PendingImage, ImageCrop, IngredientLinks, and
 * IngredientLinking — driven by fixture props in a stateful harness (the page
 * is controlled; the harness plays the app host's part).
 */
/**
 * The image section renders the real image view through the page's `image` data
 * prop, and the two list sections render their list views through the
 * `ingredients` / `instructions` data props, with plain Drag stand-ins bound as
 * the drag handles — in the apps the handles are the hosts' drag-container
 * activators, per Stephen's 2026-11-09 boundary on DS #130.
 */
/**
 * Adaptations: the DS theme global is dropped (host stories carry no theme
 * global); the footer fixture is the host's existing copy in feedbackFixtures
 * (#1000) and the form fixture is the host's recipeFormFixtures copy; the image
 * is a plain example URL (see the note at the constant above); the crop and
 * linking walk-through hosts are the host's recipeFormStoryHosts copies; and
 * the DS LoadingOverlay story composes the DS-internal SkeletonOverlayFrame and
 * is not carried over, per the HomePage #1001 / TagsPage #1021 precedent — the
 * LoadingTags story covers the tag-skeleton state.
 */
const meta: Meta<typeof RecipeFormPage> = {
  title: 'Pages/RecipeFormPage',
  component: RecipeFormPage,
};

export default meta;
type Story = StoryObj<typeof RecipeFormPage>;

const ingredientRows: IngredientRow[] = [
  {key: 'chicken', quantity: '1 1/2', unit: 'lb', name: 'Chicken breasts'},
  {key: 'garlic', quantity: '4', unit: '', name: 'Garlic cloves'},
  {key: 'cream', quantity: '1', unit: 'cup', name: 'Heavy cream'},
];

const instructionRows: InstructionRow[] = [
  {key: 'sear', body: 'Season the chicken and sear in a large skillet until golden.'},
  {key: 'simmer', body: 'Pour in the cream and simmer gently until the sauce thickens.'},
];

const sectionedIngredientRows: IngredientRow[] = [
  {key: 'chicken', quantity: '1 1/2', unit: 'lb', name: 'Chicken breasts'},
  {key: 'sauce-h', kind: 'heading', quantity: '', unit: '', name: 'For the sauce'},
  {key: 'cream', quantity: '1', unit: 'cup', name: 'Heavy cream'},
  {key: 'garlic', quantity: '4', unit: '', name: 'Garlic cloves'},
];

const sectionedInstructionRows: InstructionRow[] = [
  {key: 'prep-h', kind: 'heading', body: 'Prep'},
  {
    key: 'sear',
    title: 'Sear the chicken',
    body: 'Season the chicken and sear in a large skillet until golden.',
  },
  {key: 'sauce-h', kind: 'heading', body: 'For the sauce'},
  {key: 'simmer', body: 'Pour in the cream and simmer gently until the sauce thickens.'},
];

/** The drag-handle stand-in the harness binds into each row:
 * in the apps this node is the drag container's activator. */
function dragHandle(label: string, grip: ReactNode) {
  return (
    <Button
      variant="secondary"
      size="sm"
      accessibilityLabel={label}
      onPress={() => {
        /* noop */
      }}
    >
      {grip}
    </Button>
  );
}

type FormOverrides = Partial<
  Pick<
    RecipeFormPageProps,
    | 'contentLocked'
    | 'changedFields'
    | 'revertLabels'
    | 'tagsRevertLabel'
    | 'ingredientsChangedLabel'
    | 'instructionsChangedLabel'
    | 'isSubmitting'
    | 'submitError'
    | 'loadingTags'
    | 'pendingImage'
    | 'imageCrop'
    | 'ingredientLinks'
    | 'ingredientLinking'
  >
>;

type FormHarnessProps = {
  submitLabel: string;
  empty?: boolean;
  sectioned?: boolean;
} & FormOverrides;

const FormHarness: FC<FormHarnessProps> = ({
  submitLabel,
  empty = false,
  sectioned = false,
  ...overrides
}) => {
  const fixture = recipeFormFixture;
  const [title, setTitle] = useState(empty ? '' : fixture.title);
  const [description, setDescription] = useState(empty ? '' : fixture.description);
  const [servings, setServings] = useState(empty ? '4' : fixture.servings);
  const [prepTimeMin, setPrepTimeMin] = useState(empty ? '' : fixture.prepTimeMin);
  const [cookTimeMin, setCookTimeMin] = useState(empty ? '' : fixture.cookTimeMin);
  const [sourceUrl, setSourceUrl] = useState(empty ? '' : fixture.sourceUrl);
  const [tagIds, setTagIds] = useState<string[]>(empty ? [] : fixture.tagIds);
  const [imageUri, setImageUri] = useState<string | null>(empty ? null : storyImageWide);
  const [ingredients, setIngredients] = useState<IngredientRow[]>(
    empty ? [] : sectioned ? sectionedIngredientRows : ingredientRows,
  );
  // Monotonic key counters for added rows: deriving a key from the
  // current row count would reuse a removed row's key on a later add.
  const addedIngredientCount = useRef(0);
  const addedInstructionCount = useRef(0);
  const addedTipCount = useRef(0);
  const [tips, setTips] = useState<TipRow[]>(empty ? [] : recipeTipStoryRows);
  const [instructions, setInstructions] = useState<InstructionRow[]>(
    empty ? [] : sectioned ? sectionedInstructionRows : instructionRows,
  );
  return (
    <RecipeFormPage
      footer={eciperayFooterFixture}
      title={title}
      onTitleChange={setTitle}
      description={description}
      onDescriptionChange={setDescription}
      servings={servings}
      onServingsChange={setServings}
      prepTimeMin={prepTimeMin}
      onPrepTimeMinChange={setPrepTimeMin}
      cookTimeMin={cookTimeMin}
      onCookTimeMinChange={setCookTimeMin}
      sourceUrl={sourceUrl}
      onSourceUrlChange={setSourceUrl}
      tagOptions={fixture.tagOptions}
      tagIds={tagIds}
      onTagIdsChange={setTagIds}
      onGenerateDescription={noop}
      onRevertField={noop}
      onRevertTags={noop}
      onRevertIngredients={noop}
      onRevertInstructions={noop}
      image={{
        imagePreviewUri: imageUri,
        onPickImageRequest: noop,
        onTakePhotoRequest: noop,
        onGenerateImageRequest: noop,
        onRemoveImage: () => {
          setImageUri(null);
        },
      }}
      ingredients={{
        rows: ingredients,
        onFieldChange: (key, field, value) => {
          setIngredients((prev) => prev.map((r) => (r.key === key ? {...r, [field]: value} : r)));
        },
        onRemove: (key) => {
          setIngredients((prev) => prev.filter((r) => r.key !== key));
        },
        onAdd: () => {
          setIngredients((prev) => [
            ...prev,
            {
              key: `added-${(addedIngredientCount.current += 1)}`,
              quantity: '',
              unit: '',
              name: '',
            },
          ]);
        },
        onAddHeading: () => {
          setIngredients((prev) => [
            ...prev,
            {
              key: `added-heading-${(addedIngredientCount.current += 1)}`,
              kind: 'heading' as const,
              quantity: '',
              unit: '',
              name: '',
            },
          ]);
        },
        renderDragHandle: (_row, index, grip) =>
          dragHandle(`Reorder ingredient ${index + 1}`, grip),
      }}
      instructions={{
        rows: instructions,
        onBodyChange: (key, value) => {
          setInstructions((prev) => prev.map((r) => (r.key === key ? {...r, body: value} : r)));
        },
        onTitleChange: (key, value) => {
          setInstructions((prev) => prev.map((r) => (r.key === key ? {...r, title: value} : r)));
        },
        onRemove: (key) => {
          setInstructions((prev) => prev.filter((r) => r.key !== key));
        },
        onAdd: () => {
          setInstructions((prev) => [
            ...prev,
            {key: `added-${(addedInstructionCount.current += 1)}`, body: ''},
          ]);
        },
        onAddHeading: () => {
          setInstructions((prev) => [
            ...prev,
            {
              key: `added-heading-${(addedInstructionCount.current += 1)}`,
              kind: 'heading' as const,
              body: '',
            },
          ]);
        },
        renderDragHandle: (_row, index, grip) => dragHandle(`Reorder step ${index + 1}`, grip),
      }}
      tips={{
        rows: tips,
        renderDragHandle: (_row, index, grip) => dragHandle(`Reorder tip ${index + 1}`, grip),
        onTextChange: (key, value) => {
          setTips((prev) => prev.map((r) => (r.key === key ? {...r, text: value} : r)));
        },
        onRemove: (key) => {
          setTips((prev) => prev.filter((r) => r.key !== key));
        },
        onAdd: () => {
          setTips((prev) => [
            ...prev,
            {key: `added-tip-${(addedTipCount.current += 1)}`, text: ''},
          ]);
        },
      }}
      submitLabel={submitLabel}
      onSubmit={noop}
      {...overrides}
    />
  );
};

export const Default: Story = {
  render: () => (
    <>
      <FormHarness submitLabel="Create Recipe" />
    </>
  ),
};

export const Empty: Story = {
  render: () => (
    <>
      <FormHarness submitLabel="Create Recipe" empty />
    </>
  ),
};

/** The active version's lock: list slots are replaced by the lock
 * notice; scalars and tags stay editable. */
export const ContentLocked: Story = {
  render: () => (
    <>
      <FormHarness submitLabel="Save Changes" contentLocked />
    </>
  ),
};

/** The version-diff presentation: changed scalars get the warning
 * wash and a revert affordance; changed lists get their banners. */
export const VersionDiff: Story = {
  render: () => (
    <>
      <FormHarness
        submitLabel="Save Draft"
        changedFields={['title', 'servings', 'image']}
        revertLabels={{
          title: 'Creamy Tuscan Garlic Chicken (original)',
          servings: '6',
          image: "the parent version's image",
        }}
        tagsRevertLabel="Dinner, Chicken"
        ingredientsChangedLabel="Ingredients changed from parent version (6 ingredients)"
        instructionsChangedLabel="Instructions changed from parent version (4 steps)"
      />
    </>
  ),
};

export const LoadingTags: Story = {
  render: () => (
    <>
      <FormHarness submitLabel="Create Recipe" loadingTags />
    </>
  ),
};

/** Sectioned form (#1081): heading rows in both lists, a step
 * title field, and the add-heading actions beside add. */
export const Sectioned: Story = {
  render: () => (
    <Col width={430} height={844}>
      <FormHarness submitLabel="Create Recipe" sectioned />
    </Col>
  ),
};

/** A picked image waiting for its decision (#1056): the page
 * renders the pending-image dialog — preview, Use image,
 * Crop image, Discard — over the form. */
export const PendingImage: Story = {
  render: () => (
    <FormHarness
      submitLabel="Create Recipe"
      pendingImage={{
        imageUri: storyImageWide,
        onUse: noop,
        onCrop: noop,
        onDiscard: noop,
      }}
    />
  ),
};

/** The crop flow open on the pending image (#1056): the page
 * renders the crop dialog — the frame at the image's aspect
 * ratio, the crop box in frame percentages, and the move /
 * resize buttons. The shared crop host plays the host's
 * part: its crop state and its nudge math. */
type ImageCropStoryProps = Record<string, never>;

const ImageCropStory: FC<ImageCropStoryProps> = () => {
  const imageCrop = useCropStoryProps();
  return <FormHarness submitLabel="Create Recipe" imageCrop={imageCrop} />;
};

export const ImageCrop: Story = {
  render: () => <ImageCropStory />,
};

/** The ingredient-links section in the form (#1056): per-step
 * summaries, an unreferenced ingredient warning, and the
 * link / suggest actions after the tips section. */
export const IngredientLinks: Story = {
  render: () => (
    <FormHarness
      submitLabel="Create Recipe"
      ingredientLinks={{
        steps: [
          {key: 'step-1', linkedIngredientNames: ['Chicken thighs', 'Olive oil']},
          {key: 'step-2', linkedIngredientNames: []},
          {key: 'step-3', linkedIngredientNames: ['Smoked paprika']},
        ],
        unreferencedIngredientNames: ['Tomato sauce'],
        canLink: true,
        onLinkIngredients: noop,
        onSuggestLinks: noop,
      }}
    />
  ),
};

/** The linking walk-through open over the form (#1056): the
 * shared walk-through host plays the host's part — its walk
 * position and its per-step link sets — so the checks toggle
 * and the steps advance. */
type IngredientLinkingStoryProps = Record<string, never>;

const IngredientLinkingStory: FC<IngredientLinkingStoryProps> = () => {
  const ingredientLinking = useLinkingWalkthroughProps();
  return <FormHarness submitLabel="Create Recipe" ingredientLinking={ingredientLinking} />;
};

export const IngredientLinking: Story = {
  render: () => <IngredientLinkingStory />,
};
