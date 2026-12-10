import {
  AiSessionPage as AiSessionPageView,
  type AiSessionPageConfig,
  type AiSessionPageProps,
  type AiSessionPageSession,
} from '@spudly/ui';

export type {
  AiSessionPageConfig,
  AiSessionPageProps,
  AiSessionPageSession,
};

/**
 * AiSessionPage (#994, DS #1137 migration): the AI session page,
 * hosted in @eciperay/client (#1033, the shared package both hosts
 * already depend on) so web's AiSessionHost and native's
 * AiSessionFlow render this host module — imported from
 * @eciperay/client — instead of importing the page from @spudly/ui
 * directly.
 *
 * This host page follows the repo's established host pattern for
 * every other DS page (TagsPage, ConsentPreferencesPage, and the
 * #992 AddRecipeMenuPage migration): it delegates to the
 * DS-exported AiSessionPage view, passing the host-composed session
 * view-model and intents straight through. A full inlined copy is
 * not possible yet: @spudly/ui (17.0.0, and DS `main` alike)
 * exports pages only from its root, and the widgets and view this
 * page composes — BigFooterShell, Alert, BoxSkeleton,
 * TextSkeleton, ChatTranscript, Col, RecipePreviewView, Button,
 * ButtonRow, FormHeading, PreviewCard, SessionShell, and
 * TextAreaField — live at internal DS paths and are not package
 * exports, so only the DS page itself may compose them. Behavior
 * is exactly the DS page's. The full inlined copy can replace this
 * delegation unchanged once the DS exports the widgets from the
 * package root and this host bumps @spudly/ui.
 */
export function AiSessionPage(props: AiSessionPageProps) {
  return <AiSessionPageView {...props} />;
}
