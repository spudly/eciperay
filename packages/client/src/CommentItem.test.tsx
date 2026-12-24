import {fireEvent, screen} from '@testing-library/react';

import {renderWithProviders} from './test/pageTestUtils.js';
import {CommentItem} from './CommentItem.js';

// CommentItem (#1016): one comment in a thread, copied with RecipeDetailPage —
// author line with stale marker, body or inline editor, and Edit/Save/Cancel/
// Delete actions driven entirely by caller state and callbacks.
describe('CommentItem', () => {
  test('renders author and body with no actions', async () => {
    await renderWithProviders(<CommentItem authorName="Melody" body="Great soup." />);
    expect(screen.getByText('Melody')).toBeInTheDocument();
    expect(screen.getByText('Great soup.')).toBeInTheDocument();
    expect(screen.queryByRole('button')).toBeNull();
  });

  test('renders the stale marker with its hint label', async () => {
    await renderWithProviders(
      <CommentItem authorName="Melody" body="Old note" isStale staleHintLabel="Based on an older version" />,
    );
    expect(screen.getByLabelText('Based on an older version')).toBeInTheDocument();
  });

  test('starts editing when Edit is pressed', async () => {
    const onStartEdit = jest.fn();
    await renderWithProviders(
      <CommentItem authorName="Melody" body="Great soup." canEdit onStartEdit={onStartEdit} />,
    );
    fireEvent.click(screen.getByRole('button', {name: 'Edit'}));
    expect(onStartEdit).toHaveBeenCalledTimes(1);
  });

  test('tolerates an Edit press with no handler', async () => {
    await renderWithProviders(<CommentItem authorName="Melody" body="Great soup." canEdit />);
    fireEvent.click(screen.getByRole('button', {name: 'Edit'}));
    expect(screen.getByText('Great soup.')).toBeInTheDocument();
  });

  test('edits the draft, saves, and cancels in the inline editor', async () => {
    const onEditDraftChange = jest.fn();
    const onSaveEdit = jest.fn();
    const onCancelEdit = jest.fn();
    await renderWithProviders(
      <CommentItem
        authorName="Melody"
        body="Great soup."
        canEdit
        isEditing
        editDraft="Greater soup."
        onEditDraftChange={onEditDraftChange}
        onSaveEdit={onSaveEdit}
        onCancelEdit={onCancelEdit}
      />,
    );
    const editor = screen.getByDisplayValue('Greater soup.');
    fireEvent.change(editor, {target: {value: 'Greatest soup.'}});
    expect(onEditDraftChange).toHaveBeenCalledWith('Greatest soup.');
    fireEvent.click(screen.getByRole('button', {name: 'Save'}));
    expect(onSaveEdit).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', {name: 'Cancel'}));
    expect(onCancelEdit).toHaveBeenCalledTimes(1);
  });

  test('tolerates editor actions with no handlers', async () => {
    await renderWithProviders(
      <CommentItem authorName="Melody" body="Great soup." canEdit isEditing editDraft="Draft" />,
    );
    fireEvent.change(screen.getByDisplayValue('Draft'), {target: {value: 'New draft'}});
    fireEvent.click(screen.getByRole('button', {name: 'Save'}));
    fireEvent.click(screen.getByRole('button', {name: 'Cancel'}));
    // Controlled editor with no change handler keeps the caller's draft.
    expect(screen.getByDisplayValue('Draft')).toBeInTheDocument();
  });

  test('disables Save for a blank draft and while an update is pending', async () => {
    const first = await renderWithProviders(
      <CommentItem authorName="Melody" body="Great soup." canEdit isEditing editDraft="   " />,
    );
    expect(screen.getByRole('button', {name: 'Save'})).toBeDisabled();
    first.unmount();
    const second = await renderWithProviders(
      <CommentItem authorName="Melody" body="Great soup." canEdit isEditing editDraft="Draft" isUpdatePending />,
    );
    expect(screen.getByRole('button', {name: 'Save'})).toBeDisabled();
    second.unmount();
  });

  test('deletes when Delete is pressed and disables it while pending', async () => {
    const onDelete = jest.fn();
    const first = await renderWithProviders(
      <CommentItem authorName="Melody" body="Great soup." canDelete onDelete={onDelete} />,
    );
    fireEvent.click(screen.getByRole('button', {name: 'Delete'}));
    expect(onDelete).toHaveBeenCalledTimes(1);
    first.unmount();
    const second = await renderWithProviders(
      <CommentItem authorName="Melody" body="Great soup." canDelete isDeletePending />,
    );
    expect(screen.getByRole('button', {name: 'Delete'})).toBeDisabled();
    fireEvent.click(screen.getByRole('button', {name: 'Delete'}));
    second.unmount();
  });

  test('renders the loading skeleton with and without actions', async () => {
    const first = await renderWithProviders(
      <CommentItem authorName="Melody" body="Great soup." canEdit canDelete loading />,
    );
    expect(first.queryByText('Great soup.')).toBeNull();
    first.unmount();
    const second = await renderWithProviders(
      <CommentItem authorName="Melody" body="Great soup." loading />,
    );
    expect(second.queryByText('Melody')).toBeNull();
    second.unmount();
  });
});
