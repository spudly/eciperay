import {
  classifyRecipeImportFailure,
  ImportTextPage as ImportTextPageView,
  isDuplicateRecipeError,
  useAnalytics,
} from '@eciperay/client';
import {useLingui} from '@lingui/react';
import {useState} from 'react';
import {useNavigate} from 'react-router-dom';

import {eciperay} from '../lib/api.js';

export const ImportTextPage = () => {
  const {i18n} = useLingui();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Optional source link for the pasted recipe (#1056), collected by
  // the host until the DS ImportTextPage renders the field itself.
  const [sourceUrl, setSourceUrl] = useState('');
  // Text that already drew the duplicate warning (#296): submitting the
  // same text again means "import anyway" and creates a second copy.
  const [duplicateWarnedText, setDuplicateWarnedText] = useState<string | null>(
    null,
  );
  const navigate = useNavigate();
  const analytics = useAnalytics();

  const handleImport = async (text: string) => {
    setLoading(true);
    setError(null);
    try {
      const trimmedSourceUrl = sourceUrl.trim();
      const recipe = await eciperay.import.importText(
        text,
        trimmedSourceUrl
          ? {
              allowDuplicate: duplicateWarnedText === text,
              sourceUrl: trimmedSourceUrl,
            }
          : {allowDuplicate: duplicateWarnedText === text},
      );
      analytics.track('recipe_imported', {
        recipe_id: recipe.id,
        source: 'text',
      });
      void navigate(`/import/review/${recipe.id}`);
    } catch (error_) {
      if (isDuplicateRecipeError(error_)) {
        setDuplicateWarnedText(text);
      } else {
        analytics.track('recipe_import_failed', {
          source: 'text',
          failure_kind: classifyRecipeImportFailure(error_),
        });
      }
      setError(error_ instanceof Error ? error_.message : i18n._({id: 'import.failed', message: 'Import failed'}));
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <label>
        Source URL (optional)
        <input
          type="url"
          value={sourceUrl}
          onChange={event => {
            setSourceUrl(event.target.value);
          }}
          placeholder="https://example.com/recipe"
        />
      </label>
      <ImportTextPageView
        loading={loading}
        error={error}
        onSubmit={text => {
          void handleImport(text);
        }}
      />
    </>
  );
};
