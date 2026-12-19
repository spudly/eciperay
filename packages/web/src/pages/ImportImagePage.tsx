import {
  classifyRecipeImportFailure,
  ImportImagePage as ImportImagePageView,
  isDuplicateRecipeError,
  useAnalytics,
} from '@eciperay/client';
import {useLingui} from '@lingui/react';
import {useRef, useState} from 'react';
import {useNavigate} from 'react-router-dom';

import {eciperay} from '../lib/api.js';

const readFileAsBase64 = (file: File, failureMessage: string): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      const base64 = result.split(',')[1] ?? '';
      resolve(base64);
    };
    reader.onerror = () => {
      reject(new Error(failureMessage));
    };
    reader.readAsDataURL(file);
  });

export const ImportImagePage = () => {
  const {i18n} = useLingui();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();
  const analytics = useAnalytics();
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const libraryInputRef = useRef<HTMLInputElement>(null);
  // Image payload that already drew the duplicate warning (#296): picking
  // the same image again means "import anyway" and creates a second copy.
  const duplicateWarnedImageRef = useRef<string | null>(null);

  const handleFile = async (file: File) => {
    setLoading(true);
    setError(null);
    let base64: string | null = null;
    try {
      base64 = await readFileAsBase64(
        file,
        i18n._({
          id: 'importImage.readFileFailed',
          message: 'Failed to read file',
        }),
      );
      const recipe = await eciperay.import.importImage(base64, {
        allowDuplicate: duplicateWarnedImageRef.current === base64,
      });
      analytics.track('recipe_imported', {
        recipe_id: recipe.id,
        source: 'image',
      });
      void navigate(`/import/review/${recipe.id}`);
    } catch (error_) {
      if (base64 !== null && isDuplicateRecipeError(error_)) {
        duplicateWarnedImageRef.current = base64;
      } else {
        analytics.track('recipe_import_failed', {
          source: 'image',
          failure_kind: classifyRecipeImportFailure(error_),
        });
      }
      setError(error_ instanceof Error ? error_.message : i18n._({id: 'import.failed', message: 'Import failed'}));
    } finally {
      setLoading(false);
    }
  };

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (file) {
      void handleFile(file);
    }
  };

  return (
    <>
      <ImportImagePageView
        loading={loading}
        error={error}
        onPickCamera={() => {
          cameraInputRef.current?.click();
        }}
        onPickLibrary={() => {
          libraryInputRef.current?.click();
        }}
      />
      {/* Hidden via the `hidden` attribute (the UA stylesheet's
          display: none) — the no-inline-style pattern for host file
          inputs (#815); the pick buttons above click them open. */}
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        aria-label={i18n._({
          id: 'importImage.takePhotoLabel',
          message: 'Take a photo of a recipe',
        })}
        hidden
        onChange={handleFileChange}
      />
      <input
        ref={libraryInputRef}
        type="file"
        accept="image/*"
        aria-label={i18n._({
          id: 'importImage.uploadLabel',
          message: 'Upload recipe image',
        })}
        hidden
        onChange={handleFileChange}
      />
    </>
  );
};
