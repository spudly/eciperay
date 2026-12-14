import {fireEvent, screen} from '@testing-library/react';

import {renderWithProviders} from './test/pageTestUtils.js';
import {
  adminTagsNavFixture,
  eciperayFooterFixture,
  tagsFixture,
} from './tagsFixtures.js';
import {TagsPage} from './TagsPage.js';

const baseProps = {
  tags: tagsFixture.tags,
  name: 'Baking',
  color: 'purple' as const,
  colorOptions: tagsFixture.colorOptions,
  onNameChange: () => { /* noop */ },
  onColorChange: () => { /* noop */ },
  onCreate: () => { /* noop */ },
  onDelete: () => { /* noop */ },
};

// Dedicated tests for the migrated TagsPage host module (#1021,
// DS #1137; per DS #1103 its own test file): the host renders
// the DS page view with props passed straight through — title,
// controlled create form, tag rows, admin nav and footer when
// supplied, per-row Edit/Delete intents, the inline editor for
// the editing tag, eligibility flags suppressing a preset row's
// actions, and the seeded failed-operation alert. Hosts' tags
// query, mutations, hex ↔ color-name conversion, and
// changed-fields-only save stay covered by web's/native's tests.
describe('TagsPage', () => {
  test('renders the title, create form, and tag rows', async () => {
    await renderWithProviders(<TagsPage {...baseProps} />);
    expect(screen.getByText('Tags')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Baking')).toBeInTheDocument();
    expect(screen.getByText('Weeknight')).toBeInTheDocument();
    expect(screen.getByText('Comfort food')).toBeInTheDocument();
    expect(screen.getByText('Freezer-friendly')).toBeInTheDocument();
    expect(
      screen.getByRole('button', {name: 'Add'}),
    ).toBeInTheDocument();
  });

  test('renders the admin nav with Tags current and the footer when supplied', async () => {
    await renderWithProviders(
      <TagsPage
        {...baseProps}
        adminNav={adminTagsNavFixture}
        footer={eciperayFooterFixture}
      />,
    );
    expect(
      screen.getByRole('link', {name: 'Data Quality'}),
    ).toHaveAttribute('href', '/admin/data-quality');
    expect(screen.getByRole('link', {name: 'Tags'})).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(screen.getByText('Privacy Policy')).toBeInTheDocument();
  });

  test('reports the Edit and Delete intents for a row', async () => {
    const onStartEdit = jest.fn();
    const onDelete = jest.fn();
    await renderWithProviders(
      <TagsPage {...baseProps} onStartEdit={onStartEdit} onDelete={onDelete} />,
    );
    const [editButton] = screen.getAllByText('Edit');
    if (!editButton) throw new Error('expected an Edit button');
    fireEvent.click(editButton);
    expect(onStartEdit).toHaveBeenCalledWith(tagsFixture.tags[0]);
    const [deleteButton] = screen.getAllByText('Delete');
    if (!deleteButton) throw new Error('expected a Delete button');
    fireEvent.click(deleteButton);
    expect(onDelete).toHaveBeenCalledWith('tag-1');
  });

  test('renders the inline editor for the editing tag and reports Save/Cancel', async () => {
    const onSaveEdit = jest.fn();
    const onCancelEdit = jest.fn();
    await renderWithProviders(
      <TagsPage
        {...baseProps}
        editingTagId="tag-1"
        editName="Weeknight"
        editColor="green"
        onStartEdit={() => { /* noop */ }}
        onEditNameChange={() => { /* noop */ }}
        onEditColorChange={() => { /* noop */ }}
        onSaveEdit={onSaveEdit}
        onCancelEdit={onCancelEdit}
      />,
    );
    expect(screen.getByDisplayValue('Weeknight')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', {name: 'Save'}));
    expect(onSaveEdit).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', {name: 'Cancel'}));
    expect(onCancelEdit).toHaveBeenCalledTimes(1);
  });

  test('renders no Edit or Delete action for an ineligible preset row', async () => {
    await renderWithProviders(
      <TagsPage
        {...baseProps}
        tags={[
          {
            id: 'tag-preset',
            name: 'Preset',
            color: 'gray',
            canEdit: false,
            canDelete: false,
          },
        ]}
        onStartEdit={() => { /* noop */ }}
      />,
    );
    expect(screen.getByText('Preset')).toBeInTheDocument();
    expect(screen.queryByText('Edit')).toBeNull();
    expect(screen.queryByText('Delete')).toBeNull();
  });

  test('renders the seeded failed-operation alert', async () => {
    await renderWithProviders(
      <TagsPage {...baseProps} initialFailedOperation="create" />,
    );
    expect(
      screen.getByText("Couldn't create the tag. Please try again."),
    ).toBeInTheDocument();
  });
});
