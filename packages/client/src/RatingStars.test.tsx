import {fireEvent, screen} from '@testing-library/react';

import {renderWithProviders} from './test/pageTestUtils.js';
import {RatingStars} from './RatingStars.js';

// RatingStars (#1016): the star-rating display copied with RecipeDetailPage —
// display form fills by rounding, the collapsed unrated form renders a single
// gray star, and the press form is a keyboard-operable button.
describe('RatingStars display form', () => {
  test('renders five glyphs for a rated value', async () => {
    const {container} = await renderWithProviders(<RatingStars rating={4} />);
    expect(container.textContent).toBe('★★★★★');
  });

  test('renders five glyphs for null, zero, and absent ratings', async () => {
    const first = await renderWithProviders(<RatingStars rating={null} />);
    expect(first.container.textContent).toBe('★★★★★');
    first.unmount();
    const second = await renderWithProviders(<RatingStars rating={0} />);
    expect(second.container.textContent).toBe('★★★★★');
    second.unmount();
    const third = await renderWithProviders(<RatingStars />);
    expect(third.container.textContent).toBe('★★★★★');
  });

  test('honours size steps', async () => {
    const small = await renderWithProviders(<RatingStars rating={2} size="sm" />);
    expect(small.container.textContent).toBe('★★★★★');
    small.unmount();
    const large = await renderWithProviders(<RatingStars rating={2} size="lg" />);
    expect(large.container.textContent).toBe('★★★★★');
  });

  test('collapses an unrated value to a single plain star', async () => {
    const {container} = await renderWithProviders(
      <RatingStars rating={null} collapseWhenUnrated />,
    );
    expect(container.textContent).toBe('★');
  });

  test('collapses an unrated value to a single outlined star', async () => {
    const {container} = await renderWithProviders(
      <RatingStars rating={0} collapseWhenUnrated outlined />,
    );
    expect(container.querySelectorAll('svg')).toHaveLength(1);
    expect(container.textContent).toContain('★');
  });

  test('does not collapse a rated value', async () => {
    const {container} = await renderWithProviders(
      <RatingStars rating={3} collapseWhenUnrated />,
    );
    expect(container.textContent).toBe('★★★★★');
  });

  test('renders outlined glyphs for a rated row', async () => {
    const {container} = await renderWithProviders(<RatingStars rating={3} outlined />);
    expect(container.querySelectorAll('svg')).toHaveLength(5);
  });

  test('a labelled display renders as one image with that accessible name (#1430)', async () => {
    await renderWithProviders(
      <RatingStars rating={4} accessibilityLabel="Community rating, Rated 4 out of 5 stars" />,
    );
    expect(
      screen.getByRole('img', {name: 'Community rating, Rated 4 out of 5 stars'}),
    ).toBeInTheDocument();
  });

  test('a labelled collapsed unrated display carries the accessible name (#1430)', async () => {
    await renderWithProviders(
      <RatingStars
        rating={null}
        collapseWhenUnrated
        outlined
        accessibilityLabel="No community ratings yet"
      />,
    );
    expect(
      screen.getByRole('img', {name: 'No community ratings yet'}),
    ).toBeInTheDocument();
  });

  test('an unlabelled display renders no image role', async () => {
    await renderWithProviders(<RatingStars rating={4} />);
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });
});

describe('RatingStars press form', () => {
  test('fires onPress on click for a rated item', async () => {
    const onPress = jest.fn();
    await renderWithProviders(
      <RatingStars rating={4} onPress={onPress} accessibilityLabel="Log cook" />,
    );
    fireEvent.click(screen.getByRole('button', {name: 'Log cook'}));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  test('activates with Enter and Space, ignores other keys and repeats', async () => {
    const onPress = jest.fn();
    await renderWithProviders(
      <RatingStars rating={4} onPress={onPress} accessibilityLabel="Log cook" />,
    );
    const button = screen.getByRole('button', {name: 'Log cook'});
    fireEvent.keyDown(button, {key: 'x'});
    expect(onPress).not.toHaveBeenCalled();
    fireEvent.keyDown(button, {key: 'Enter'});
    expect(onPress).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(button, {key: 'Enter', repeat: true});
    expect(onPress).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(button, {key: ' '});
    expect(onPress).toHaveBeenCalledTimes(2);
  });

  test('renders a single plain star for an unrated press target', async () => {
    const onPress = jest.fn();
    const {container} = await renderWithProviders(
      <RatingStars rating={null} onPress={onPress} accessibilityLabel="Log cook" />,
    );
    expect(container.textContent).toBe('★');
    fireEvent.click(screen.getByRole('button', {name: 'Log cook'}));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  test('renders a single outlined star for an unrated press target', async () => {
    const onPress = jest.fn();
    const {container} = await renderWithProviders(
      <RatingStars rating={undefined} onPress={onPress} accessibilityLabel="Log cook" outlined />,
    );
    expect(container.querySelectorAll('svg')).toHaveLength(1);
  });

  test('renders the rated row inside the press target when outlined', async () => {
    const onPress = jest.fn();
    const {container} = await renderWithProviders(
      <RatingStars rating={5} onPress={onPress} accessibilityLabel="Log cook" outlined size="sm" />,
    );
    expect(container.querySelectorAll('svg')).toHaveLength(5);
  });
});
