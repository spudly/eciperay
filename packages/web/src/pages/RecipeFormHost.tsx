/* eslint-disable max-lines -- shared recipe form host with dynamic ingredient/instruction lists */
import {
  applyLinkProposalWithRepairs,
  compareVersionToParent,
  createFormRowKey,
  ensureIngredientRowKeys,
  ensureInstructionRowKeys,
  formIngredientLinkId,
  formatResolvedCollectiveDisplay,
  formatRewordedStepDisplay,
  ingredientRowIdForKey,
  repairSignalsFromFormRows,
  resolvedCollectiveDisplays,
  sortFormIngredientsByInstructionUse,
  toggleIngredientReference,
  unreferencedFormIngredients,
  withInstructionReferences,
  withoutIngredientReference,
  parentListSummaryParts,
  formatParentScalarHint,
  formatParentTagNames,
  parentIngredientsInput,
  parentInstructionsInput,
  parentTagIds,
  queryKeys,
  RecipeFormPage,
  revertVersionScalar,
  stripImageCacheKey,
  withImageCacheKey,
  toRecipeInputIngredients,
  toRecipeInputInstructions,
  uploadRecipeImage,
  useAuth,
  useSupabaseClient,
  validateRecipeImageFile,
  type FormIngredientRow,
  type FormInstructionRow,
  type RecipeFormInitial,
  type RecipeFormPageField,
  type ResolvedCollectiveDisplay,
  type VersionScalarField,
} from '@eciperay/client';
import type {
  IngredientInput,
  RecipeInput,
  RecipeVersionDetail,
} from '@eciperay/types';
import type {I18n} from '@lingui/core';
import {useLingui} from '@lingui/react';
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import {
  QueryErrorResetBoundary,
  useSuspenseQuery,
} from '@tanstack/react-query';
import {Suspense, useEffect, useMemo, useRef, useState, type ReactNode} from 'react';

import {QueryErrorBoundary} from '../components/QueryErrorBoundary.js';
import {eciperay} from '../lib/api.js';
import {imageBase64ToFile} from '../lib/imageBase64ToFile.js';
import {
  clampCropRect,
  cropImageFile,
  defaultCropRect,
  moveCropRect,
  resizeCropRect,
  type CropRect,
} from '../lib/recipeImageCrop.js';
import {
  getImageFileFromDataTransfer,
  shouldIgnoreImagePaste,
} from '../lib/recipeImageInput.js';

import {SortableDragHandle} from '../components/recipe/SortableDragHandle.js';
import {handleKeyedDragEnd} from '../components/recipe/sortableDrag.js';

// Empty-row factories (minted host-side: the host owns row keys
// and shape defaults — the DS list views' add intent is bare).
const createEmptyIngredientRow = (sortOrder: number): FormIngredientRow => {
  const key = createFormRowKey();
  return {
    key,
    // Stamp the row key as the ingredient's ID (#643) so steps can
    // link to a not-yet-saved ingredient and the references resolve
    // on save; undefined for non-UUID fallback keys.
    id: ingredientRowIdForKey(key),
    sortOrder,
    name: '',
    quantity: null,
    unit: null,
    notes: null,
    isOptional: false,
  };
};

const createEmptyInstructionRow = (stepNumber: number): FormInstructionRow => ({
  key: createFormRowKey(),
  stepNumber,
  body: '',
  ingredientReferences: [],
});

/**
 * A new ingredient group heading row (#896): its text rides in
 * `name`, with quantity/unit/notes nulled, exactly like a stored
 * heading row. No link ID is stamped — headings are never linkable.
 */
const createEmptyHeadingIngredientRow = (
  sortOrder: number,
): FormIngredientRow => ({
  key: createFormRowKey(),
  sortOrder,
  kind: 'heading',
  name: '',
  quantity: null,
  unit: null,
  notes: null,
  isOptional: false,
});

/** A new instruction section heading row (#896): text in `body`. */
const createEmptyHeadingInstructionRow = (
  stepNumber: number,
): FormInstructionRow => ({
  key: createFormRowKey(),
  stepNumber,
  kind: 'heading',
  title: null,
  body: '',
  ingredientReferences: [],
});

type Props = {
  initial: RecipeFormInitial;
  recipeId?: string;
  parentVersion?: RecipeVersionDetail;
  submitLabel: string;
  onSubmit: (input: RecipeInput, pendingImage?: File) => Promise<void>;
};

type FormIngredient = FormIngredientRow & {quantity: number | string | null};

const toQuantity = (value: number | string | null): number | null => {
  if (value === null) {
    return null;
  }
  return typeof value === 'number' ? value : Number(value);
};

/**
 * Web-side host for the design system's RecipeFormPage (design-system#124, B3a;
 * web adoption B7 cluster C8): this component owns everything the B2 audit
 * leaves in the app — the form state, the tags query, image processing and
 * upload, the AI description/image calls, parent-version diffing, and building
 * the RecipeInput — and renders the DS page with the `image` data prop (B7 T3,
 * eciperay#554: the DS RecipeImageView renders the preview and action row from
 * data; the picker invocation, the pending-selection crop flow, and paste /
 * drop staging stay web-side in this host, per the #124 contract) and the
 * `ingredients` / `instructions` data props (B7 T5, eciperay#555: the DS list
 * views render the rows and list chrome from data; the dnd-kit drag container
 * stays web-side per Stephen's 2026-11-09 boundary on design-system#130 — one
 * DndContext wraps the page, each instruction row's sortable activator binds
 * through the view's renderDragHandle as SortableDragHandle, and a drag-end
 * crosses back to the instruction list as a new rows array via
 * sortableDrag.ts. Ingredient rows carry no drag handle: the list
 * auto-sorts by first use in the instructions (#643 amendment). The route pages
 * wrap this host in the DS shell pages (EditRecipePage / EditVersionPage /
 * ManualEntryPage).
 */
/**
 * The parent-version list summary, composed from the catalog (#465): the client
 * helper supplies the structured counts/preview, and the prose — empty state,
 * count sentence, and overflow suffix — resolves through Lingui here, so only
 * the parent's own ingredient names / step text stay as entered.
 */
const parentListSummary = (
  i18n: I18n,
  parent: RecipeVersionDetail,
  list: 'ingredients' | 'instructions',
): string => {
  const parts = parentListSummaryParts(parent, list);
  if (parts.count === 0) {
    return list === 'ingredients'
      ? i18n._({
          id: 'recipeForm.parentNoIngredients',
          message: 'Parent had no ingredients',
        })
      : i18n._({
          id: 'recipeForm.parentNoSteps',
          message: 'Parent had no steps',
        });
  }
  const more =
    parts.overflowCount > 0
      ? i18n._({
          id: 'recipeForm.parentMoreSuffix',
          message: ' (+{count} more)',
          values: {count: parts.overflowCount},
        })
      : '';
  return list === 'ingredients'
    ? i18n._({
        id: 'recipeForm.parentIngredientsSummary',
        message: 'Parent had {count} ingredients: {preview}{more}',
        values: {count: parts.count, preview: parts.preview, more},
      })
    : i18n._({
        id: 'recipeForm.parentStepsSummary',
        message: 'Parent had {count} steps: {preview}{more}',
        values: {count: parts.count, preview: parts.preview, more},
      });
};

