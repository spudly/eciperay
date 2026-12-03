import {setupI18n} from '@lingui/core';

import {buildPendingSharingProps} from './recipeSharingPendingProps.js';
import type {useRecipeSharingMutations} from './useRecipeSharingMutations.js';

const i18n = setupI18n({locale: 'en-US', messages: {'en-US': {}}});

type SharingMutation = ReturnType<
  typeof useRecipeSharingMutations
>['sharingMutation'];

const makeProps = (
  overrides: Partial<Parameters<typeof buildPendingSharingProps>[0]> = {},
) => {
  const mutate = jest.fn();
  const props = buildPendingSharingProps({
    i18n,
    consentRequired: false,
    publishingConsent: false,
    setPublishingConsent: jest.fn(),
    pendingVisibility: 'public',
    recipeVisibility: 'private',
    sharingMutation: {mutate} as unknown as SharingMutation,
    ...overrides,
  });
  return {props, mutate};
};

describe('buildPendingSharingProps', () => {
  test('onSave mutates without a publishingConsent flag when consent is not required', () => {
    const {props, mutate} = makeProps();
    expect(props['saveLabel']).toBe('Save sharing settings');
    expect(props['consentLabel']).toBeUndefined();
    const onSave = props['onSave'] as () => void;
    onSave();
    expect(mutate).toHaveBeenCalledTimes(1);
    expect(mutate).toHaveBeenCalledWith({visibility: 'public'});
  });

  test('onSave includes publishingConsent once consent is given', () => {
    const {props, mutate} = makeProps({
      consentRequired: true,
      publishingConsent: true,
    });
    expect(props['consentLabel']).toBe('Publishing consent');
    expect(props['consentChecked']).toBe(true);
    const onSave = props['onSave'] as () => void;
    onSave();
    expect(mutate).toHaveBeenCalledWith({
      visibility: 'public',
      publishingConsent: true,
    });
  });

  test('onSave is a no-op while required consent is outstanding', () => {
    const {props, mutate} = makeProps({
      consentRequired: true,
      publishingConsent: false,
    });
    const onSave = props['onSave'] as () => void;
    onSave();
    expect(mutate).not.toHaveBeenCalled();
  });

  test('no save props when the pending visibility matches the current one', () => {
    const {props} = makeProps({pendingVisibility: 'private'});
    expect(props['onSave']).toBeUndefined();
    expect(props['saveLabel']).toBeUndefined();
  });

  test('no save props when nothing is pending', () => {
    const {props} = makeProps({pendingVisibility: null});
    expect(props['onSave']).toBeUndefined();
  });
});
