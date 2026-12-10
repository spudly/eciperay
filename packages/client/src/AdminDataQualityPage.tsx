import {
  AdminDataQualityPage as AdminDataQualityPageView,
  type AdminDataQualityPageProps,
  type AdminDataQualityProvenance,
  type AdminDataQualityRow,
  type AdminDataQualityWarning,
} from '@spudly/ui';

// Only the types a host module actually consumes are re-exported
// here (AdminDataQualityHost and the story fixtures); the rest of
// the DS page's types stay importable from @spudly/ui directly.
// The published @spudly/ui (17.0.0) exports no
// AdminDataQualityPendingOperation type and its page props carry
// no initialPendingOperation / initialToastOperation seeding
// props (those exist only on design-system `main`, for the
// unreleased per-row busy/toast work) — this host copy targets
// the published surface, so neither is referenced here.
export type {
  AdminDataQualityPageProps,
  AdminDataQualityProvenance,
  AdminDataQualityRow,
  AdminDataQualityWarning,
};

/**
 * AdminDataQualityPage (#993, DS #1137 migration): the admin
 * data-quality queue, hosted in @eciperay/client (#1033, the shared
 * package both hosts already depend on) so web's
 * AdminDataQualityHost renders this host module — imported from
 * @eciperay/client — instead of importing the page from @spudly/ui
 * directly.
 *
 * This host page follows the repo's established pattern for DS
 * pages whose widgets are not package exports (see
 * AddRecipeMenuPage, #992): @spudly/ui exports pages only from
 * its root, and the DS AdminDataQualityPage's widgets and views
 * (BigFooterShell, AdminSectionNav, Badge, BoxSkeleton, Toast,
 * Button, Card, Col, EmptyState, LoadingScope, Row,
 * ScreenContainer, SelectField, Text, TextField, TextLink,
 * Thumbnail — design-system `main`
 * src/pages/eciperay/AdminDataQualityPage.tsx) live at internal
 * DS paths and only the DS page itself may compose them. So
 * this host copy delegates to the DS-exported
 * AdminDataQualityPage view, passing the host-composed rows,
 * admin nav, footer, and the five action callbacks straight
 * through, and re-exports the types host modules consume.
 * Behavior is exactly the
 * DS page's. The full inlined copy can replace this delegation
 * unchanged once the DS exports the widgets from the package
 * root and this host bumps @spudly/ui.
 */
export function AdminDataQualityPage(props: AdminDataQualityPageProps) {
  return <AdminDataQualityPageView {...props} />;
}
