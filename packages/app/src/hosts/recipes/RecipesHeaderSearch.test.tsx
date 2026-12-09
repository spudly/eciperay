// NOTE: every fireEvent in this file is awaited. RNTL v14's
// fireEvent is async (it dispatches inside React's async act());
// leaving a focus/blur fireEvent un-awaited leaves its act scope
// pending and jams the shared act queue, so every later render()
// in the file commits an empty tree and queries find nothing
// (the #949 regression test failed exactly that way when it ran
// after the genuine-blur test).
import {fireEvent} from '@testing-library/react-native';
import React from 'react';

import {renderWithProviders} from '../../__tests__/testUtils';

import {
  RecipesHeaderSearchField,
  RecipesHeaderSearchToggle,
} from './RecipesHeaderSearch';

describe('RecipesHeaderSearchToggle', () => {
  it('renders a Search button whose press expands the field', async () => {
    const onExpand = jest.fn();
    const {getByText} = await renderWithProviders(
      <RecipesHeaderSearchToggle onExpand={onExpand} />,
    );

    await fireEvent.press(getByText('Search'));

    expect(onExpand).toHaveBeenCalledTimes(1);
  });
});

describe('RecipesHeaderSearchField', () => {
  it('renders the search field with the current term and forwards typing to the search state', async () => {
    const onSearchChange = jest.fn();
    const {getByPlaceholderText} = await renderWithProviders(
      <RecipesHeaderSearchField
        search="pasta"
        onSearchChange={onSearchChange}
        onCollapse={jest.fn()}
      />,
    );

    const field = getByPlaceholderText('Search recipes…');
    expect(field.props.value).toBe('pasta');

    await fireEvent.changeText(field, 'pasta sauce');
    expect(onSearchChange).toHaveBeenCalledWith('pasta sauce');
  });

  it('collapses on a genuine blur only when the term is empty (the #1066 blur rule)', async () => {
    // A genuine blur: the field held focus, and the blur arrives
    // after the #949 expansion grace window (mocked clock below).
    let now = 0;
    const dateNowSpy = jest
      .spyOn(Date, 'now')
      .mockImplementation(() => now);
    try {
      const onCollapse = jest.fn();
      const empty = await renderWithProviders(
        <RecipesHeaderSearchField
          search=""
          onSearchChange={jest.fn()}
          onCollapse={onCollapse}
        />,
      );
      const emptyField = empty.getByPlaceholderText('Search recipes…');
      await fireEvent(emptyField, 'focus');
      now = 60_000;
      await fireEvent(emptyField, 'blur');
      expect(onCollapse).toHaveBeenCalledTimes(1);

      onCollapse.mockClear();
      now = 0;
      const filled = await renderWithProviders(
        <RecipesHeaderSearchField
          search="pasta"
          onSearchChange={jest.fn()}
          onCollapse={onCollapse}
        />,
      );
      const filledField = filled.getByPlaceholderText('Search recipes…');
      await fireEvent(filledField, 'focus');
      now = 60_000;
      await fireEvent(filledField, 'blur');
      expect(onCollapse).not.toHaveBeenCalled();
    } finally {
      dateNowSpy.mockRestore();
    }
  });

  it('does not collapse on the blur that follows expansion itself (#949 regression)', async () => {
    let now = 0;
    const dateNowSpy = jest
      .spyOn(Date, 'now')
      .mockImplementation(() => now);
    try {
      const onCollapse = jest.fn();

      // Case 1: the native header's remount reports a blur before
      // focus ever landed on the freshly mounted field.
      const neverFocused = await renderWithProviders(
        <RecipesHeaderSearchField
          search=""
          onSearchChange={jest.fn()}
          onCollapse={onCollapse}
        />,
      );
      await fireEvent(
        neverFocused.getByPlaceholderText('Search recipes…'),
        'blur',
      );
      expect(onCollapse).not.toHaveBeenCalled();

      // Case 2: autoFocus lands, then the header remount churn
      // blurs the field in the same beat as the expansion.
      now = 0;
      const churned = await renderWithProviders(
        <RecipesHeaderSearchField
          search=""
          onSearchChange={jest.fn()}
          onCollapse={onCollapse}
        />,
      );
      const churnedField = churned.getByPlaceholderText('Search recipes…');
      await fireEvent(churnedField, 'focus');
      now = 10;
      await fireEvent(churnedField, 'blur');
      expect(onCollapse).not.toHaveBeenCalled();
    } finally {
      dateNowSpy.mockRestore();
    }
  });
});
