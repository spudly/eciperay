import {fireEvent, render, screen} from '@testing-library/react';
import {useState} from 'react';
import {describe, expect, test, vi} from 'vitest';

import {QueryErrorBoundary} from './QueryErrorBoundary.js';

const ThrowingChild = ({shouldThrow}: {shouldThrow: boolean}) => {
  if (shouldThrow) {
    throw new Error('fetch failed');
  }
  return <p>Loaded content</p>;
};

describe('QueryErrorBoundary', () => {
  test('renders the children when nothing throws', () => {
    render(
      <QueryErrorBoundary fallback={() => <p>Something went wrong</p>}>
        <ThrowingChild shouldThrow={false} />
      </QueryErrorBoundary>,
    );

    expect(screen.getByText('Loaded content')).toBeTruthy();
  });

  test('renders the fallback when a child throws, and retry remounts the children', () => {
    // The boundary's console noise for the caught error is expected;
    // keep the test output readable.
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const onReset = vi.fn();

    const Harness = () => {
      const [shouldThrow, setShouldThrow] = useState(true);
      return (
        <>
          <button
            type="button"
            onClick={() => {
              setShouldThrow(false);
            }}
          >
            Fix the fetch
          </button>
          <QueryErrorBoundary
            onReset={onReset}
            fallback={retry => (
              <button type="button" onClick={retry}>
                Try again
              </button>
            )}
          >
            <ThrowingChild shouldThrow={shouldThrow} />
          </QueryErrorBoundary>
        </>
      );
    };

    render(<Harness />);

    expect(screen.getByRole('button', {name: 'Try again'})).toBeTruthy();
    expect(screen.queryByText('Loaded content')).toBeNull();

    fireEvent.click(screen.getByRole('button', {name: 'Fix the fetch'}));
    fireEvent.click(screen.getByRole('button', {name: 'Try again'}));

    expect(onReset).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Loaded content')).toBeTruthy();

    consoleError.mockRestore();
  });
});
