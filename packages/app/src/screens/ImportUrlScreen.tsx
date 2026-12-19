import {
  classifyRecipeImportFailure,
  ImportUrlPage,
  isDuplicateRecipeError,
  isNetworkError,
  useAnalytics,
} from '@eciperay/client';
import {useLingui} from '@lingui/react';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {useState} from 'react';

import {eciperay} from '../lib/api';
import type {AddStackParamList} from '../navigation/types';

type Props = NativeStackScreenProps<AddStackParamList, 'ImportUrl'>;

export const ImportUrlScreen = ({navigation, route}: Props) => {
  const {i18n} = useLingui();
  // A URL shared into the app (#749) pre-loads the field; the user can
  // still edit it before submitting, exactly like a typed URL.
  const [url, setUrl] = useState(route.params?.sharedUrl ?? '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // URL that already drew the duplicate warning (#296): submitting the
  // same URL again means "import anyway" and creates a second copy.
  const [duplicateWarnedUrl, setDuplicateWarnedUrl] = useState<string | null>(
    null,
  );
  const analytics = useAnalytics();

  const handleImport = async () => {
    /* istanbul ignore next -- import button disabled when URL is empty */
    if (!url.trim()) {
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const recipe = await eciperay.import.importUrl(url, {
        allowDuplicate: duplicateWarnedUrl === url,
      });
      analytics.track('recipe_imported', {recipe_id: recipe.id, source: 'url'});
      navigation.navigate('ImportReview', {recipeId: recipe.id});
    } catch (error_) {
      if (isDuplicateRecipeError(error_)) {
        setDuplicateWarnedUrl(url);
      } else {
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
    <ImportUrlPage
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