type Tags = Awaited<ReturnType<typeof eciperay.tags.list>>;

/**
 * The tags read (#1229 tranche 14): the form's tag options,
 * converted to `useSuspenseQuery`. The old query was an ungated
 * read, so the hook itself stays ungated. It renders through a
 * render prop so the host above the boundary keeps every other
 * section — and all of the form's interactive state (field state,
 * image staging, drag-and-drop, linking) — mounted while this read
 * is in flight: the host's Suspense fallback is the same form with
 * the tags section's loading flag set, exactly as the old
 * `isLoading` flag behaved. Mutations and the form's interactive
 * state do not convert — reads only.
 */
const TagsContent = ({
  children,
}: {
  children: (tags: Tags) => ReactNode;
}) => {
  const {data: tags} = useSuspenseQuery({
    queryKey: queryKeys.tags(),
    queryFn: () => eciperay.tags.list(),
  });

  return <>{children(tags)}</>;
};

export const RecipeFormHost = ({
  initial,
  recipeId,
  parentVersion,
  submitLabel,
  onSubmit,
}: Props) => {
  const {i18n} = useLingui();
  const {session} = useAuth();
  const supabase = useSupabaseClient();
  const [title, setTitle] = useState(initial.title);
  const [description, setDescription] = useState(initial.description ?? '');
  const [servings, setServings] = useState(String(initial.servings));
  const [prepTimeMin, setPrepTimeMin] = useState(
    initial.prepTimeMin === null || initial.prepTimeMin === undefined
      ? ''
      : String(initial.prepTimeMin),
  );
  const [cookTimeMin, setCookTimeMin] = useState(
    initial.cookTimeMin === null || initial.cookTimeMin === undefined
      ? ''
      : String(initial.cookTimeMin),
  );
  const [imageUrl, setImageUrl] = useState(initial.imageUrl ?? '');
  const [sourceUrl, setSourceUrl] = useState(initial.sourceUrl ?? '');
  const [ingredients, setIngredients] = useState<FormIngredient[]>(() => {
    const sorted = ensureIngredientRowKeys(
      [...initial.ingredients].sort((a, b) => a.sortOrder - b.sortOrder),
    );
    if (sorted.length > 0) {
      return sorted;
    }
    return [createEmptyIngredientRow(0)];
  });
  const [instructions, setInstructions] = useState<FormInstructionRow[]>(() => {
    const sorted = ensureInstructionRowKeys(
      [...initial.instructions].sort((a, b) => a.stepNumber - b.stepNumber),
    );
    if (sorted.length > 0) {
      return sorted;
    }
    return [createEmptyInstructionRow(1)];
  });
  const [tagIds, setTagIds] = useState<string[]>(initial.tagIds);
  // Tips (#635 tranche 2): the repeatable tips editor renders through
  // the DS form page's `tips` data prop (#1056, adopted in #814); the
  // list rides buildInput's normal save path. Array order is display
  // order.
  const [tips, setTips] = useState<string[]>(initial.tips ?? []);
  const [pendingImageFile, setPendingImageFile] = useState<File | null>(null);
  // Crop step (#406): a picked file becomes the pending selection first.
  // The user can crop it, use it as-is (skip), or discard it; only then
  // does the (possibly cropped) file flow into processImageFile. A
  // selection still pending blocks submit so it is never silently
  // dropped on save. This flow lived in the retired RecipeImageField
  // component; with the `image` data prop adoption (B7 T3, #554) the
  // DS view renders only the applied image, so the pending flow is
  // host-side here (the #124 contract: the host owns its picker flow).
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [pendingPreviewUrl, setPendingPreviewUrl] = useState<string | null>(
    null,
  );
  const [naturalSize, setNaturalSize] = useState<{
    width: number;
    height: number;
  } | null>(null);
  const [cropOpen, setCropOpen] = useState(false);
  const [cropRect, setCropRect] = useState<CropRect | null>(null);
  const [cropBusy, setCropBusy] = useState(false);
  const [cropError, setCropError] = useState<string | null>(null);
  const browseInputRef = useRef<HTMLInputElement>(null);
  const captureInputRef = useRef<HTMLInputElement>(null);
  // The pending preview's object URL, owned outside React state so its
  // create/revoke never runs inside a state updater (Strict Mode
  // invokes updaters twice, which would leak one URL per selection).
  const pendingPreviewUrlRef = useRef<string | null>(null);
  // A form-wide paste hands its file to the pending flow for staging
  // (staging clears it once the file is actually staged).
  const [stagedPasteFile, setStagedPasteFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [imageError, setImageError] = useState<string | null>(null);
  const [imageUploading, setImageUploading] = useState(false);
  const [imageGenerating, setImageGenerating] = useState(false);
  const [imageCacheKey, setImageCacheKey] = useState(0);
  const [descriptionGenerating, setDescriptionGenerating] = useState(false);
  const [descriptionError, setDescriptionError] = useState<string | null>(null);
  // Ingredient linking (#643 tranche 2c): the walk-through dialog's
  // current step (null = closed) and the AI proposal call's state.
  // Links live on the instruction rows themselves
  // (ingredientReferences), so they persist through buildInput's
  // normal save path and need no separate submission.
  const [linkingStepIndex, setLinkingStepIndex] = useState<number | null>(
    null,
  );
  const [aiLinking, setAiLinking] = useState(false);
  const [aiLinkError, setAiLinkError] = useState<string | null>(null);
  // #1081 tranche 2b: the collective references the last AI linking
  // suggestion resolved, shown in the host section below the form so
  // the author sees what each collective expanded to. Replaced on
  // every suggestion run — a run that resolved none clears it.
  const [aiResolvedCollectives, setAiResolvedCollectives] = useState<
    ResolvedCollectiveDisplay[]
  >([]);

  // The tags query lived in the TagPicker container before the split;
  // the DS page takes the options as view-models, so the read moves
  // here with the rest of the form's data (the app host's pattern) —
  // as the TagsContent suspense child above (#1229 tranche 14): the
  // form below is parameterized by the read's result (see
  // renderPage), so its options are derived there, not here.

  const clearPendingImage = () => {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    setPreviewUrl(null);
    setPendingImageFile(null);
  };

  useEffect(
    () => () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    },
    [previewUrl],
  );

  const imageBusy = imageUploading || imageGenerating;
  // Until the browser reports the real dimensions, assume a 4:3 frame
  // so the default crop box is still sensible.
  const effectiveNaturalSize = naturalSize ?? {width: 1200, height: 900};
  const effectiveCropRect =
    cropRect ??
    defaultCropRect(effectiveNaturalSize.width, effectiveNaturalSize.height);

  const clearPendingSelection = () => {
    setPendingFile(null);
    /* c8 ignore start -- every caller is gated on a live pending selection, which always holds a preview URL */
    if (pendingPreviewUrlRef.current) {
    /* c8 ignore stop */
      URL.revokeObjectURL(pendingPreviewUrlRef.current);
      pendingPreviewUrlRef.current = null;
    }
    setPendingPreviewUrl(null);
    setNaturalSize(null);
    setCropOpen(false);
    setCropRect(null);
    setCropError(null);
    setCropBusy(false);
  };

  /** Stage a file as the pending selection; false when refused. */
  const acceptImage = (file: File | null): boolean => {
    // Also refuse while the crop dialog is open: a paste or drop must
    // not replace the pending image or close the dialog before the
    // user decides on the crop (#446).
    if (!file || imageBusy || cropOpen) {
      return false;
    }
    setPendingFile(file);
    if (pendingPreviewUrlRef.current) {
      URL.revokeObjectURL(pendingPreviewUrlRef.current);
    }
    const url = URL.createObjectURL(file);
    pendingPreviewUrlRef.current = url;
    setPendingPreviewUrl(url);
    setNaturalSize(null);
    setCropRect(null);
    setCropError(null);
    setCropOpen(false);
    return true;
  };

  // Stage a file handed in from outside the image section (form-wide
  // paste) through the same pending flow as a browse/drop selection.
  // Acknowledge the file ONLY once it is actually staged: when
  // acceptImage refuses it (busy, or the crop dialog is open), the
  // host keeps it and this effect retries on a later render, so the
  // file is never silently dropped (#446).
  useEffect(() => {
    if (stagedPasteFile && acceptImage(stagedPasteFile)) {
      setStagedPasteFile(null);
    }
    // acceptImage is rebuilt per render; the staged file and the
    // gates that can refuse it are the real retry triggers.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- staged-file retry
  }, [stagedPasteFile, imageBusy, cropOpen, pendingFile]);

  /** Skip: hand the original, uncropped file to the upload flow. */
  const acceptPendingImage = () => {
    /* c8 ignore next 3 -- the accept control renders only inside the pending-selection dialog, which requires a pending file */
    if (!pendingFile) {
      return;
    }
    const file = pendingFile;
    clearPendingSelection();
    void processImageFile(file);
  };

  const openCrop = () => {
    setCropRect(
      defaultCropRect(effectiveNaturalSize.width, effectiveNaturalSize.height),
    );
    setCropError(null);
    setCropOpen(true);
  };

  /** Cancel inside the crop dialog also passes the original file through. */
  const cancelCrop = () => {
    acceptPendingImage();
  };

  const applyCrop = async () => {
    /* c8 ignore next 3 -- the crop dialog renders only for a pending file */
    if (!pendingFile) {
      return;
    }
    setCropBusy(true);
    setCropError(null);
    try {
      const cropped = await cropImageFile(pendingFile, effectiveCropRect);
      clearPendingSelection();
      void processImageFile(cropped);
    } catch {
      setCropError(
        i18n._({
          id: 'recipeForm.cropError',
          message:
            'Failed to crop image — try again or cancel to use the original.',
        }),
      );
      setCropBusy(false);
    }
  };

  // The DS pending-image / crop views render the preview image
  // themselves (DS #1056), so no load event crosses back to the host:
  // the host decodes the pending selection itself to learn its natural
  // dimensions — the web equivalent of the app picker's asset
  // dimensions — because crop rectangles are in the real image's
  // pixel space. A selection that cannot decode is cleared and the
  // failure surfaces as the image section's error, so Crop is never
  // silently unavailable with no explanation.
  useEffect(() => {
    if (!pendingPreviewUrl) {
      return;
    }
    const probe = new Image();
    probe.onload = () => {
      const {naturalWidth, naturalHeight} = probe;
      if (naturalWidth > 0 && naturalHeight > 0) {
        setNaturalSize({width: naturalWidth, height: naturalHeight});
        setCropRect(previous =>
          previous
            ? clampCropRect(previous, naturalWidth, naturalHeight)
            : defaultCropRect(naturalWidth, naturalHeight),
        );
      }
    };
    probe.onerror = () => {
      clearPendingSelection();
      setImageError(
        i18n._({
          id: 'recipeForm.previewLoadError',
          message:
            'That image could not be loaded — discard it and choose a different image.',
        }),
      );
    };
    probe.src = pendingPreviewUrl;
    return () => {
      probe.onload = null;
      probe.onerror = null;
    };
    // clearPendingSelection is rebuilt per render; the pending
    // selection's URL is the real decode trigger.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- pending-image decode
  }, [pendingPreviewUrl]);

  // Revoke the pending preview URL if the host unmounts mid-selection.
  useEffect(
    () => () => {
      if (pendingPreviewUrlRef.current) {
        URL.revokeObjectURL(pendingPreviewUrlRef.current);
        pendingPreviewUrlRef.current = null;
      }
    },
    [],
  );

  // The DS crop view's move / resize buttons report semantic steps;
  // the step size (a fraction of the image) is the host's, following
  // the app host's nudge contract (5% of the image dimension).
  const nudgeCrop = (deltaX: number, deltaY: number, resize = false) => {
    setCropRect(
      resize
        ? resizeCropRect(
            effectiveCropRect,
            deltaX,
            deltaY,
            effectiveNaturalSize.width,
            effectiveNaturalSize.height,
          )
        : moveCropRect(
            effectiveCropRect,
            deltaX,
            deltaY,
            effectiveNaturalSize.width,
            effectiveNaturalSize.height,
          ),
    );
  };

  const processImageFile = async (file: File) => {
    const userId = session?.user.id;
    if (!userId) {
      setImageError(
        i18n._({
          id: 'recipeForm.signInToUpload',
          message: 'Sign in to upload images',
        }),
      );
      return;
    }
    setImageError(null);
    try {
      validateRecipeImageFile(file);
    } catch (error_) {
      setImageError(
        error_ instanceof Error
          ? error_.message
          : i18n._({
              id: 'recipeForm.readImageError',
              message: 'Failed to read image',
            }),
      );
      return;
    }

    if (recipeId) {
      setImageUploading(true);
      try {
        clearPendingImage();
        setImageUrl(
          stripImageCacheKey(
            await uploadRecipeImage(supabase, file, userId, recipeId),
          ),
        );
        setImageCacheKey(Date.now());
      } catch (error_) {
        setImageError(
          error_ instanceof Error
            ? error_.message
            : i18n._({
                id: 'recipeForm.uploadImageError',
                message: 'Failed to upload image',
              }),
        );
      } finally {
        setImageUploading(false);
      }
      return;
    }

    clearPendingImage();
    setImageUrl('');
    setPendingImageFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const handleGenerateDescription = async () => {
    const trimmedTitle = title.trim();
    /* c8 ignore next 4 -- generate button is disabled when title is empty */
    if (!trimmedTitle) {
      setDescriptionError(
        i18n._({
          id: 'recipeForm.addTitleForDescription',
          message: 'Add a title before generating a description',
        }),
      );
      return;
    }
    if (!session?.user.id) {
      setDescriptionError(
        i18n._({
          id: 'recipeForm.signInForDescriptions',
          message: 'Sign in to generate descriptions',
        }),
      );
      return;
    }
    setDescriptionError(null);
    setDescriptionGenerating(true);
    try {
      const ingredientNames = ingredients
        .map(ingredient => ingredient.name.trim())
        .filter(Boolean);
      const instructionBodies = instructions
        .map(instruction => instruction.body.trim())
        .filter(Boolean);
      const {description: generatedDescription} =
        await eciperay.ai.generateDescription({
          title: trimmedTitle,
          ingredients: ingredientNames,
          instructions: instructionBodies,
          prepTimeMin: prepTimeMin === '' ? null : Number(prepTimeMin),
          cookTimeMin: cookTimeMin === '' ? null : Number(cookTimeMin),
          totalTimeMin: initial.totalTimeMin ?? null,
        });
      setDescription(generatedDescription);
    } catch (error_) {
      setDescriptionError(
        error_ instanceof Error
          ? error_.message
          : i18n._({
              id: 'recipeForm.generateDescriptionError',
              message: 'Failed to generate description',
            }),
      );
    } finally {
      setDescriptionGenerating(false);
    }
  };

  const handleGenerateImage = async () => {
    const trimmedTitle = title.trim();
    /* c8 ignore next 4 -- generate button is disabled when title is empty */
    if (!trimmedTitle) {
      setImageError(
        i18n._({
          id: 'recipeForm.addTitleForImage',
          message: 'Add a title before generating an image',
        }),
      );
      return;
    }
    if (!session?.user.id) {
      setImageError(
        i18n._({
          id: 'recipeForm.signInForImages',
          message: 'Sign in to generate images',
        }),
      );
      return;
    }
    setImageError(null);
    setImageGenerating(true);
    try {
      const imageIngredients = ingredients
        .map(ingredient => ({
          name: ingredient.name.trim(),
          quantity: toQuantity(ingredient.quantity),
          unit: ingredient.unit,
        }))
        .filter(ingredient => ingredient.name);
      const instructionBodies = instructions
        .map(instruction => instruction.body.trim())
        .filter(Boolean);
      const {imageBase64, contentType} = await eciperay.ai.generateImage({
        title: trimmedTitle,
        description: description || null,
        ingredients: imageIngredients,
        instructions: instructionBodies,
      });
      const extension = contentType === 'image/jpeg' ? 'jpg' : 'png';
      await processImageFile(
        imageBase64ToFile(imageBase64, contentType, `recipe.${extension}`),
      );
    } catch (error_) {
      setImageError(
        error_ instanceof Error
          ? error_.message
          : i18n._({
              id: 'recipeForm.generateImageError',
              message: 'Failed to generate image',
            }),
      );
    } finally {
      setImageGenerating(false);
    }
  };

  const handleFormPaste = (e: React.ClipboardEvent) => {
    // Skip pastes while an image operation is already running, and
    // pastes into text fields (the user is pasting text, not an image).
    if (
      e.defaultPrevented ||
      imageUploading ||
      imageGenerating ||
      shouldIgnoreImagePaste(e.target)
    ) {
      return;
    }
    const file = getImageFileFromDataTransfer(e.clipboardData);
    if (!file) {
      return;
    }
    e.preventDefault();
    // Stage the paste in the pending flow instead of processing it
    // here: a form-wide paste gets the same use/crop decision as any
    // other selection, so it can never bypass the pending step (#406).
    setStagedPasteFile(file);
  };

  const handleFormDrop = (e: React.DragEvent) => {
    e.preventDefault();
    // A drop anywhere on the form stages through the same pending
    // flow (the retired field's drop zone is gone with the DS view's
    // preview frame); acceptImage refuses while busy or cropping.
    acceptImage(getImageFileFromDataTransfer(e.dataTransfer));
  };

  const updateIngredient = (
    index: number,
    field: keyof IngredientInput,
    value: string | number | boolean | null,
  ) => {
    setIngredients(prev =>
      prev.map((ing, i) => (i === index ? {...ing, [field]: value} : ing)),
    );
  };

  const updateInstruction = (index: number, body: string) => {
    setInstructions(prev =>
      prev.map((ins, i) => (i === index ? {...ins, body} : ins)),
    );
  };

  const updateInstructionTitle = (index: number, title: string) => {
    setInstructions(prev =>
      prev.map((ins, i) => (i === index ? {...ins, title} : ins)),
    );
  };

  const updateTip = (index: number, value: string) => {
    setTips(prev => prev.map((tip, i) => (i === index ? value : tip)));
  };

  const toggleInstructionIngredient = (
    instructionKey: string,
    ingredientId: string,
  ) => {
    const instruction = instructions.find(row => row.key === instructionKey);
    /* c8 ignore next 3 -- the linking dialog derives its key from a live instruction row */
    if (!instruction) {
      return;
    }
    setInstructions(
      withInstructionReferences(
        instructions,
        instructionKey,
        toggleIngredientReference(
          ingredients,
          instruction.ingredientReferences,
          ingredientId,
        ),
      ),
    );
  };

  const handleAiLinkIngredients = async () => {
    /* c8 ignore next 3 -- the suggest-links control renders only when a recipe id is bound */
    if (!recipeId) {
      return;
    }
    // Heading rows (#896) are never linkable: a group heading is not
    // an ingredient and a section heading is not a step.
    const linkableIngredients = ingredients.filter(
      ingredient =>
        ingredient.kind !== 'heading' && ingredient.name.trim().length > 0,
    );
    const linkableInstructions = instructions.filter(
      instruction =>
        instruction.kind !== 'heading' && instruction.body.trim().length > 0,
    );
    if (linkableIngredients.length === 0 || linkableInstructions.length === 0) {
      setAiLinkError(
        i18n._({
          id: 'recipeForm.linkIngredientsNeedsContent',
          message:
            'Add ingredient names and step text before suggesting links.',
        }),
      );
      return;
    }
    setAiLinkError(null);
    setAiResolvedCollectives([]);
    setAiLinking(true);
    try {
      // The proposal is keyed by the IDs sent: instruction row keys
      // and ingredient link IDs, which applyIngredientLinkProposal
      // maps back onto the rows. Nothing is stored server-side — the
      // proposal lands in form state and persists on save.
      const proposal = await eciperay.ai.linkIngredients(recipeId, {
        ingredients: linkableIngredients.map(ingredient => ({
          id: formIngredientLinkId(ingredient),
          name: ingredient.name.trim(),
        })),
        instructions: linkableInstructions.map(instruction => ({
          id: instruction.key,
          body: instruction.body.trim(),
        })),
        // #1083: repair runs first in the pass — the editor's
        // deterministic missing-ingredient / missing-step signals
        // ride along, and the server repairs before linking.
        ...(() => {
          const repairSignals = repairSignalsFromFormRows(
            linkableIngredients,
            linkableInstructions,
          );
          return repairSignals.length > 0 ? {repairSignals} : {};
        })(),
      });
      // #1083: accepting the proposal also accepts its repairs —
      // repaired ingredient/step rows land in form state (AI-added
      // ones flagged in the message below) and persist on save.
      const appliedProposal = applyLinkProposalWithRepairs(
        ingredients,
        instructions,
        proposal,
      );
      setIngredients(appliedProposal.ingredients);
      setInstructions(appliedProposal.instructions);
      // #1081 tranche 2b: show what the pass resolved — the step
      // rows (headings excluded) give each collective its displayed
      // step number, matching the linking section's numbering.
      setAiResolvedCollectives(
        resolvedCollectiveDisplays(
          ingredients,
          instructions.filter(instruction => instruction.kind !== 'heading'),
          proposal.resolvedCollectives,
          // #1081 final tranche: proposed reworded text per step.
          proposal.rewordedSteps,
        ),
      );
      // #1077: a matcher-only fallback proposal is still applied, but
      // its notice surfaces through the linking message slot so the
      // author knows the AI pass did not run.
      if (proposal.notice) {
        setAiLinkError(proposal.notice);
      } else if (
        proposal.repairs &&
        (proposal.repairs.addedIngredients.length > 0 ||
          proposal.repairs.addedSteps.length > 0)
      ) {
        setAiLinkError(
          i18n._({
            id: 'recipeForm.repairProposed',
            message:
              'Repair proposed: added {ingredients} ingredient(s) and {steps} step(s) — review them before saving.',
            values: {
              ingredients: proposal.repairs.addedIngredients.length,
              steps: proposal.repairs.addedSteps.length,
            },
          }),
        );
      }
    } catch (error_) {
      setAiLinkError(
        error_ instanceof Error
          ? error_.message
          : i18n._({
              id: 'recipeForm.linkIngredientsError',
              message: 'Failed to suggest ingredient links',
            }),
      );
    } finally {
      setAiLinking(false);
    }
  };

  // One drag container for the instruction list (B7 T5): the DS
  // page renders both list views, so a single DndContext wraps
  // the page and the drag-end applies to the instruction rows.
  // Ingredient rows are NOT draggable (#643 amendment): they
  // auto-sort by first use in the instructions, so the
  // SortableContext carries only instruction row keys.
  const dragSensors = useSensors(
    useSensor(PointerSensor, {activationConstraint: {distance: 5}}),
    useSensor(KeyboardSensor, {coordinateGetter: sortableKeyboardCoordinates}),
  );

  /* c8 ignore next 5 -- dnd-kit sensors need real layout, which jsdom does not provide, so a drag cannot be simulated in tests; the delegate is unit-tested in sortableDrag.test.ts */
  const handleFormDragEnd = (event: DragEndEvent) => {
    if (instructions.some(row => row.key === event.active.id)) {
      handleKeyedDragEnd(event, instructions, setInstructions);
      return;
    }
    // Tip rows carry positional keys (tip-<index>): a drag end that
    // addresses two tip rows reorders the host's string list by those
    // positions (the DS tips editor reorders by drag only, #1056).
    const tipIndexOf = (id: string | number): number => {
      const match = /^tip-(\d+)$/.exec(String(id));
      return match ? Number(match[1]) : -1;
    };
    const from = tipIndexOf(event.active.id);
    const to = event.over ? tipIndexOf(event.over.id) : -1;
    if (from !== -1 && to !== -1 && from !== to) {
      setTips(prev => {
        const next = [...prev];
        const [moved] = next.splice(from, 1);
        /* c8 ignore next 3 -- the drag ids address live tip rows, so the splice always yields the moved tip */
        if (moved === undefined) {
          return prev;
        }
        next.splice(to, 0, moved);
        return next;
      });
    }
  };

  // Ingredient auto-sort (#643 amendment): rows display and save
  // in first-use order; unreferenced rows keep their position
  // after the referenced ones. Drag-reordering ingredients is
  // gone — this order replaces it.
  const orderedIngredients = sortFormIngredientsByInstructionUse(
    ingredients,
    instructions,
  );

  const buildInput = (): RecipeInput => ({
    title,
    description: description || null,
    servings: Number(servings),
    prepTimeMin: prepTimeMin === '' ? null : Number(prepTimeMin),
    cookTimeMin: cookTimeMin === '' ? null : Number(cookTimeMin),
    // Total time (#899) has no form field; carry the stored value
    // through so editing another field never erases it.
    totalTimeMin: initial.totalTimeMin ?? null,
    imageUrl: pendingImageFile ? null : stripImageCacheKey(imageUrl) || null,
    sourceUrl: sourceUrl || null,
    // Blank rows are editing scaffolding, never content: the server
    // normalizes the same way (trim + drop blanks) on every save path.
    tips: tips.map(tip => tip.trim()).filter(tip => tip.length > 0),
    ingredients: toRecipeInputIngredients(
        orderedIngredients.map(ingredient => ({
          ...ingredient,
          quantity: toQuantity(ingredient.quantity),
        })),
      ),
    instructions: toRecipeInputInstructions(instructions),
    tagIds,
  });

  const versionDiff = useMemo(() => {
    if (!parentVersion) {
      return null;
    }
    return compareVersionToParent(parentVersion, buildInput());
    // buildInput is derived from the field state listed below
    // eslint-disable-next-line react-hooks/exhaustive-deps -- intentional field snapshot
  }, [
    parentVersion,
    title,
    description,
    servings,
    prepTimeMin,
    cookTimeMin,
    imageUrl,
    sourceUrl,
    tips,
    ingredients,
    instructions,
    tagIds,
    pendingImageFile,
  ]);

  // The diff crosses to the DS page as presentation data: which fields
  // changed (the page field names — imageUrl is the image section's
  // "image") and the pre-formatted parent-value hint for each changed
  // field's revert affordance.
  const changedFields: RecipeFormPageField[] = [];
  const revertLabels: Partial<Record<RecipeFormPageField, string>> = {};
  if (parentVersion && versionDiff) {
    for (const field of versionDiff.changedScalars) {
      const pageField: RecipeFormPageField =
        field === 'imageUrl' ? 'image' : field;
      changedFields.push(pageField);
      revertLabels[pageField] = formatParentScalarHint(parentVersion, field);
    }
  }

  const revertScalar = (
    parent: RecipeVersionDetail,
    field: VersionScalarField,
  ) => {
    const value = revertVersionScalar(parent, field);
    switch (field) {
      case 'title': {
        /* c8 ignore start -- a parent version's title is non-nullable by type */
        setTitle(String(value ?? ''));
        /* c8 ignore stop */
        break;
      }
      case 'description': {
        setDescription(String(value ?? ''));
        break;
      }
      case 'servings': {
        /* c8 ignore start -- a parent version's servings is non-nullable by type */
        setServings(String(value ?? 1));
        /* c8 ignore stop */
        break;
      }
      case 'prepTimeMin': {
        setPrepTimeMin(value === null ? '' : String(value));
        break;
      }
      case 'cookTimeMin': {
        setCookTimeMin(value === null ? '' : String(value));
        break;
      }
      case 'imageUrl': {
        clearPendingImage();
        setImageUrl(String(value ?? ''));
        break;
      }
      case 'sourceUrl': {
        setSourceUrl(String(value ?? ''));
        break;
      }
    }
  };

  const handleRevertField = (field: RecipeFormPageField) => {
    /* c8 ignore next 3 -- revert controls render only when a parent version is bound */
    if (!parentVersion) {
      return;
    }
    revertScalar(parentVersion, field === 'image' ? 'imageUrl' : field);
  };

  const handleSubmit = async () => {
    // Guard the save (Option 1 on #446): a selected image that is still
    // pending in the host's picker flow would otherwise be silently
    // dropped. A staged paste the flow has not accepted yet (it
    // refuses while busy or while the crop dialog is open) is guarded
    // the same way: it is not pending yet, so without this check a
    // save could persist and leave the page while the pasted file is
    // still waiting to be staged, losing it silently.
    if (pendingFile || stagedPasteFile) {
      setError(
        i18n._({
          id: 'recipeForm.pendingImageSaveError',
          message: 'Use, crop, or discard the selected image before saving.',
        }),
      );
      return;
    }
    // The design-system page is not a DOM form, so the native
    // required/min blocking the old web form relied on is gone; keep
    // values the API schemas reject (or would silently null out, like
    // a non-numeric time) from being submitted at all.
    const servingsCount = Number(servings);
    if (title === '' || !Number.isInteger(servingsCount) || servingsCount < 1) {
      setError(
        i18n._({
          id: 'recipeForm.titleServingsError',
          message:
            'Title is required, and servings must be a positive whole number.',
        }),
      );
      return;
    }
    const isValidOptionalTime = (value: string) => {
      if (value === '') {
        return true;
      }
      const minutes = Number(value);
      return Number.isInteger(minutes) && minutes >= 0;
    };
    if (
      !isValidOptionalTime(prepTimeMin) ||
      !isValidOptionalTime(cookTimeMin)
    ) {
      setError(
        i18n._({
          id: 'recipeForm.timesError',
          message: 'Prep and cook times must be whole minutes, 0 or more.',
        }),
      );
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await onSubmit(buildInput(), pendingImageFile ?? undefined);
    } catch (error_) {
      setError(
        error_ instanceof Error
          ? error_.message
          : i18n._({id: 'recipeForm.saveError', message: 'Failed to save'}),
      );
    } finally {
      setLoading(false);
    }
  };

  const imagePreview =
    previewUrl ??
    (imageUrl && imageCacheKey > 0
      ? withImageCacheKey(imageUrl, imageCacheKey)
      : imageUrl);

  // Ingredient linking (#643 tranche 2c): the linking section and its
  // walk-through render through the DS form page's `ingredientLinks` /
  // `ingredientLinking` data props (#1056, adopted in #814); the host
  // keeps the link data and the walk state.
  // Heading rows (#896) are not ingredients and not steps: the
  // linking surfaces below see ingredient rows and step rows only.
  const namedIngredients = ingredients.filter(
    ingredient =>
      ingredient.kind !== 'heading' && ingredient.name.trim().length > 0,
  );
  const stepInstructions = instructions.filter(
    instruction => instruction.kind !== 'heading',
  );
  const unreferencedIngredients = unreferencedFormIngredients(ingredients, instructions);
  const linkingInstruction =
    linkingStepIndex === null
      ? null
      /* c8 ignore start -- the open dialog's step index always addresses a live row; steps cannot be removed behind the modal */
      : (stepInstructions[linkingStepIndex] ?? null);
      /* c8 ignore stop */
  const linkedIngredientNames = (instruction: FormInstructionRow): string[] =>
    /* c8 ignore start -- form rows always carry an ingredientReferences array from the row constructors */
    (instruction.ingredientReferences ?? [])
    /* c8 ignore stop */
      .map(
        id =>
          ingredients.find(
            ingredient => formIngredientLinkId(ingredient) === id,
          )?.name,
      )
      .filter((name): name is string => Boolean(name?.trim()));

  // The form, parameterized by the tags read so the read's
  // boundaries below can render this same form in its loading and
  // empty states. Every hook and piece of interactive state (field
  // state, image staging, drag-and-drop, linking) lives in this
  // host, above those boundaries, so a suspending or failed tags
  // lookup never unmounts them. The DS page takes the tag options
  // as view-models, derived here from the read's result.
  const renderPage = (tags: Tags, isLoadingTags: boolean) => {
    const tagOptions = tags.map(tag => ({value: tag.id, label: tag.name}));
    return (
    <div
      onPaste={handleFormPaste}
      onDragOver={e => {
        e.preventDefault();
      }}
      onDrop={handleFormDrop}
    >
      <DndContext
        sensors={dragSensors}
        collisionDetection={closestCenter}
        onDragEnd={handleFormDragEnd}
      >
        <SortableContext
          items={[
            ...instructions.map(row => row.key),
            ...tips.map((_, index) => `tip-${index}`),
          ]}
          strategy={verticalListSortingStrategy}
        >
          <RecipeFormPage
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
            tagOptions={tagOptions}
            tagIds={tagIds}
            onTagIdsChange={setTagIds}
            loadingTags={isLoadingTags}
            changedFields={changedFields}
            revertLabels={revertLabels}
            onRevertField={handleRevertField}
            {...(parentVersion && versionDiff?.tagsChanged
              ? {
                  tagsRevertLabel: formatParentTagNames(parentVersion),
                  onRevertTags: () => {
                    setTagIds(parentTagIds(parentVersion));
                  },
                }
              : {})}
            {...(parentVersion && versionDiff?.ingredientsChanged
              ? {
                  ingredientsChangedLabel: i18n._({
                    id: 'recipeForm.ingredientsChanged',
                    message:
                      'Ingredients changed from parent version ({summary})',
                    values: {
                      summary: parentListSummary(
                        i18n,
                        parentVersion,
                        'ingredients',
                      ),
                    },
                  }),
                  onRevertIngredients: () => {
                    setIngredients(
                      ensureIngredientRowKeys(
                        parentIngredientsInput(parentVersion),
                      ),
                    );
                  },
                }
              : {})}
            {...(parentVersion && versionDiff?.instructionsChanged
              ? {
                  instructionsChangedLabel: i18n._({
                    id: 'recipeForm.instructionsChanged',
                    message:
                      'Instructions changed from parent version ({summary})',
                    values: {
                      summary: parentListSummary(
                        i18n,
                        parentVersion,
                        'instructions',
                      ),
                    },
                  }),
                  onRevertInstructions: () => {
                    setInstructions(
                      ensureInstructionRowKeys(
                        parentInstructionsInput(parentVersion),
                      ),
                    );
                  },
                }
              : {})}
            onGenerateDescription={() => {
              void handleGenerateDescription();
            }}
            isGeneratingDescription={descriptionGenerating}
            descriptionError={descriptionError}
            image={{
              imagePreviewUri: imagePreview || null,
              isUploading: imageUploading,
              isGenerating: imageGenerating,
              error: imageError,
              canGenerateImage: title.trim().length > 0,
              emptyMessage: i18n._({
                id: 'recipeForm.imageEmptyMessage',
                message:
                  'Every keeper deserves a photo — drag and drop one here, paste from your clipboard, browse or take a photo below, or generate one',
              }),
              onPickImageRequest: () => {
                browseInputRef.current?.click();
              },
              onTakePhotoRequest: () => {
                captureInputRef.current?.click();
              },
              onGenerateImageRequest: () => {
                void handleGenerateImage();
              },
              onRemoveImage: () => {
                clearPendingImage();
                setImageUrl('');
                setImageCacheKey(0);
                setImageError(null);
              },
            }}
            ingredients={{
              rows: orderedIngredients.map(ingredient => ({
                key: ingredient.key,
                quantity:
                  ingredient.quantity === null
                    ? ''
                    : String(ingredient.quantity),
                unit: ingredient.unit ?? '',
                name: ingredient.name,
                // Group heading rows (#896) cross with their kind;
                // the DS list renders them as group headers.
                kind:
                  ingredient.kind === 'recipe'
                    ? 'ingredient'
                    : (ingredient.kind ?? 'ingredient'),
              })),
              onFieldChange: (rowKey, field, value) => {
                const index = ingredients.findIndex(row => row.key === rowKey);
                /* c8 ignore next 3 -- the DS list emits changes only for rows it rendered */
                if (index === -1) {
                  return;
                }
                // The DS row crosses quantity / unit as text; the
                // host folds an empty text back to null, the retired
                // host row's rule. Notes / isOptional never cross —
                // they ride in the host row untouched by key.
                if (field === 'quantity') {
                  updateIngredient(
                    index,
                    'quantity',
                    value === '' ? null : value,
                  );
                } else if (field === 'unit') {
                  updateIngredient(index, 'unit', value === '' ? null : value);
                } else {
                  updateIngredient(index, 'name', value);
                }
              },
              onRemove: rowKey => {
                const removed = ingredients.find(row => row.key === rowKey);
                setIngredients(prev => prev.filter(row => row.key !== rowKey));
                /* c8 ignore start -- the remove control renders only for a live row */
                if (removed) {
                /* c8 ignore stop */
                  // A removed ingredient's links go with it — a
                  // reference to a row that no longer exists would
                  // dangle on save (#643).
                  setInstructions(prev =>
                    withoutIngredientReference(
                      prev,
                      formIngredientLinkId(removed),
                    ),
                  );
                }
              },
              onAdd: () => {
                setIngredients(prev => [
                  ...prev,
                  createEmptyIngredientRow(prev.length),
                ]);
              },
              onAddHeading: () => {
                setIngredients(prev => [
                  ...prev,
                  createEmptyHeadingIngredientRow(prev.length),
                ]);
              },
              // No renderDragHandle for ingredients (#643
              // amendment): the list auto-sorts by first use in
              // the instructions, so there is nothing to drag.
            }}
            instructions={{
              rows: instructions.map(instruction => ({
                key: instruction.key,
                body: instruction.body,
                // Section heading rows (#896) cross with their kind
                // and step rows with their title; the DS list
                // renders headings as section headers and titles
                // above bodies.
                kind: instruction.kind ?? 'step',
                title: instruction.title ?? null,
              })),
              onBodyChange: (rowKey, value) => {
                const index = instructions.findIndex(row => row.key === rowKey);
                /* c8 ignore start -- the DS list emits changes only for rows it rendered */
                if (index !== -1) {
                /* c8 ignore stop */
                  updateInstruction(index, value);
                }
              },
              onTitleChange: (rowKey, value) => {
                const index = instructions.findIndex(row => row.key === rowKey);
                /* c8 ignore start -- the DS list emits changes only for rows it rendered */
                if (index !== -1) {
                /* c8 ignore stop */
                  updateInstructionTitle(index, value);
                }
              },
              onRemove: rowKey => {
                setInstructions(prev => prev.filter(row => row.key !== rowKey));
              },
              onAdd: () => {
                setInstructions(prev => [
                  ...prev,
                  createEmptyInstructionRow(prev.length + 1),
                ]);
              },
              onAddHeading: () => {
                setInstructions(prev => [
                  ...prev,
                  createEmptyHeadingInstructionRow(prev.length + 1),
                ]);
              },
              renderDragHandle: (row, index, grip) => (
                <SortableDragHandle
                  rowKey={row.key}
                  grip={grip}
                  label={i18n._({
                    id: 'recipeForm.reorderStep',
                    message: 'Reorder step {position}',
                    values: {position: index + 1},
                  })}
                />
              ),
            }}
            tips={{
              // The host's tip rows are plain strings; the DS editor
              // keys rows, so the row key is positional (tip-<index>)
              // and the intents fold back onto that index.
              rows: tips.map((tip, index) => ({
                key: `tip-${index}`,
                text: tip,
              })),
              onTextChange: (rowKey, value) => {
                updateTip(Number(rowKey.slice('tip-'.length)), value);
              },
              onRemove: rowKey => {
                const index = Number(rowKey.slice('tip-'.length));
                setTips(prev => prev.filter((_, i) => i !== index));
              },
              // The host caps the list at 10 tips (#635): at the cap
              // the add action is not offered (the DS editor has no
              // disabled add state).
              ...(tips.length >= 10
                ? {}
                : {
                    onAdd: () => {
                      setTips(prev => [...prev, '']);
                    },
                  }),
              renderDragHandle: (row, index, grip) => (
                <SortableDragHandle
                  rowKey={row.key}
                  grip={grip}
                  label={i18n._({
                    id: 'recipeForm.reorderTip',
                    message: 'Reorder tip {position}',
                    values: {position: index + 1},
                  })}
                />
              ),
            }}
            pendingImage={
              pendingFile && pendingPreviewUrl && !cropOpen
                ? {
                    imageUri: pendingPreviewUrl,
                    onUse: acceptPendingImage,
                    // Crop is offered only once the pending selection
                    // has decoded (see the decode effect above), so
                    // crop rectangles are always in real pixels.
                    ...(naturalSize ? {onCrop: openCrop} : {}),
                    onDiscard: clearPendingSelection,
                  }
                : null
            }
            imageCrop={
              cropOpen && pendingFile && pendingPreviewUrl
                ? {
                    imageUri: pendingPreviewUrl,
                    imageWidth: effectiveNaturalSize.width,
                    imageHeight: effectiveNaturalSize.height,
                    cropRect: effectiveCropRect,
                    error: cropError,
                    isBusy: cropBusy,
                    onNudge: direction => {
                      const stepX = Math.round(
                        effectiveNaturalSize.width * 0.05,
                      );
                      const stepY = Math.round(
                        effectiveNaturalSize.height * 0.05,
                      );
                      if (direction === 'left') {
                        nudgeCrop(-stepX, 0);
                      } else if (direction === 'right') {
                        nudgeCrop(stepX, 0);
                      } else if (direction === 'up') {
                        nudgeCrop(0, -stepY);
                      } else {
                        nudgeCrop(0, stepY);
                      }
                    },
                    onGrow: () => {
                      nudgeCrop(
                        Math.round(effectiveNaturalSize.width * 0.05),
                        Math.round(effectiveNaturalSize.height * 0.05),
                        true,
                      );
                    },
                    onShrink: () => {
                      nudgeCrop(
                        -Math.round(effectiveNaturalSize.width * 0.05),
                        -Math.round(effectiveNaturalSize.height * 0.05),
                        true,
                      );
                    },
                    onApply: () => {
                      void applyCrop();
                    },
                    onCancel: cancelCrop,
                  }
                : null
            }
            ingredientLinks={{
                    // One summary per STEP row (#896): heading rows
                    // are sections, not steps, and carry no links.
                    steps: stepInstructions.map(instruction => ({
                      key: instruction.key,
                      linkedIngredientNames:
                        linkedIngredientNames(instruction),
                    })),
                    unreferencedIngredientNames:
                      unreferencedIngredients.map(ingredient =>
                        ingredient.name.trim(),
                      ),
                    error: aiLinkError,
                    canLink:
                      namedIngredients.length > 0 &&
                      stepInstructions.length > 0,
                    onLinkIngredients: () => {
                      setLinkingStepIndex(0);
                    },
                    isSuggestingLinks: aiLinking,
                    // The AI suggestion only exists for a saved recipe.
                    ...(recipeId
                      ? {
                          onSuggestLinks: () => {
                            void handleAiLinkIngredients();
                          },
                        }
                      : {}),
                  }
            }
            ingredientLinking={
              linkingInstruction && linkingStepIndex !== null
                ? {
                    stepIndex: linkingStepIndex,
                    stepCount: stepInstructions.length,
                    stepBody: linkingInstruction.body,
                    ingredients: namedIngredients.map(ingredient => {
                      const ingredientId = formIngredientLinkId(ingredient);
                      return {
                        id: ingredientId,
                        name: ingredient.name.trim(),
                        checked: (
                          /* c8 ignore start -- form rows always carry an ingredientReferences array from the row constructors */
                          linkingInstruction.ingredientReferences ?? []
                          /* c8 ignore stop */
                        ).includes(ingredientId),
                      };
                    }),
                    onToggleIngredient: ingredientId => {
                      toggleInstructionIngredient(
                        linkingInstruction.key,
                        ingredientId,
                      );
                    },
                    onPreviousStep: () => {
                      setLinkingStepIndex(linkingStepIndex - 1);
                    },
                    onNextStep: () => {
                      setLinkingStepIndex(linkingStepIndex + 1);
                    },
                    onDone: () => {
                      setLinkingStepIndex(null);
                    },
                  }
                : null
            }
            submitLabel={submitLabel}
            isSubmitting={loading}
            submitError={error}
            onSubmit={() => {
              void handleSubmit();
            }}
          />
        </SortableContext>
      </DndContext>
      {/* #1081 tranche 2b: what the last AI linking suggestion
          resolved, host-rendered below the DS form page (the page's
          ingredientLinks contract has no slot for resolutions) —
          the same host-section pattern as the DQ page's linking
          notice. Empty when no suggestion resolved a collective. */}
      {aiResolvedCollectives.length > 0 && (
        <section aria-label="Resolved collective references">
          <h2>Resolved collective references</h2>
          <p>
            The linking suggestion resolved these collective references:
          </p>
          <ul aria-label="Resolved collectives">
            {aiResolvedCollectives.map(display => (
              <li
                key={`${display.instructionId}-${display.term}`}
              >
                {formatResolvedCollectiveDisplay(display)}
                {formatRewordedStepDisplay(display) && (
                  <>
                    <br />
                    {formatRewordedStepDisplay(display)}
                  </>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
      {/* The DS image view's pick / take-photo intents land here: the
          file inputs the #124 contract leaves with the host, hidden
          via the `hidden` attribute (the UA stylesheet's display:
          none) — the no-inline-style pattern for host file inputs
          (#815). */}
      <input
        ref={browseInputRef}
        id="recipe-image-upload"
        type="file"
        accept="image/jpeg,image/png,image/gif,image/webp"
        hidden
        disabled={imageBusy}
        onChange={e => {
          acceptImage(e.target.files?.[0] ?? null);
          e.target.value = '';
        }}
      />
      <input
        ref={captureInputRef}
        id="recipe-image-capture"
        type="file"
        accept="image/jpeg,image/png,image/gif,image/webp"
        capture="environment"
        hidden
        disabled={imageBusy}
        onChange={e => {
          acceptImage(e.target.files?.[0] ?? null);
          e.target.value = '';
        }}
      />
    </div>
    );
  };

  // The tags read runs as the TagsContent child, under its own
  // Suspense + error boundary pair for the tags section — never a
  // page-level boundary in effect: both fallbacks render this same
  // form, the Suspense fallback with the tags section's loading flag
  // set (the old isLoading state) and the error fallback with empty
  // tag options (the old failed query left data empty and rendered
  // no error UI).
  return (
    <QueryErrorResetBoundary>
      {({reset}) => (
        <QueryErrorBoundary
          onReset={reset}
          fallback={() => renderPage([], false)}
        >
          <Suspense fallback={renderPage([], true)}>
            <TagsContent>
              {tags => renderPage(tags, false)}
            </TagsContent>
          </Suspense>
        </QueryErrorBoundary>
      )}
    </QueryErrorResetBoundary>
  );
};
