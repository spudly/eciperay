import {fireEvent, screen} from '@testing-library/react';

import {renderWithProviders} from './test/pageTestUtils.js';
import {RecipeCommentsView} from './RecipeCommentsView.js';

// RecipeCommentsView (#1016): the comments section copied with
// RecipeDetailPage — title/list/empty/error/loading states plus the
// signed-in composer, with every intent reporting the comment's id.
const comments = [
  {id: 'c1', authorName: 'Melody', body: 'Great soup.', canEdit: true, canDelete: true},
  {id: 'c2', authorName: 'Raleigh', body: 'Too salty.', isStale: true},
];

describe('RecipeCommentsView', () => {
  test('renders the default title and the comment list', async () => {
    await renderWithProviders(<RecipeCommentsView comments={comments} staleHintLabel="Older version" />);
    expect(screen.getByText('Comments')).toBeInTheDocument();
    expect(screen.getByText('Great soup.')).toBeInTheDocument();
    expect(screen.getByText('Too salty.')).toBeInTheDocument();
    expect(screen.getByLabelText('Older version')).toBeInTheDocument();
  });

  test('renders a custom title and the empty message', async () => {
    await renderWithProviders(
      <RecipeCommentsView comments={[]} title="Notes" emptyMessage="Nothing yet" />,
    );
    expect(screen.getByText('Notes')).toBeInTheDocument();
    expect(screen.getByText('Nothing yet')).toBeInTheDocument();
  });

  test('renders the default empty message', async () => {
    await renderWithProviders(<RecipeCommentsView comments={[]} />);
    expect(screen.getByText('No comments yet — how did yours turn out?')).toBeInTheDocument();
  });

  test('renders the error instead of the list', async () => {
    await renderWithProviders(<RecipeCommentsView comments={comments} error="Could not load comments" />);
    expect(screen.getByText('Could not load comments')).toBeInTheDocument();
    expect(screen.queryByText('Great soup.')).toBeNull();
  });

  test('reports edit, save, cancel, and delete intents with the comment id', async () => {
    const onStartEdit = jest.fn();
    const onSaveEdit = jest.fn();
    const onCancelEdit = jest.fn();
    const onDeleteComment = jest.fn();
    const onEditDraftChange = jest.fn();
    const first = await renderWithProviders(
      <RecipeCommentsView
        comments={comments}
        onStartEdit={onStartEdit}
        onDeleteComment={onDeleteComment}
      />,
    );
    fireEvent.click(screen.getByRole('button', {name: 'Edit'}));
    expect(onStartEdit).toHaveBeenCalledWith('c1');
    fireEvent.click(screen.getByRole('button', {name: 'Delete'}));
    expect(onDeleteComment).toHaveBeenCalledWith('c1');
    first.unmount();
    await renderWithProviders(
      <RecipeCommentsView
        comments={comments}
        editingCommentId="c1"
        editDraft="Edited body"
        onSaveEdit={onSaveEdit}
        onCancelEdit={onCancelEdit}
        onEditDraftChange={onEditDraftChange}
      />,
    );
    fireEvent.change(screen.getByDisplayValue('Edited body'), {target: {value: 'New body'}});
    expect(onEditDraftChange).toHaveBeenCalledWith('New body');
    fireEvent.click(screen.getByRole('button', {name: 'Save'}));
    expect(onSaveEdit).toHaveBeenCalledWith('c1');
    fireEvent.click(screen.getByRole('button', {name: 'Cancel'}));
    expect(onCancelEdit).toHaveBeenCalledTimes(1);
  });

  test('tolerates intents with no handlers', async () => {
    await renderWithProviders(<RecipeCommentsView comments={comments} editingCommentId="c2" editDraft="x" />);
    expect(screen.getByText('Comments')).toBeInTheDocument();
  });

  test('renders the loading skeletons for known and unknown lists', async () => {
    const first = await renderWithProviders(<RecipeCommentsView comments={comments} loading />);
    expect(first.queryByText('Great soup.')).toBeNull();
    expect(screen.getByText('Comments')).toBeInTheDocument();
    first.unmount();
    const second = await renderWithProviders(<RecipeCommentsView comments={[]} loading />);
    expect(second.queryByText('No comments yet — how did yours turn out?')).toBeNull();
    second.unmount();
  });

  test('renders the composer and posts a non-blank draft', async () => {
    const onPost = jest.fn();
    const onDraftChange = jest.fn();
    await renderWithProviders(
      <RecipeCommentsView comments={[]} draft="Loved it" onPost={onPost} onDraftChange={onDraftChange} />,
    );
    const composer = screen.getByLabelText('Add a comment');
    fireEvent.change(composer, {target: {value: 'Loved it more'}});
    expect(onDraftChange).toHaveBeenCalledWith('Loved it more');
    fireEvent.click(screen.getByRole('button', {name: 'Post comment'}));
    expect(onPost).toHaveBeenCalledTimes(1);
  });

  test('disables Post for a blank draft and while posting, with custom labels', async () => {
    const onPost = jest.fn();
    const first = await renderWithProviders(
      <RecipeCommentsView
        comments={[]}
        draft="   "
        onPost={onPost}
        onDraftChange={jest.fn()}
        composerLabel="Write"
        composerPlaceholder="Say it"
        postLabel="Send"
      />,
    );
    expect(screen.getByRole('button', {name: 'Send'})).toBeDisabled();
    expect(screen.getByPlaceholderText('Say it')).toBeInTheDocument();
    first.unmount();
    const second = await renderWithProviders(
      <RecipeCommentsView comments={[]} draft="Hi" onPost={onPost} onDraftChange={jest.fn()} isPostPending />,
    );
    expect(screen.getByRole('button', {name: 'Post comment'})).toBeDisabled();
    second.unmount();
  });

  test('renders the composer without a draft-change handler', async () => {
    const onPost = jest.fn();
    // React warns that a valued field without a change handler is read-only;
    // that warning is the expected shape of this caller configuration.
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {
      // Swallow React's read-only-field warning for this test.
    });
    try {
      await renderWithProviders(<RecipeCommentsView comments={[]} draft="Hi" onPost={onPost} />);
      expect(screen.getByLabelText('Add a comment')).toBeInTheDocument();
      expect(screen.getByRole('button', {name: 'Post comment'})).toBeEnabled();
    } finally {
      consoleError.mockRestore();
    }
  });
});
