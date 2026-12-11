import {screen} from '@testing-library/react';

import {renderWithProviders} from './test/pageTestUtils.js';
import {eciperayFooterFixture} from './feedbackFixtures.js';
import {
  legalPrivacyFixture,
  legalTermsFixture,
} from './legalDocumentFixtures.js';
import {LegalDocumentPage} from './LegalDocumentPage.js';

// Dedicated tests for the migrated LegalDocumentPage host module
// (#1007, DS #1137; per DS #1103 the page has its own test
// file): the host module renders the DS page view with the
// props passed straight through — the document title as the
// page heading, the last-updated line through the voice
// formatter, the frame's brand and sign-in links carrying the
// props' hrefs (the navigation rule: a control that navigates
// is a link, never a button), the sections in order with their
// paragraph spans (plain, strong, and code) and bullet-list
// blocks, the inline link span as a real anchor carrying its
// href, and the footer when the host supplies one. The hosts'
// legal text, Lingui catalogs, routing, and document head stay
// covered by the hosts' own tests.
describe('LegalDocumentPage', () => {
  test('renders the privacy document title, last-updated line, and frame links', async () => {
    await renderWithProviders(<LegalDocumentPage {...legalPrivacyFixture} footer={undefined} />);
    expect(screen.getByText('Privacy Policy')).toBeInTheDocument();
    expect(screen.getByText('Last updated: July 22, 2026')).toBeInTheDocument();
    expect(screen.getByRole('link', {name: 'Sign in'})).toHaveAttribute(
      'href',
      '/login',
    );
  });

  test('renders the privacy sections with paragraph, strong, code, and list spans', async () => {
    await renderWithProviders(<LegalDocumentPage {...legalPrivacyFixture} footer={undefined} />);
    expect(screen.getByText('Information we collect')).toBeInTheDocument();
    expect(
      screen.getByText(/Eciperay collects the information you give us/),
    ).toBeInTheDocument();
    expect(screen.getByText('create an account')).toBeInTheDocument();
    expect(screen.getByText('Account details.')).toBeInTheDocument();
    expect(
      screen.getByText(/Your name and email address/),
    ).toBeInTheDocument();
    expect(screen.getByText('Your content.')).toBeInTheDocument();
    expect(screen.getByText('Usage data.')).toBeInTheDocument();
    expect(screen.getByText('Search engines')).toBeInTheDocument();
    expect(screen.getByText('noindex')).toBeInTheDocument();
  });

  test('renders the contact link span as a real anchor carrying its href', async () => {
    await renderWithProviders(<LegalDocumentPage {...legalPrivacyFixture} footer={undefined} />);
    expect(screen.getByText('Contact us')).toBeInTheDocument();
    expect(
      screen.getByRole('link', {name: 'legal@example.com'}),
    ).toHaveAttribute('href', 'mailto:legal@example.com');
  });

  test('renders the terms document from its own content props', async () => {
    await renderWithProviders(<LegalDocumentPage {...legalTermsFixture} footer={undefined} />);
    expect(screen.getByText('Terms of Service')).toBeInTheDocument();
    expect(screen.getByText('Last updated: June 18, 2026')).toBeInTheDocument();
    expect(screen.getByText('Using Eciperay')).toBeInTheDocument();
    expect(
      screen.getByText(/By using Eciperay you agree to these terms/),
    ).toBeInTheDocument();
    expect(screen.getByText('Your recipes stay yours.')).toBeInTheDocument();
    expect(screen.getByText('Be considerate.')).toBeInTheDocument();
  });

  test('renders the footer when the host supplies footer data', async () => {
    await renderWithProviders(
      <LegalDocumentPage {...legalPrivacyFixture} footer={eciperayFooterFixture} />,
    );
    expect(
      screen.getByText('Do Not Sell or Share My Personal Information'),
    ).toBeInTheDocument();
  });
});
