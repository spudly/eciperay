import {fireEvent, screen} from '@testing-library/react';

import {renderWithProviders} from './test/pageTestUtils.js';
import {CircledStepButton} from './CircledStepButton.js';

// CircledStepButton (#1016): the circled step glyph copied with
// RecipeDetailPage — press and keyboard activation, with a disabled step
// dimmed and never activating.
describe('CircledStepButton', () => {
  test('renders the decrease glyph and fires on click', async () => {
    const onPress = jest.fn();
    await renderWithProviders(
      <CircledStepButton direction="decrease" disabled={false} accessibilityLabel="Decrease" onPress={onPress} />,
    );
    fireEvent.click(screen.getByRole('button', {name: 'Decrease'}));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  test('renders the increase glyph', async () => {
    const onPress = jest.fn();
    await renderWithProviders(
      <CircledStepButton direction="increase" disabled={false} accessibilityLabel="Increase" onPress={onPress} />,
    );
    expect(screen.getByRole('button', {name: 'Increase'})).toBeInTheDocument();
  });

  test('activates with Enter and Space, ignores other keys and repeats', async () => {
    const onPress = jest.fn();
    await renderWithProviders(
      <CircledStepButton direction="increase" disabled={false} accessibilityLabel="Increase" onPress={onPress} />,
    );
    const button = screen.getByRole('button', {name: 'Increase'});
    fireEvent.keyDown(button, {key: 'x'});
    expect(onPress).not.toHaveBeenCalled();
    fireEvent.keyDown(button, {key: 'Enter'});
    expect(onPress).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(button, {key: 'Enter', repeat: true});
    expect(onPress).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(button, {key: ' '});
    expect(onPress).toHaveBeenCalledTimes(2);
  });

  test('a disabled step never activates by click or keyboard', async () => {
    const onPress = jest.fn();
    await renderWithProviders(
      <CircledStepButton direction="decrease" disabled accessibilityLabel="Decrease" onPress={onPress} />,
    );
    const button = screen.getByRole('button', {name: 'Decrease'});
    fireEvent.click(button);
    fireEvent.keyDown(button, {key: 'Enter'});
    fireEvent.keyDown(button, {key: ' '});
    expect(onPress).not.toHaveBeenCalled();
  });
});
