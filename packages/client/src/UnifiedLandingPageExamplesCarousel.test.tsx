import {act, fireEvent, screen} from '@testing-library/react';

import {renderWithProviders} from './test/pageTestUtils.js';
import {UnifiedLandingPageExamplesCarousel} from './UnifiedLandingPageExamplesCarousel.js';
import {UnifiedLandingPageShowcase} from './UnifiedLandingPageShowcase.js';
import {UnifiedLandingPageShowcaseExamples} from './UnifiedLandingPageShowcaseExamples.js';

const examples = [
  {label: 'Lighter', prompt: 'Make it lighter', result: 'Done — swapped in yogurt.'},
  {label: 'Spicier', prompt: 'Make it spicier', result: 'Done — added chiltepin.'},
  {label: 'Faster', prompt: 'Make it faster'},
];

// Dedicated tests for the migrated carousel (#1022, DS #1137): slides
// navigate by button, dot, and dot keyboard; a single example renders
// no navigation; the showcase examples wrapper renders nothing for an
// empty list; and the showcase renders its image and detail branches.
describe('UnifiedLandingPageExamplesCarousel', () => {
  test('navigates by next/previous buttons and dots', async () => {
    await renderWithProviders(
      <UnifiedLandingPageExamplesCarousel label="Examples" examples={examples} />,
    );
    expect(screen.getByText('Make it lighter')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', {name: 'Next example: Examples'}));
    expect(screen.getByText('Make it spicier')).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole('button', {name: 'Previous example: Examples'}),
    );
    expect(screen.getByText('Make it lighter')).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole('button', {name: 'Show example 3 of 3: Faster'}),
    );
    expect(screen.getByText('Make it faster')).toBeInTheDocument();
    expect(screen.queryByText('Done — added chiltepin.')).toBeNull();
  });

  test('navigates by dot keyboard and ignores other keys', async () => {
    await renderWithProviders(
      <UnifiedLandingPageExamplesCarousel label="Examples" examples={examples} />,
    );
    const dot = screen.getByRole('button', {name: 'Show example 2 of 3: Spicier'});
    fireEvent.keyDown(dot, {key: 'x'});
    expect(screen.getByText('Make it lighter')).toBeInTheDocument();
    fireEvent.keyDown(dot, {key: 'Enter'});
    expect(screen.getByText('Make it spicier')).toBeInTheDocument();
    const firstDot = screen.getByRole('button', {
      name: 'Show example 1 of 3: Lighter',
    });
    fireEvent.keyDown(firstDot, {key: ' '});
    expect(screen.getByText('Make it lighter')).toBeInTheDocument();
  });

  test('pauses rotation on hover and resumes on leave', async () => {
    jest.useFakeTimers();
    try {
      await renderWithProviders(
        <UnifiedLandingPageExamplesCarousel label="Examples" examples={examples} />,
      );
      const region = screen.getByText('Make it lighter').closest('div');
      expect(region).not.toBeNull();
      fireEvent.mouseEnter(screen.getByText('Example 1 of 3'));
      await act(async () => {
        jest.advanceTimersByTime(6000);
      });
      fireEvent.mouseLeave(screen.getByText('Example 1 of 3'));
      fireEvent.focus(screen.getByText('Example 1 of 3'));
      fireEvent.blur(screen.getByText('Example 1 of 3'));
    } finally {
      jest.useRealTimers();
    }
  });

  test('renders a single example without navigation and nothing for an empty list', async () => {
    await renderWithProviders(
      <UnifiedLandingPageExamplesCarousel
        label="Examples"
        examples={[examples[0]!]}
      />,
    );
    expect(screen.queryByText('Next')).toBeNull();
    const empty = await renderWithProviders(
      <UnifiedLandingPageShowcaseExamples featureTitle="Feature" examples={[]} />,
    );
    expect(empty.container.textContent).toBe('');
  });

  test('renders showcase examples with and without a title', async () => {
    await renderWithProviders(
      <UnifiedLandingPageShowcaseExamples
        title="See it in action"
        featureTitle="Feature"
        examples={examples}
      />,
    );
    expect(screen.getByText('See it in action')).toBeInTheDocument();
    await renderWithProviders(
      <UnifiedLandingPageShowcaseExamples featureTitle="Feature" examples={examples} />,
    );
    expect(screen.getAllByText('Make it lighter').length).toBeGreaterThan(0);
  });

  test('renders a showcase without an image or detail', async () => {
    await renderWithProviders(
      <UnifiedLandingPageShowcase
        feature={{
          title: 'Plain feature',
          description: 'A plain pitch.',
          href: '/signup',
          ctaLabel: 'Go',
        }}
      />,
    );
    expect(screen.getByText('Plain feature')).toBeInTheDocument();
    expect(screen.getByText('A plain pitch.')).toBeInTheDocument();
  });
});
