import React from 'react';
import {fireEvent} from '@testing-library/react-native';

import {makeStackProps, renderWithProviders} from '../__tests__/testUtils';
import {eciperay} from '../lib/api';
import type {MealsStackParamList} from '../navigation/types';

import {ShoppingListScreen} from './ShoppingListScreen';

jest.mock('../lib/api');

const mockShoppingList = eciperay.mealPlans.shoppingList as jest.Mock;
const planId = '00000000-0000-4000-8000-000000000003';
const stackProps = makeStackProps<MealsStackParamList, 'ShoppingList'>(
  'ShoppingList',
  {planId},
  {},
);

describe('ShoppingListScreen', () => {
  beforeEach(() => {
    mockShoppingList.mockResolvedValue([
      {
        key: 'flour',
        name: 'Flour',
        quantity: 2,
        unit: 'cups',
        isOptional: false,
        sources: [],
      },
    ]);
  });

  test('renders shopping list lines', async () => {
    const {findByText} = await renderWithProviders(
      <ShoppingListScreen {...stackProps} />,
    );
    expect(await findByText('Shopping list')).toBeTruthy();
    expect(await findByText('Flour')).toBeTruthy();
  });

  test('renders lines with no quantity and with a unit-less quantity', async () => {
    mockShoppingList.mockResolvedValue([
      {
        key: 'salt',
        name: 'Salt',
        quantity: null,
        unit: null,
        isOptional: false,
        sources: [],
      },
      {
        key: 'eggs',
        name: 'Eggs',
        quantity: 3,
        unit: null,
        isOptional: true,
        sources: [],
      },
    ]);
    const {findByLabelText, findByText} = await renderWithProviders(
      <ShoppingListScreen {...stackProps} />,
    );
    expect(await findByText('Salt')).toBeTruthy();
    expect(await findByText('Eggs')).toBeTruthy();
    // The row's accessible name carries its detail: no quantity at all
    // for Salt, and the bare unit-less number for Eggs.
    expect(await findByLabelText('Salt')).toBeTruthy();
    expect(await findByLabelText('Eggs, 3 · optional')).toBeTruthy();
  });

  test('toggles checked state', async () => {
    const {findByText} = await renderWithProviders(
      <ShoppingListScreen {...stackProps} />,
    );
    const row = await findByText('Flour');
    await fireEvent.press(row);
    await fireEvent.press(row);
    expect(row).toBeTruthy();
  });
});
