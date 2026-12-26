import type {FC} from 'react';
import {AdminSectionNav} from '@spudly/ui/pages/shared/AdminSectionNav';
import {BigFooterShell} from '@spudly/ui/widgets/content/BigFooter';
import type {AdminSectionNavData} from '@spudly/ui/pages/shared/AdminSectionNav';
import type {BigFooterData} from '@spudly/ui/widgets/content/BigFooter';
import {Col} from '@spudly/ui/widgets/layout/Col';
import {OptionCard} from '@spudly/ui/widgets/content/OptionCard';
import {ScreenContainer} from '@spudly/ui/widgets/layout/ScreenContainer';
import {Text} from '@spudly/ui/widgets/data/Text';
import {EmptyState} from '@spudly/ui/views/shared/EmptyState';

const pageCopy = {
  title: 'Admin',
  emptyTitle: 'No admin sections yet.',
  emptyBody:
    'When you add an admin section, I list it here so you can open it.',
};

/**
 * AdminPage (#1023, DS #1137 migration): the admin landing page and its
 * ONLY host module — the full implementation is copied from the DS page
 * source into @eciperay/client (host-copy tranche 2), replacing web's
 * local host page that imported the view from @spudly/ui, so the DS
 * original can be deleted and page changes no longer wait on a DS release.
 */
/**
 * AdminPage (#1111): the admin landing page — the third eciperay admin
 * page, alongside TagsPage and AdminDataQualityPage. The host previously
 * rendered this landing as raw markup (eciperay #943).
 */
/**
 * Admin section navigation (#1018): when the host supplies `adminNav`, the
 * page renders the shared AdminSectionNav under its title. The host
 * supplies the destinations; this page owns the composition.
 */
/**
 * Section entries: the host supplies each admin section as data — a label,
 * a description, and a destination href — and the page renders each entry
 * as an OptionCard in its href form. An empty section list renders the DS
 * EmptyState instead of a blank list.
 */
export type AdminPageSection = {
  /** The section's label, rendered as the entry's headline and link name. */
  label: string;
  /** What the section is for, rendered as supporting text. */
  description: string;
  /** The section's destination — the entry renders as a link (#248). */
  href: string;
};

export type AdminPageProps = {
  /** The page footer data (#410): one footer object supplied by the host. */
  footer?: BigFooterData;
  /**
   * The admin section navigation data (#1018); absent, the page renders no
   * admin nav.
   */
  adminNav?: AdminSectionNavData;
  /** The admin sections to list, in display order. */
  sections: AdminPageSection[];
};

export const AdminPage: FC<AdminPageProps> = ({sections, footer, adminNav}) => {
  return (
    <BigFooterShell footer={footer}>
      <ScreenContainer>
        <Col gap="xxl">
          <Text variant="title">{pageCopy.title}</Text>
          {adminNav ? <AdminSectionNav nav={adminNav} /> : null}
          {sections.length === 0 ? (
            <EmptyState title={pageCopy.emptyTitle} body={pageCopy.emptyBody} />
          ) : (
            <Col gap="s">
              {sections.map(section => (
                <OptionCard
                  key={section.href}
                  title={section.label}
                  description={section.description}
                  href={section.href}
                />
              ))}
            </Col>
          )}
        </Col>
      </ScreenContainer>
    </BigFooterShell>
  );
};
