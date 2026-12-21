import {
  buildRecipePath,
  EditVersionPage as EditVersionShell,
  invalidateRecipeQueries,
  queryKeys,
  recipeVersionDetailToInput,
} from '@eciperay/client';
import {useLingui} from '@lingui/react';
import {
  QueryErrorResetBoundary,
  useQueryClient,
  useSuspenseQuery,
} from '@tanstack/react-query';
import {Suspense, useState} from 'react';
import type {ReactNode} from 'react';
import {useNavigate, useParams} from 'react-router-dom';
import type {RecipeVersionDetail, RecipeVersionInput} from '@eciperay/types';

import {QueryErrorBoundary} from '../components/QueryErrorBoundary.js';
import {RouteErrorView} from '../components/RouteErrorView.js';
import {eciperay} from '../lib/api.js';

import {RecipeFormHost} from './RecipeFormHost.js';

/**
 * The parent-version read (#1229 tranche 9): the parent query
 * depends on the loaded version (its id is the version's
 * `derivedFromVersionId`), so it cannot be a gated
 * `useSuspenseQuery` in the content component — it is restructured
 * as this conditionally rendered child, rendered only when the
 * loaded version carries a parent id, under its own suspense +
 * error boundary for the section (the CookingModeHost
 * VersionRecipeContent precedent).
 */
const ParentVersionContent = ({
  recipeId,
  parentVersionId,
  children,
}: {
  recipeId: string;
  parentVersionId: string;
  children: (parentVersion: RecipeVersionDetail) => ReactNode;
}) => {
  const {data: parentVersion} = useSuspenseQuery({
    queryKey: queryKeys.version(recipeId, parentVersionId),
    queryFn: () => eciperay.versions.get(recipeId, parentVersionId),
  });

  return <>{children(parentVersion)}</>;
};

type EditVersionContentProps = {
  recipeId: string;
  versionId: string;
};

/**
 * The edit version section (#1229 tranche 9): the version read,
 * converted to `useSuspenseQuery`. The old `enabled: recipeId &&
 * versionId` gate is restructured, not swapped: the host renders
 * this content component only when the route carries both ids (a
 * conditionally rendered child), so the hook itself is ungated. A
 * failure throws to the section's QueryErrorBoundary in the host
 * instead of the old render-nothing-forever state. The submit
 * handler and the edit-name state stay in this component
 * (interactive state does not convert); the dependent
 * parent-version read is a conditionally rendered child of its own
 * (see ParentVersionContent).
 */
const EditVersionContent = ({recipeId, versionId}: EditVersionContentProps) => {
  const {i18n} = useLingui();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const {data: version} = useSuspenseQuery({
    queryKey: queryKeys.version(recipeId, versionId),
    queryFn: () => eciperay.versions.get(recipeId, versionId),
  });

  // #610 named edits (DS #964): the shell's edit-name field is
  // controlled here; null means untouched, so the field shows the
  // draft's existing summary until the user edits it.
  const [editName, setEditName] = useState<string | null>(null);
  const editNameValue = editName ?? version.changeSummary ?? '';

  const handleSubmit = async (input: RecipeVersionInput) => {
    const trimmed = editNameValue.trim();
    await eciperay.versions.put(recipeId, versionId, {
      ...input,
      changeSummary: trimmed.length > 0 ? trimmed : null,
    });
    await invalidateRecipeQueries(queryClient, recipeId, versionId);
    void navigate(`${buildRecipePath({id: recipeId})}?versionId=${versionId}`);
  };

  const renderShell = (parentVersion: RecipeVersionDetail | undefined) => (
    <EditVersionShell
      versionNumber={version.versionNumber}
      changeSummary={version.changeSummary}
      showImportBanner={
        version.createdVia === 'import_review' && parentVersion !== undefined
      }
      parentVersionNumber={parentVersion?.versionNumber}
      notEditable={!version.isEditable}
      backHref={buildRecipePath({id: recipeId})}
      editName={editNameValue}
      onEditNameChange={setEditName}
    >
      <RecipeFormHost
        initial={recipeVersionDetailToInput(version)}
        recipeId={recipeId}
        parentVersion={parentVersion}
        submitLabel={i18n._({
          id: 'recipeForm.submitSaveDraft',
          message: 'Save Draft',
        })}
        onSubmit={handleSubmit}
      />
    </EditVersionShell>
  );

  const parentVersionId = version.derivedFromVersionId ?? '';

  // The parent read runs only for a version derived from another
  // version: no parent id, no child — the shell renders straight
  // from the loaded version, as the old disabled query left it.
  if (parentVersionId.length === 0) {
    return renderShell(undefined);
  }

  return (
    <QueryErrorResetBoundary>
      {({reset}) => (
        <QueryErrorBoundary
          onReset={reset}
          fallback={retry => (
            <RouteErrorView
              isNotFound={false}
              action={{label: 'Try again', onPress: retry}}
            />
          )}
        >
          {/* The shell's banner and the form's diff UI both need
              the parent version, so this section's Suspense
              fallback renders nothing while the parent read is in
              flight (the version section above has already
              settled; only derived drafts pay this wait). */}
          <Suspense fallback={null}>
            <ParentVersionContent
              recipeId={recipeId}
              parentVersionId={parentVersionId}
            >
              {parentVersion => renderShell(parentVersion)}
            </ParentVersionContent>
          </Suspense>
        </QueryErrorBoundary>
      )}
    </QueryErrorResetBoundary>
  );
};

export const EditVersionPage = () => {
  const {recipeId = '', versionId = ''} = useParams();

  // No recipe or version id in the route: nothing can load, so
  // render nothing (the old disabled query's state) and the
  // suspense content below is rendered only with both ids (#1229
  // constraint: no gated suspense queries).
  if (recipeId.length === 0 || versionId.length === 0) {
    return null;
  }

  return (
    <QueryErrorResetBoundary>
      {({reset}) => (
        <QueryErrorBoundary
          onReset={reset}
          fallback={retry => (
            <RouteErrorView
              isNotFound={false}
              action={{label: 'Try again', onPress: retry}}
            />
          )}
        >
          {/* #667: the DS EditVersionPage shell needs the loaded
              version for its props and carries no `loading` prop,
              so the Suspense fallback renders nothing while the
              read is in flight, as the old loading gate did. */}
          <Suspense fallback={null}>
            <EditVersionContent recipeId={recipeId} versionId={versionId} />
          </Suspense>
        </QueryErrorBoundary>
      )}
    </QueryErrorResetBoundary>
  );
};
