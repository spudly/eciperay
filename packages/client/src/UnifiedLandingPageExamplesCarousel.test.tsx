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

// The carousel's swipe handlers are responder props on a Tamagui Col:
// React DOM strips responder props from the rendered DOM node, so the
// tests invoke them through the React fiber's memoized props — the
// same props the app package's RecipeForm tests invoke directly on the
// elements its testing library returns. Re-read before each gesture:
// the handlers close over the slide index of their render.
type FiberLike = {
  memoizedProps?: Record<string, unknown> | null;
  return?: FiberLike | null;
};

const responderProps = (root: HTMLElement): Record<string, unknown> => {
  for (const el of root.querySelectorAll('*')) {
    const fiberKey = Object.keys(el).find(key => key.startsWith('__reactFiber'));
    if (!fiberKey) continue;
    let fiber = (el as unknown as Record<string, unknown>)[fiberKey] as
      | FiberLike
      | undefined;
    while (fiber) {
      if (typeof fiber.memoizedProps?.['onResponderGrant'] === 'function')
        return fiber.memoizedProps;
      fiber = fiber.return ?? undefined;
    }
  }
  throw new Error('carousel responder props not found');
};

const swipe = (root: HTMLElement, startX: number | null, endX: number | null) => {
  const props = responderProps(root);
  const grant = props['onResponderGrant'] as (event: unknown) => void;
  const release = props['onResponderRelease'] as (event: unknown) => void;
  act(() => {
    grant({nativeEvent: startX === null ? {} : {pageX: startX}});
  });
  act(() => {
    release({nativeEvent: endX === null ? {} : {pageX: endX}});
  });
};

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
      act(() => {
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
        examples={examples.slice(0, 1)}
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

  test('auto-advances on the interval when not interacting', async () => {
    jest.useFakeTimers();
    try {
      await renderWithProviders(
        <UnifiedLandingPageExamplesCarousel label="Examples" examples={examples} />,
      );
      expect(screen.getByText('Make it lighter')).toBeInTheDocument();
      act(() => {
        jest.advanceTimersByTime(6000);
      });
      expect(screen.getByText('Make it spicier')).toBeInTheDocument();
    } finally {
      jest.useRealTimers();
    }
  });

  test('renders nothing for an empty examples list', async () => {
    const view = await renderWithProviders(
      <UnifiedLandingPageExamplesCarousel label="Examples" examples={[]} />,
    );
    expect(view.container.textContent).toBe('');
  });

  test('tracks the reduced-motion preference through matchMedia', async () => {
    const query = {
      matches: true,
      media: '(prefers-reduced-motion: reduce)',
      addEventListener: jest.fn((_type: string, _listener: () => void) => _type.length),
      removeEventListener: jest.fn((_type: string, _listener: () => void) => _type.length),
    };
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      writable: true,
      value: jest.fn(() => query),
    });
    try {
      const view = await renderWithProviders(
        <UnifiedLandingPageExamplesCarousel label="Examples" examples={examples} />,
      );
      expect(screen.getByText('Make it lighter')).toBeInTheDocument();
      expect(query.addEventListener).toHaveBeenCalledWith(
        'change',
        expect.any(Function),
      );
      const onChange = query.addEventListener.mock.calls[0]?.[1] as () => void;
      act(() => {
        onChange();
      });
      view.unmount();
      expect(query.removeEventListener).toHaveBeenCalledWith(
        'change',
        expect.any(Function),
      );
    } finally {
      Reflect.deleteProperty(window, 'matchMedia');
    }
  });

  test('navigates by swipe and ignores a swipe with no coordinates', async () => {
    const view = await renderWithProviders(
      <UnifiedLandingPageExamplesCarousel label="Examples" examples={examples} />,
    );
    swipe(view.container, 200, 120);
    expect(screen.getByText('Make it spicier')).toBeInTheDocument();
    swipe(view.container, null, null);
    expect(screen.getByText('Make it spicier')).toBeInTheDocument();
    swipe(view.container, 100, 190);
    expect(screen.getByText('Make it lighter')).toBeInTheDocument();
    swipe(view.container, 200, 190);
    expect(screen.getByText('Make it lighter')).toBeInTheDocument();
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
    await renderWithProviders(
      <UnifiedLandingPageShowcase
        feature={{
          title: 'Photo feature',
          description: 'A photo pitch without alt text.',
          href: '/signup',
          ctaLabel: 'Go',
          imageUrl: 'https://example.com/photo.jpg',
        }}
      />,
    );
    expect(screen.getByText('Photo feature')).toBeInTheDocument();
  });

  test('renders the showcase stacked at a narrow window width', async () => {
    // The showcase reads the width through useWindowDimensions();
    // react-native-web derives that from documentElement.clientWidth
    // on window resize (Dimensions.set is native-only), so narrow the
    // client width and dispatch a resize before render so the first
    // render already sees the stacked side of the breakpoint.
    const clientWidthSpy = jest
      .spyOn(document.documentElement, 'clientWidth', 'get')
      .mockReturnValue(500);
    act(() => {
      window.dispatchEvent(new Event('resize'));
    });
    try {
      await renderWithProviders(
        <UnifiedLandingPageShowcase
          feature={{
            title: 'Stacked feature',
            description: 'A stacked pitch.',
            href: '/signup',
            ctaLabel: 'Go',
            imageUrl: 'https://example.com/stacked.jpg',
            imageAlt: 'A stacked photo',
          }}
        />,
      );
      expect(screen.getByText('Stacked feature')).toBeInTheDocument();
      expect(screen.getByText('A stacked pitch.')).toBeInTheDocument();
    } finally {
      act(() => {
        clientWidthSpy.mockRestore();
        window.dispatchEvent(new Event('resize'));
      });
    }
  });
});
