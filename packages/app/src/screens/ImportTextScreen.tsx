import {
  classifyRecipeImportFailure,
  ImportTextPage,
  isDuplicateRecipeError,
  useAnalytics,
} from '@eciperay/client';
import {useLingui} from '@lingui/react';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {useState} from 'react';
import {TextInput} from 'react-native';

import {eciperay} from '../lib/api';
import type {AddStackParamList} from '../navigation/types';

type Props = NativeStackScreenProps<AddStackParamList, 'ImportText'>;

export const ImportTextScreen = ({navigation, route}: Props) => {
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
      navigation.navigate('ImportReview', {recipeId: recipe.id});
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
      <TextInput
        accessibilityLabel="Source URL"
        placeholder="Source URL (optional)"
        value={sourceUrl}
        onChangeText={setSourceUrl}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="url"
      />
      <ImportTextPage
        // Text shared into the app (#749) pre-loads the page's field via
        // the DS page's initialText prop (DS #956).
        initialText={route.params?.sharedText}
        loading={loading}
        error={error}
        onSubmit={text => {
          void handleImport(text);
        }}
      />
    </>
  );
};
