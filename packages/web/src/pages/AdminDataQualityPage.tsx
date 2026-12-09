import {
  AdminDataQualityPage as AdminDataQualityPageView,
  type AdminDataQualityIssueKind,
  type AdminDataQualityOperationResult,
  type AdminDataQualityPageProps,
  type AdminDataQualityPendingOperation,
  type AdminDataQualityProvenance,
  type AdminDataQualityProvenanceSource,
  type AdminDataQualityRow,
  type AdminDataQualityWarning,
} from '@spudly/ui';

export type {
  AdminDataQualityIssueKind,
  AdminDataQualityOperationResult,
  AdminDataQualityPageProps,
  AdminDataQualityPendingOperation,
  AdminDataQualityProvenance,
  AdminDataQualityProvenanceSource,
  AdminDataQualityRow,
  AdminDataQualityWarning,
};

/**
 * AdminDataQualityPage (#993, DS #1137 migration): the admin
 * data-quality queue, hosted locally so AdminDataQualityHost
 * renders this host module instead of importing the page from
 * @spudly/ui directly.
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
 * through, and re-exports its types. Behavior is exactly the
 * DS page's. The full inlined copy can replace this delegation
 * unchanged once the DS exports the widgets from the package
 * root and this host bumps @spudly/ui.
 */
export function AdminDataQualityPage(props: AdminDataQualityPageProps) {
  return <AdminDataQualityPageView {...props} />;
}
