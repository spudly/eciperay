import {fireEvent, screen} from '@testing-library/react';

import {RouteErrorPage} from './RouteErrorPage.js';
import {eciperayFooterFixture} from './tagsFixtures.js';
import {renderWithProviders} from './test/pageTestUtils.js';

// Dedicated tests for the migrated RouteErrorPage host module (#1019,
// DS #1137): both variants render their voice defaults, host overrides
// win, the home link carries homeHref/homeLabel, and the optional
// recovery action reports its press.
describe('RouteErrorPage', () => {
  test('renders the not-found voice defaults and the home link', async () => {
    await renderWithProviders(<RouteErrorPage variant="notFound" />);
    expect(screen.getByText('Page not found')).toBeInTheDocument();
    expect(
      screen.getByText(
        "We couldn't find that page. It may have been moved or the link may be broken.",
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', {name: 'Go to the home page'}),
    ).toHaveAttribute('href', '/');
  });

  test('renders the error voice defaults', async () => {
    await renderWithProviders(
      <RouteErrorPage variant="error" footer={eciperayFooterFixture} />,
    );
    expect(screen.getByText('Something went wrong')).toBeInTheDocument();
    expect(
      screen.getByText(
        'An unexpected error occurred. Try reloading the page, or head back home.',
      ),
    ).toBeInTheDocument();
  });

  test('renders host overrides and reports the recovery action press', async () => {
    const onPress = jest.fn();
    await renderWithProviders(
      <RouteErrorPage
        variant="error"
        title="Custom title"
        message="Custom message"
        homeHref="/home"
        homeLabel="Back home"
        action={{label: 'Try again', onPress}}
      />,
    );
    expect(screen.getByText('Custom title')).toBeInTheDocument();
    expect(screen.getByText('Custom message')).toBeInTheDocument();
    expect(screen.getByRole('link', {name: 'Back home'})).toHaveAttribute(
      'href',
      '/home',
    );
    fireEvent.click(screen.getByRole('button', {name: 'Try again'}));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});
