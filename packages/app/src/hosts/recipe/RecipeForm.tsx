/* eslint-disable max-lines -- shared recipe form host with dynamic ingredient/instruction lists */
import {
  applyLinkProposalWithRepairs,
  compareVersionToParent,
  ensureIngredientRowKeys,
  ensureInstructionRowKeys,
  formIngredientLinkId,
  formatResolvedCollectiveDisplay,
  formatRewordedStepDisplay,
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
  uploadRecipeImageFromBase64,
  useAuth,
  type FormIngredientRow,
  type FormInstructionRow,
  type RecipeFormInitial,
  type RecipeFormPageField,
  type RecipeFormPageProps,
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
import {useQuery} from '@tanstack/react-query';
import React, {useLayoutEffect, useMemo, useRef, useState} from 'react';
import {PanResponder, Text, View} from 'react-native';
import {
  launchCamera,
  launchImageLibrary,
  type Asset,
  type ImagePickerResponse,
} from 'react-native-image-picker';

import {
  confirmPhotoLibraryAccess,
  ensureCameraPermission,
} from '../../lib/androidPermissions';
import {eciperay} from '../../lib/api';
import {
  deleteImagePreviewFile,
  isRecipeImageReadError,
  type PendingRecipeImage,
  recipeImageFromAsset,
  writeBase64ImagePreview,
} from '../../lib/recipeImageAsset';
import {
  cropPickedImage,
  defaultCropRect,
  moveCropRect,
  resizeCropRect,
  type CropRect,
} from '../../lib/recipeImageCrop';
import {supabase} from '../../lib/supabase';

import {
  createEmptyHeadingIngredientRow,
  createEmptyHeadingInstructionRow,
  createEmptyIngredientRow,
  createEmptyInstructionRow,
} from '../../components/recipe/emptyFormRows';

type Props = {
  initial: RecipeFormInitial;
  recipeId?: string;
  parentVersion?: RecipeVersionDetail;
  submitLabel: string;
  onSubmit: (
    input: RecipeInput,
    pendingImage?: PendingRecipeImage,
  ) => Promise<void>;
};

type FormIngredient = FormIngredientRow & {quantity: number | string | null};

// The crop dialog's responder-handler bag type comes from the DS page
// prop contract itself (through @eciperay/client): the react-native
// GestureResponderEvent this host's PanResponder bags carry resolves to
// a structurally different event shape than the one @spudly/ui was
// built against (the CookingModeParts precedent), so the host's bags
// are carried across under the page contract's own handler type — the
// runtime handlers are the very functions PanResponder produced.
type RecipeFormImageCropHandlers = NonNullable<
  NonNullable<RecipeFormPageProps['imageCrop']>['movePanHandlers']
>;

const toQuantity = (value: number | string | null): number | null => {
  if (value === null) {
    return null;
  }
  return typeof value === 'number' ? value : Number(value);
};

/**
 * App-side host for the design system's RecipeFormPage (#124, B3a): this
 * component owns everything the B2 audit leaves in the app — the form state,
 * the tags query, image processing and upload, the AI description/image calls,
 * parent-version diffing, and building the RecipeInput — and renders the DS
 * page with the `image` data prop (B7 T3, eciperay#554: the DS RecipeImageView
 * renders the preview and action row from data; the picker invocation and the
 * pending-selection crop flow stay app-side in this host, per the #124
 * contract) and the sortable lists in its render slots (the drag lists stay
 * app-side). The screens wrap this host in the DS shell pages (EditRecipePage /
 * EditVersionPage / ManualEntryPage).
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

export const RecipeForm = ({
  initial,
  recipeId,
  parentVersion,
  submitLabel,
  onSubmit,
}: Props) => {
  const {i18n} = useLingui();
  const {session} = useAuth();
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
  // the DS form page's `tips` data prop (#1056, adopted in #813); the
  // host keeps the rows as plain strings and the list rides
  // buildInput's normal save path. Array order is display order.
  const [tips, setTips] = useState<string[]>(initial.tips ?? []);
  const [pendingImage, setPendingImage] = useState<PendingRecipeImage | null>(
    null,
  );
  // Crop step (#406): a picked asset becomes the pending selection
  // first. The user can crop it, use it as-is (skip), or discard it;
  // only then does the (possibly cropped) image flow into
  // processImage. A selection still pending blocks submit so it is
  // never silently dropped on save. This flow lived in the retired
  // RecipeImageField component; with the `image` data prop adoption
  // (B7 T3, #554) the DS view renders only the applied image, so the
  // pending flow's state is host-side here (the #124 contract); the
  // DS page renders the pending / crop dialogs from the
  // `pendingImage` / `imageCrop` data props (#1056, adopted in #813).
  const [pendingAsset, setPendingAsset] = useState<Asset | null>(null);
  const [cropOpen, setCropOpen] = useState(false);
  const [cropRect, setCropRect] = useState<CropRect | null>(null);
  const [cropBusy, setCropBusy] = useState(false);
  const [cropError, setCropError] = useState<string | null>(null);
  // Picker launches are serialized (#446): react-native-image-picker
  // stores a single native callback, so a second launch while one is
  // pending can steal or drop the first result. The ref guards the
  // whole permission-check + launch flow.
  const pickerInFlightRef = useRef(false);
  const cropFrameSizeRef = useRef({width: 0, height: 0});
  const cropDragRef = useRef<{
    startRect: CropRect;
    mode: 'move' | 'resize';
  } | null>(null);
  // Latest crop state for the (stable) PanResponder callbacks below.
  const cropStateRef = useRef<{
    rect: CropRect | null;
    width: number;
    height: number;
  }>({rect: null, width: 0, height: 0});
  // Whether the crop overlay is open, readable at picker-result time:
  // an async pick captures the cropOpen of the render that launched
  // it, which can be stale by the time its result arrives (#446).
  const cropOpenRef = useRef(false);
  const [previewUri, setPreviewUri] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [imageError, setImageError] = useState<string | null>(null);
  const [imageUploading, setImageUploading] = useState(false);
  const [imageGenerating, setImageGenerating] = useState(false);
  const [imageCacheKey, setImageCacheKey] = useState(0);
  const [descriptionGenerating, setDescriptionGenerating] = useState(false);
  const [descriptionError, setDescriptionError] = useState<string | null>(null);
  // Ingredient linking (#643 tranche 2c): the walk-through modal's
  // current step (null = closed) and the AI proposal call's state.
  // Links live on the instruction rows (ingredientReferences), so
  // they persist through buildInput's normal save path.
  const [linkingStepIndex, setLinkingStepIndex] = useState<number | null>(
    null,
  );
  const [aiLinking, setAiLinking] = useState(false);
  const [aiLinkError, setAiLinkError] = useState<string | null>(null);
  // #1081 tranche 2b: the collective references the last AI linking
  // suggestion resolved, shown below the form so the author sees
  // what each collective expanded to. Replaced on every suggestion
  // run — a run that resolved none clears it.
  const [aiResolvedCollectives, setAiResolvedCollectives] = useState<
    ResolvedCollectiveDisplay[]
  >([]);

  // The tags query lived in the TagPicker container before the
  // split; the DS page takes the options as view-models, so the
  // query moves here with the rest of the form's data.
  const {data: tags = [], isLoading: isLoadingTags} = useQuery({
    queryKey: queryKeys.tags(),
    queryFn: () => eciperay.tags.list(),
  });
  const tagOptions = useMemo(
    () => tags.map(tag => ({value: tag.id, label: tag.name})),
    [tags],
  );

  const clearPendingImage = () => {
    setPreviewUri(current => {
      if (current) {
        void deleteImagePreviewFile(current);
      }
      return null;
    });
    setPendingImage(null);
  };

  const reportReadError = (error_: unknown) => {
    setImageError(
      // The known missing-data failure resolves through the catalog
      // instead of its English message; unrelated errors keep theirs.
      isRecipeImageReadError(error_)
        ? i18n._({
            id: 'recipeForm.readImageError',
            message: 'Failed to read image',
          })
        : error_ instanceof Error
          ? error_.message
          : i18n._({
              id: 'recipeForm.readImageError',
              message: 'Failed to read image',
            }),
    );
  };

  const pendingWidth = pendingAsset?.width ?? 0;
  const pendingHeight = pendingAsset?.height ?? 0;
  const canCrop = pendingWidth > 0 && pendingHeight > 0;
  const effectiveCropRect =
    cropRect ?? (canCrop ? defaultCropRect(pendingWidth, pendingHeight) : null);

  const clearPendingSelection = () => {
    setPendingAsset(null);
    setCropOpen(false);
    setCropRect(null);
    setCropError(null);
    setCropBusy(false);
  };

  /** Deliver an asset through the existing picked-image flow. */
  const deliverAsset = async (asset: Asset) => {
    const {uri} = asset;
    if (!uri) {
      return;
    }
    try {
      const image = recipeImageFromAsset(asset);
      await processImage(image, uri);
    } catch (error_) {
      /* istanbul ignore next -- the asset was already validated by recipeImageFromAsset at pick time (handleResult returns early on failure), so re-validating the same asset here cannot throw */
      reportReadError(error_);
    }
  };

  /** Skip: hand the original, uncropped asset to the upload flow. */
  const acceptPendingImage = () => {
    /* istanbul ignore next -- the pending-image panel only renders for a pending asset, and handleResult only sets one for an asset with a uri, so the uri is always present here */
    if (!pendingAsset?.uri) {
      return;
    }
    const asset = pendingAsset;
    clearPendingSelection();
    void deliverAsset(asset);
  };

  const openCrop = () => {
    /* istanbul ignore next -- the Crop image button is only rendered when canCrop is true */
    if (!canCrop) {
      return;
    }
    setCropRect(defaultCropRect(pendingWidth, pendingHeight));
    setCropError(null);
    setCropOpen(true);
  };

  /** Cancel inside the crop overlay also passes the original asset through. */
  const cancelCrop = () => {
    acceptPendingImage();
  };

  const applyCrop = async () => {
    /* istanbul ignore next -- the crop overlay only opens via openCrop, which requires a pending asset with a uri and canCrop (so effectiveCropRect is non-null) */
    if (!pendingAsset?.uri || !effectiveCropRect) {
      return;
    }
    setCropBusy(true);
    setCropError(null);
    try {
      const sourceType =
        pendingAsset.type === 'image/jpg'
          ? 'image/jpeg'
          : (pendingAsset.type ?? 'image/jpeg');
      const cropped = await cropPickedImage(
        pendingAsset.uri,
        effectiveCropRect,
        sourceType,
      );
      const asset: Asset = {
        uri: cropped.uri,
        base64: cropped.base64,
        type: cropped.contentType,
      };
      clearPendingSelection();
      await deliverAsset(asset);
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

  const nudgeCrop = (deltaX: number, deltaY: number, resize = false) => {
    /* istanbul ignore next -- the nudge controls only render inside the crop overlay, which requires canCrop and a non-null effectiveCropRect */
    if (!effectiveCropRect || !canCrop) {
      return;
    }
    setCropRect(
      resize
        ? resizeCropRect(
            effectiveCropRect,
            deltaX,
            deltaY,
            pendingWidth,
            pendingHeight,
          )
        : moveCropRect(
            effectiveCropRect,
            deltaX,
            deltaY,
            pendingWidth,
            pendingHeight,
          ),
    );
  };

  // Keep the ref the PanResponder callbacks read in sync after commit —
  // never write refs during render (a discarded render could leak a
  // value that was never committed).
  useLayoutEffect(() => {
    cropStateRef.current = {
      rect: effectiveCropRect,
      width: pendingWidth,
      height: pendingHeight,
    };
    cropOpenRef.current = cropOpen;
  });

  const makeCropPanResponder = (mode: 'move' | 'resize') =>
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: () => {
        const {rect} = cropStateRef.current;
        /* istanbul ignore else -- the crop overlay only opens once a crop rect exists, so a grant always has one */
        if (rect) {
          cropDragRef.current = {startRect: rect, mode};
        }
      },
      onPanResponderMove: (_event, gesture) => {
        const drag = cropDragRef.current;
        const frame = cropFrameSizeRef.current;
        const {width, height} = cropStateRef.current;
        if (!drag || frame.width === 0 || width === 0 || height === 0) {
          return;
        }
        const scaleX = width / frame.width;
        const scaleY = height / frame.height;
        setCropRect(
          drag.mode === 'move'
            ? moveCropRect(
                drag.startRect,
                gesture.dx * scaleX,
                gesture.dy * scaleY,
                width,
                height,
              )
            : resizeCropRect(
                drag.startRect,
                gesture.dx * scaleX,
                gesture.dy * scaleY,
                width,
                height,
              ),
        );
      },
      onPanResponderRelease: () => {
        cropDragRef.current = null;
      },
      onPanResponderTerminate: () => {
        cropDragRef.current = null;
      },
    });

  const movePanResponder = useRef(makeCropPanResponder('move')).current;
  const resizePanResponder = useRef(makeCropPanResponder('resize')).current;

  const handleResult = async (result: ImagePickerResponse) => {
    // While the crop overlay is open, a new pick must not replace the
    // pending asset or close the overlay before the user decides on
    // the crop (#446). Read the ref, not the state: this result can
    // arrive after a later pick has already opened the overlay, and
    // the closure's cropOpen is the stale value from the render that
    // launched this pick.
    if (result.didCancel || cropOpenRef.current) {
      return;
    }
    if (result.errorCode) {
      // The picker's errorMessage is debug-only diagnostics, never
      // user-facing copy: select the catalog message from errorCode.
      setImageError(
        result.errorCode === 'camera_unavailable'
          ? i18n._({
              id: 'recipeForm.cameraUnavailable',
              message: 'Camera is unavailable on this device',
            })
          : i18n._({
              id: 'recipeForm.readImageError',
              message: 'Failed to read image',
            }),
      );
      return;
    }
    const asset = result.assets?.[0];
    if (!asset?.uri) {
      return;
    }
    try {
      // Validate eagerly so unreadable assets fail at pick time,
      // exactly as before; the validated payload is rebuilt when the
      // pending image is used or cropped.
      recipeImageFromAsset(asset);
    } catch (error_) {
      reportReadError(error_);
      return;
    }
    setPendingAsset(asset);
    setCropRect(null);
    setCropError(null);
    setCropOpen(false);
  };

  const handlePick = async () => {
    if (pickerInFlightRef.current) {
      return;
    }
    pickerInFlightRef.current = true;
    try {
      const confirmed = await confirmPhotoLibraryAccess();
      if (!confirmed) {
        return;
      }
      await handleResult(
        await launchImageLibrary({mediaType: 'photo', includeBase64: true}),
      );
    } catch (error_) {
      reportReadError(error_);
    } finally {
      pickerInFlightRef.current = false;
    }
  };

  const handleTakePhoto = async () => {
    if (pickerInFlightRef.current) {
      return;
    }
    pickerInFlightRef.current = true;
    try {
      const granted = await ensureCameraPermission();
      if (!granted) {
        return;
      }
      await handleResult(
        await launchCamera({mediaType: 'photo', includeBase64: true}),
      );
    } catch (error_) {
      reportReadError(error_);
    } finally {
      pickerInFlightRef.current = false;
    }
  };

  const processImage = async (image: PendingRecipeImage, preview: string) => {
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

    if (recipeId) {
      setImageUploading(true);
      setPreviewUri(preview);
      try {
        const uploadedUrl = stripImageCacheKey(
          await uploadRecipeImageFromBase64(
            supabase,
            image.base64,
            image.contentType,
            {userId, recipeId},
          ),
        );
        void deleteImagePreviewFile(preview);
        setPreviewUri(null);
        setPendingImage(null);
        setImageUrl(uploadedUrl);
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
    setPendingImage(image);
    setPreviewUri(preview);
  };

  const handleGenerateDescription = async () => {
    const trimmedTitle = title.trim();
    /* istanbul ignore next 3 -- generate button is disabled when title is empty */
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
    /* istanbul ignore next 3 -- generate button is disabled when title is empty */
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
      const image: PendingRecipeImage = {base64: imageBase64, contentType};
      const preview = await writeBase64ImagePreview(imageBase64, contentType);
      await processImage(image, preview);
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
    /* istanbul ignore next -- the toggle is only invoked from a rendered instruction row, whose key always matches a current instruction */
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
    /* istanbul ignore next -- the Suggest links button is only rendered when recipeId is set */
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
          // #1081 final tranche: the proposed reworded text per
          // step, shown alongside each resolution. Accepting the
          // proposal (above) is what applies it to the form.
          proposal.rewordedSteps,
        ),
      );
      // #1083: surface proposed repairs (and a repair-failure notice)
      // through the linking message slot.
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

  const buildInput = (): RecipeInput => ({
    title,
    description: description || null,
    servings: Number(servings),
    prepTimeMin: prepTimeMin === '' ? null : Number(prepTimeMin),
    cookTimeMin: cookTimeMin === '' ? null : Number(cookTimeMin),
    // Total time (#899) has no form field; carry the stored value
    // through so editing another field never erases it.
    totalTimeMin: initial.totalTimeMin ?? null,
    /* istanbul ignore next -- saving is blocked while an image is pending (the form errors until it is used, cropped, or discarded), so the pending arm cannot be taken at submit */
    imageUrl: pendingImage ? null : stripImageCacheKey(imageUrl) || null,
    sourceUrl: sourceUrl || null,
    // Blank rows are editing scaffolding, never content: the server
    // normalizes the same way (trim + drop blanks) on every save path.
    tips: tips.map(tip => tip.trim()).filter(tip => tip.length > 0),
    ingredients: toRecipeInputIngredients(
        sortFormIngredientsByInstructionUse(ingredients, instructions).map(
          ingredient => ({
            ...ingredient,
            quantity: toQuantity(ingredient.quantity),
          }),
        ),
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
    pendingImage,
  ]);

  // The diff crosses to the DS page as presentation data: which
  // fields changed (the page field names — imageUrl is the image
  // section's "image") and the pre-formatted parent-value hint for
  // each changed field's revert affordance.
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
        setTitle(String(value ?? ''));
        break;
      }
      case 'description': {
        setDescription(String(value ?? ''));
        break;
      }
      case 'servings': {
        setServings(String(value ?? 1));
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
    /* istanbul ignore next -- revert actions only render for fields with a revert label, which are only computed when a parent version exists */
    if (!parentVersion) {
      return;
    }
    revertScalar(parentVersion, field === 'image' ? 'imageUrl' : field);
  };

  const handleSubmit = async () => {
    // Guard the save (Option 1 on #446): a selected image that is still
    // pending in the host's picker flow would otherwise be silently
    // dropped.
    if (pendingAsset) {
      setError(
        i18n._({
          id: 'recipeForm.pendingImageSaveError',
          message: 'Use, crop, or discard the selected image before saving.',
        }),
      );
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await onSubmit(buildInput(), pendingImage ?? undefined);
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
    previewUri ??
    (imageUrl && imageCacheKey > 0
      ? withImageCacheKey(imageUrl, imageCacheKey)
      : imageUrl);

  // Ingredient linking (#643 tranche 2c): the linking section and
  // its walk-through render through the DS form page's
  // `ingredientLinks` / `ingredientLinking` data props (#1056,
  // adopted in #813); the host keeps the link data and walk state.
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
      : /* istanbul ignore next -- the linking walk-through only opens for an existing step index */ (stepInstructions[linkingStepIndex] ?? null);
  const linkedIngredientNames = (instruction: FormInstructionRow): string[] =>
    (instruction.ingredientReferences ?? [])
      .map(
        id =>
          ingredients.find(
            ingredient => formIngredientLinkId(ingredient) === id,
          )?.name,
      )
      .filter((name): name is string => Boolean(name?.trim()));

  return (
    <>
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
                message: 'Ingredients changed from parent version ({summary})',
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
                message: 'Instructions changed from parent version ({summary})',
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
          onPickImageRequest: () => {
            void handlePick();
          },
          onTakePhotoRequest: () => {
            void handleTakePhoto();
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
          // Auto-sort (#643 amendment): rows display in first-use
          // order, matching the order buildInput saves.
          rows: sortFormIngredientsByInstructionUse(
            ingredients,
            instructions,
          ).map(ingredient => ({
            key: ingredient.key,
            quantity:
              ingredient.quantity === null ? '' : String(ingredient.quantity),
            unit: ingredient.unit ?? '',
            name: ingredient.name,
            // Group heading rows (#896) cross with their kind; the
            // DS list renders them as group headers.
            kind:
                  ingredient.kind === 'recipe'
                    ? 'ingredient'
                    : (ingredient.kind ?? 'ingredient'),
          })),
          onFieldChange: (rowKey, field, value) => {
            const index = ingredients.findIndex(row => row.key === rowKey);
            /* istanbul ignore next -- onFieldChange is only invoked from a rendered ingredient row, whose key always matches a current ingredient */
            if (index === -1) {
              return;
            }
            // Preserve the retired host row's fold: an emptied quantity
            // or unit crosses to the form state as null, never "".
            updateIngredient(
              index,
              field,
              value === '' && field !== 'name' ? null : value,
            );
          },
          onRemove: rowKey => {
            const removed = ingredients.find(row => row.key === rowKey);
            setIngredients(prev => prev.filter(row => row.key !== rowKey));
            /* istanbul ignore else -- the DS list only removes rows it rendered, so the row always exists */
            if (removed) {
              // A removed ingredient's links go with it — a reference
              // to a row that no longer exists would dangle (#643).
              setInstructions(prev =>
                withoutIngredientReference(prev, formIngredientLinkId(removed)),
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
          // DS 14 renders the list itself from this data prop (#683).
          // No renderDragHandle is passed on native: ingredient
          // drag-reordering is removed (#643 amendment) — the list
          // auto-sorts by first use in the instructions.
        }}
        instructions={{
          rows: instructions.map(instruction => ({
            key: instruction.key,
            body: instruction.body,
            // Section heading rows (#896) cross with their kind and
            // step rows with their title; the DS list renders
            // headings as section headers and titles above bodies.
            kind: instruction.kind ?? 'step',
            title: instruction.title ?? null,
          })),
          onBodyChange: (rowKey, value) => {
            const index = instructions.findIndex(row => row.key === rowKey);
            /* istanbul ignore else -- the DS list only edits rows it rendered, so the row always exists */
            if (index !== -1) {
              updateInstruction(index, value);
            }
          },
          onTitleChange: (rowKey, value) => {
            const index = instructions.findIndex(row => row.key === rowKey);
            /* istanbul ignore else -- the DS list only edits rows it rendered, so the row always exists */
            if (index !== -1) {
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
        }}
        tips={{
          // The host's tip rows are plain strings; the DS editor keys
          // rows, so the row key is the row's current index and the
          // intents fold back onto that index.
          rows: tips.map((tip, index) => ({
            key: String(index),
            text: tip,
          })),
          onTextChange: (rowKey, value) => {
            updateTip(Number(rowKey), value);
          },
          onRemove: rowKey => {
            const index = Number(rowKey);
            setTips(prev => prev.filter((_, i) => i !== index));
          },
          // The host caps the list at 10 tips (#635): at the cap the
          // add action is not offered (the DS editor has no disabled
          // add state).
          ...(tips.length >= 10
            ? {}
            : {
                onAdd: () => {
                  setTips(prev => [...prev, '']);
                },
              }),
        }}
        pendingImage={
          pendingAsset?.uri && !cropOpen
            ? {
                imageUri: pendingAsset.uri,
                onUse: acceptPendingImage,
                // The app only offers crop once the picker asset's
                // dimensions are known (canCrop), so crop rectangles
                // are always in real pixels.
                ...(canCrop ? {onCrop: openCrop} : {}),
                onDiscard: clearPendingSelection,
              }
            : null
        }
        imageCrop={
          cropOpen && pendingAsset?.uri && effectiveCropRect
            ? {
                imageUri: pendingAsset.uri,
                imageWidth: pendingWidth,
                imageHeight: pendingHeight,
                cropRect: effectiveCropRect,
                error: cropError,
                isBusy: cropBusy,
                movePanHandlers: movePanResponder.panHandlers as unknown as RecipeFormImageCropHandlers,
                resizePanHandlers: resizePanResponder.panHandlers as unknown as RecipeFormImageCropHandlers,
                onFrameLayout: e => {
                  cropFrameSizeRef.current = {
                    width: e.nativeEvent.layout.width,
                    height: e.nativeEvent.layout.height,
                  };
                },
                onNudge: direction => {
                  if (direction === 'left') {
                    nudgeCrop(-Math.round(pendingWidth * 0.05), 0);
                  } else if (direction === 'right') {
                    nudgeCrop(Math.round(pendingWidth * 0.05), 0);
                  } else if (direction === 'up') {
                    nudgeCrop(0, -Math.round(pendingHeight * 0.05));
                  } else {
                    nudgeCrop(0, Math.round(pendingHeight * 0.05));
                  }
                },
                onGrow: () => {
                  nudgeCrop(
                    Math.round(pendingWidth * 0.05),
                    Math.round(pendingHeight * 0.05),
                    true,
                  );
                },
                onShrink: () => {
                  nudgeCrop(
                    -Math.round(pendingWidth * 0.05),
                    -Math.round(pendingHeight * 0.05),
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
                // One summary per STEP row (#896): heading rows are
                // sections, not steps, and carry no links.
                steps: stepInstructions.map(instruction => ({
                  key: instruction.key,
                  linkedIngredientNames:
                    linkedIngredientNames(instruction),
                })),
                unreferencedIngredientNames: unreferencedIngredients.map(
                  ingredient => ingredient.name.trim(),
                ),
                error: aiLinkError,
                canLink:
                  namedIngredients.length > 0 && stepInstructions.length > 0,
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
                      linkingInstruction.ingredientReferences ?? []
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
    {/* #1081 tranche 2b: what the last AI linking suggestion
        resolved, host-rendered below the DS form page (the page's
        ingredientLinks contract has no slot for resolutions).
        Empty when no suggestion resolved a collective. */}
    {aiResolvedCollectives.length > 0 && (
      <View accessibilityLabel="Resolved collective references">
        <Text>
          {i18n._({
            id: 'recipeForm.resolvedCollectivesHeading',
            message: 'Resolved collective references',
          })}
        </Text>
        {aiResolvedCollectives.map(display => (
          <React.Fragment key={`${display.instructionId}-${display.term}`}>
            <Text>{formatResolvedCollectiveDisplay(display)}</Text>
            {formatRewordedStepDisplay(display) && (
              <Text>{formatRewordedStepDisplay(display)}</Text>
            )}
          </React.Fragment>
        ))}
      </View>
    )}
    </>
  );
};
