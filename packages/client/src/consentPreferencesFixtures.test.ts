import {eciperayFooterFixture} from './consentPreferencesFixtures.js';

// Dedicated tests for the ConsentPreferencesPage story fixtures
// (#996, DS #1103: each module gets its own test file). The fixture
// is otherwise consumed only by the page's stories, which coverage
// excludes — without this file the fixture's one statement is the
// web package's only uncovered line. The assertions pin the footer
// shape the stories render: the brand, the Product / Company /
// Legal columns (Legal carrying the #408 "Do Not Sell or Share"
// link), and the store and social links.
describe('eciperayFooterFixture', () => {
  test('carries the Eciperay brand and the three footer columns', () => {
    expect(eciperayFooterFixture.brand).toEqual({
      label: 'Eciperay',
      href: '/',
      mark: 'eciperay',
    });
    expect(
      eciperayFooterFixture.columns.map(column => column.title),
    ).toEqual(['Product', 'Company', 'Legal']);
  });

  test('the Legal column carries the Do Not Sell or Share link (#408)', () => {
    const legal = eciperayFooterFixture.columns.find(
      column => column.title === 'Legal',
    );
    expect(legal?.links).toEqual([
      {label: 'Privacy Policy', href: '/privacy'},
      {label: 'Terms of Service', href: '/terms'},
      {
        label: 'Do Not Sell or Share My Personal Information',
        href: '/do-not-sell-or-share',
      },
    ]);
  });

  test('carries the store and social links', () => {
    expect(eciperayFooterFixture.storeLinks).toEqual([
      {
        label: 'Download on the App Store',
        href: '/app-store',
        store: 'app-store',
      },
      {label: 'Get it on Google Play', href: '/google-play', store: 'google-play'},
    ]);
    expect(
      eciperayFooterFixture.socialLinks.map(link => link.icon),
    ).toEqual(['facebook', 'instagram', 'twitter']);
  });
});
