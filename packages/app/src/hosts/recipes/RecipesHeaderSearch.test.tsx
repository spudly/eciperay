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

    fireEvent.press(getByText('Search'));

    expect(onExpand).toHaveBeenCalledTimes(1);
  });
});

describe('RecipesHeaderSearchField', () => {
  it('renders the DS search field with the current term and forwards typing to the search state', async () => {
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

    fireEvent.changeText(field, 'pasta sauce');
    expect(onSearchChange).toHaveBeenCalledWith('pasta sauce');
  });

  it('collapses on blur only when the term is empty (the #1066 blur rule)', async () => {
    const onCollapse = jest.fn();
    const empty = await renderWithProviders(
      <RecipesHeaderSearchField
        search=""
        onSearchChange={jest.fn()}
        onCollapse={onCollapse}
      />,
    );
    fireEvent(empty.getByPlaceholderText('Search recipes…'), 'blur');
    expect(onCollapse).toHaveBeenCalledTimes(1);

    onCollapse.mockClear();
    const filled = await renderWithProviders(
      <RecipesHeaderSearchField
        search="pasta"
        onSearchChange={jest.fn()}
        onCollapse={onCollapse}
      />,
    );
    fireEvent(filled.getByPlaceholderText('Search recipes…'), 'blur');
    expect(onCollapse).not.toHaveBeenCalled();
  });
});
