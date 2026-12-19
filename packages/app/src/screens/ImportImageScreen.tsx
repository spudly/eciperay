import {
  classifyRecipeImportFailure,
  ImportImagePage,
  isDuplicateRecipeError,
  useAnalytics,
} from '@eciperay/client';
import {useLingui} from '@lingui/react';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {useEffect, useRef, useState} from 'react';
import {Alert} from 'react-native';

import ReactNativeBlobUtil from 'react-native-blob-util';
import {launchCamera, launchImageLibrary} from 'react-native-image-picker';

import {eciperay} from '../lib/api';
import {
  confirmPhotoLibraryAccess,
  ensureCameraPermission,
} from '../lib/androidPermissions';
import type {AddStackParamList} from '../navigation/types';

type Props = NativeStackScreenProps<AddStackParamList, 'ImportImage'>;

type PickSource = 'camera' | 'library';

export const ImportImageScreen = ({navigation, route}: Props) => {
  const {i18n} = useLingui();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Capture that already drew the duplicate warning (#296), retained so
  // the user can still create a second copy of THIS capture — but only
  // via the separately labeled "Import anyway" action below. "Take
  // Photo" / "Choose from Library" always start a NEW pick: pressing
  // "Take Photo" after a warning must open the camera, never silently
  // resubmit the previous capture as a duplicate the user didn't ask for.
  const [duplicateWarnedCapture, setDuplicateWarnedCapture] = useState<
    string | null
  >(null);
  const analytics = useAnalytics();
  // The shared image (#749) is auto-imported once per mount: the guard
  // keeps a re-render from re-reading and re-submitting the same file.
  const sharedImportStartedRef = useRef(false);

  const submitImage = async (base64: string, allowDuplicate: boolean) => {
    const recipe = await eciperay.import.importImage(base64, {allowDuplicate});
    analytics.track('recipe_imported', {recipe_id: recipe.id, source: 'image'});
    navigation.navigate('ImportReview', {recipeId: recipe.id});
  };

  const handleImportAnyway = async (warnedCapture: string) => {
    setLoading(true);
    setError(null);
    try {
      await submitImage(warnedCapture, true);
      // Only a successful override consumes the retained capture: if the
      // import fails, the "Import anyway" action must stay available for
      // this capture — a camera capture may not be re-creatable.
      setDuplicateWarnedCapture(null);
    } catch (error_) {
      analytics.track('recipe_import_failed', {
        source: 'image',
        failure_kind: classifyRecipeImportFailure(error_),
      });
      const message = error_ instanceof Error ? error_.message : i18n._({id: 'import.failed', message: 'Import failed'});
      setError(message);
      Alert.alert(i18n._({id: 'import.failed', message: 'Import failed'}), message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const sharedImagePaths = route.params?.sharedImagePaths;
    if (!sharedImagePaths || sharedImagePaths.length === 0) {
      return;
    }
    if (sharedImportStartedRef.current) {
      return;
    }
    sharedImportStartedRef.current = true;

    // The import pipeline takes one image per import, so a multi-image
    // share imports the first image only; chaining the rest is a
    // follow-up (#749 tranche 1 scope).
    const firstPath = sharedImagePaths[0].replace(/^file:\/\//, '');
    let cancelled = false;
    setLoading(true);
    setError(null);
    void (async () => {
      let sharedBase64: string | null = null;
      try {
        sharedBase64 = await ReactNativeBlobUtil.fs.readFile(
          firstPath,
          'base64',
        );
        if (cancelled) {
          return;
        }
        await submitImage(sharedBase64, false);
      } catch (error_) {
        if (cancelled) {
          return;
        }
        const message = error_ instanceof Error ? error_.message : i18n._({id: 'import.failed', message: 'Import failed'});
        setError(message);
        if (isDuplicateRecipeError(error_) && sharedBase64 !== null) {
          // Same duplicate handling as the picker path: retain the
          // capture so "Import anyway" resubmits it with the override,
          // and show the warning inline rather than as a failure alert.
          setDuplicateWarnedCapture(sharedBase64);
          return;
        }
        analytics.track('recipe_import_failed', {
          source: 'image',
          failure_kind: classifyRecipeImportFailure(error_),
        });
        Alert.alert(i18n._({id: 'import.failed', message: 'Import failed'}), message);
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
    // submitImage is re-created per render; the started-ref guard above
    // is what makes this run exactly once, so it stays out of the deps.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [route.params?.sharedImagePaths, i18n]);

  const handlePick = async (source: PickSource) => {
    // A retained warned capture is discarded only once a replacement
    // image is actually selected below: cancelling the picker or being
    // denied permission must not strand the user without the
    // "Import anyway" retry for the capture they already warned on.
    if (source === 'camera') {
      const granted = await ensureCameraPermission();
      if (!granted) {
        return;
      }
    } else {
      const confirmed = await confirmPhotoLibraryAccess();
      if (!confirmed) {
        return;
      }
    }

    setLoading(true);
    let pickedBase64: string | null = null;
    try {
      const result =
        source === 'camera'
          ? await launchCamera({mediaType: 'photo', includeBase64: true})
          : await launchImageLibrary({mediaType: 'photo', includeBase64: true});

      if (result.didCancel) {
        return;
      }

      const asset = result.assets?.[0];
      if (!asset) {
        return;
      }

      // A replacement image has actually been selected, so the retained
      // warned capture is superseded (if this new import itself warns,
      // the catch below retains the NEW capture instead) and any prior
      // notice — in particular the duplicate warning that explains the
      // retained capture's "Import anyway" action — is cleared only
      // now: clearing it before the picker returned would leave that
      // action visible without its warning after a cancellation.
      setError(null);
      setDuplicateWarnedCapture(null);
      pickedBase64 = asset.base64 ?? '';
      await submitImage(pickedBase64, false);
    } catch (error_) {
      const message = error_ instanceof Error ? error_.message : i18n._({id: 'import.failed', message: 'Import failed'});
      setError(message);
      if (isDuplicateRecipeError(error_) && pickedBase64 !== null) {
        setDuplicateWarnedCapture(pickedBase64);
        // The warning is not a failure: show it inline via the page's
        // error notice (the "Import anyway" action below resubmits this
        // capture), rather than the failure alert.
        return;
      }
      analytics.track('recipe_import_failed', {
        source: 'image',
        failure_kind: classifyRecipeImportFailure(error_),
      });
      Alert.alert(i18n._({id: 'import.failed', message: 'Import failed'}), message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <ImportImagePage
      loading={loading}
      error={error}
      onPickCamera={() => {
        void handlePick('camera');
      }}
      onPickLibrary={() => {
        void handlePick('library');
      }}
      {...(duplicateWarnedCapture !== null
        ? {
            // The page's own duplicate-override action (@spudly/ui
            // 6.x): rendered only while a warned capture is
            // retained, and resubmits THAT capture with the
            // override — the separately labeled action this flow
            // always kept distinct from the pick actions (#296).
            onImportAnyway: () => {
              void handleImportAnyway(duplicateWarnedCapture);
            },
          }
        : {})}
    />
  );
};
