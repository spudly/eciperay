import {fireEvent, screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {vi} from 'vitest';

import {renderWithProviders} from '../../test/testUtils.js';

import {AuthConfirmation} from './AuthConfirmation.js';

describe('AuthConfirmation', () => {
  test('routes the placeholder back link to the press callback', async () => {
    const onBackPress = vi.fn();
    await renderWithProviders(
      <AuthConfirmation
        title="Email sent"
        body="Check your inbox"
        backLabel="Back to sign in"
        onBackPress={onBackPress}
      />,
    );
    await userEvent.click(
      screen.getByRole('link', {name: 'Back to sign in'}),
    );
    expect(onBackPress).toHaveBeenCalledTimes(1);
  });

  test('ignores clicks that are not on the placeholder link', async () => {
    const onBackPress = vi.fn();
    await renderWithProviders(
      <AuthConfirmation
        title="Email sent"
        body="Check your inbox"
        backLabel="Back to sign in"
        onBackPress={onBackPress}
      />,
    );
    // A click on a non-anchor element finds no anchor to intercept.
    await userEvent.click(screen.getByText('Email sent'));
    expect(onBackPress).not.toHaveBeenCalled();
    // A click whose target is not an Element (the document itself)
    // is ignored by the capture handler.
    fireEvent.click(document);
    expect(onBackPress).not.toHaveBeenCalled();
  });

  test('renders without a back action when no callback is given', async () => {
    await renderWithProviders(
      <AuthConfirmation
        title="Password updated"
        body="You can sign in now"
      />,
    );
    expect(screen.getByText('Password updated')).toBeInTheDocument();
    expect(
      screen.queryByRole('link', {name: 'Back to sign in'}),
    ).not.toBeInTheDocument();
  });
});
