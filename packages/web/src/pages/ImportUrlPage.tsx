import {
  classifyRecipeImportFailure,
  ImportUrlPage as ImportUrlPageView,
  isDuplicateRecipeError,
  isNetworkError,
  useAnalytics,
} from '@eciperay/client';
import {useLingui} from '@lingui/react';
import {useState} from 'react';
import {useNavigate} from 'react-router-dom';

import {eciperay} from '../lib/api.js';

export const ImportUrlPage = () => {
  const {i18n} = useLingui();
  const [url, setUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // URL that already drew the duplicate warning (#296): submitting the
  // same URL again means "import anyway" and creates a second copy.
  const [duplicateWarnedUrl, setDuplicateWarnedUrl] = useState<string | null>(
    null,
  );
  const navigate = useNavigate();
  const analytics = useAnalytics();

  const handleImport = async () => {
    /* c8 ignore next 3 -- the DS view disables Import and guards its Enter-submit on a blank URL or a pending import, so onSubmit cannot fire in either guarded state */
    if (!url.trim() || loading) {
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const recipe = await eciperay.import.importUrl(url, {
        allowDuplicate: duplicateWarnedUrl === url,
      });
      analytics.track('recipe_imported', {recipe_id: recipe.id, source: 'url'});
      void navigate(`/import/review/${recipe.id}`);
    } catch (error_) {
      if (isDuplicateRecipeError(error_)) {
        setDuplicateWarnedUrl(url);
      } else {
        // A duplicate warning is an interactive prompt, not a failed
        // import (#1341); every other failure is tracked.
        analytics.track('recipe_import_failed', {
          source: 'url',
          failure_kind: classifyRecipeImportFailure(error_),
          attempted_url: url,
        });
      }
      // A no-response failure carries only the raw request path in its
      // message (#1336) — never show that; explain what likely happened
      // and invite a retry instead.
      setError(
        isNetworkError(error_)
          ? i18n._({
              id: 'import.networkFailed',
              message:
                "I couldn't reach the server to import that recipe. It may have taken too long or the connection dropped — please check your connection and try again.",
            })
          : error_ instanceof Error
            ? error_.message
            : i18n._({id: 'import.failed', message: 'Import failed'}),
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <ImportUrlPageView
      url={url}
      onUrlChange={value => {
        setUrl(value);
        if (value !== duplicateWarnedUrl) {
          setDuplicateWarnedUrl(null);
        }
      }}
      loading={loading}
      error={error}
      onSubmit={() => {
        void handleImport();
      }}
    />
  );
};
