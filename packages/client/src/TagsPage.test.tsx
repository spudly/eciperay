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
  onNameChange: () => {
    /* noop */
  },
  onColorChange: () => {
    /* noop */
  },
  onCreate: () => {
    /* noop */
  },
  onDelete: () => {
    /* noop */
  },
};

// Dedicated tests for the migrated TagsPage host module (#1021,
// DS #1137; per DS #1103 its own test file): the host module
// renders the copied page implementation — title,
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
    expect(screen.getByRole('button', {name: 'Add'})).toBeInTheDocument();
  });

  test('renders the admin nav with Tags current and the footer when supplied', async () => {
    await renderWithProviders(
      <TagsPage
        {...baseProps}
        adminNav={adminTagsNavFixture}
        footer={eciperayFooterFixture}
      />,
    );
    expect(screen.getByRole('link', {name: 'Data Quality'})).toHaveAttribute(
      'href',
      '/admin/data-quality',
    );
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
      <TagsPage
        {...baseProps}
        onStartEdit={onStartEdit}
        onDelete={onDelete}
      />,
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
        onStartEdit={() => {
          /* noop */
        }}
        onEditNameChange={() => {
          /* noop */
        }}
        onEditColorChange={() => {
          /* noop */
        }}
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
        onStartEdit={() => {
          /* noop */
        }}
      />,
    );
    expect(screen.getByText('Preset')).toBeInTheDocument();
    expect(screen.queryByText('Edit')).toBeNull();
    expect(screen.queryByText('Delete')).toBeNull();
  });

  test('renders the seeded failed-operation alert', async () => {
    await renderWithProviders(
      <TagsPage
        {...baseProps}
        initialFailedOperation="create"
      />,
    );
    expect(
      screen.getByText("Couldn't create the tag. Please try again."),
    ).toBeInTheDocument();
  });

  test('reports the create intent when Add is pressed', async () => {
    const onCreate = jest.fn();
    await renderWithProviders(
      <TagsPage
        {...baseProps}
        onCreate={onCreate}
      />,
    );
    fireEvent.click(screen.getByRole('button', {name: 'Add'}));
    expect(onCreate).toHaveBeenCalledTimes(1);
  });

  test('disables Add while the name is blank or creation is in flight', async () => {
    await renderWithProviders(
      <TagsPage
        {...baseProps}
        name=""
      />,
    );
    expect(screen.getByRole('button', {name: 'Add'})).toBeDisabled();
  });

  test('disables Add while creation is in flight', async () => {
    await renderWithProviders(
      <TagsPage
        {...baseProps}
        isCreating
      />,
    );
    expect(screen.getByRole('button', {name: 'Add'})).toBeDisabled();
  });

  test('surfaces the create failure alert when the handler returns false', async () => {
    await renderWithProviders(
      <TagsPage
        {...baseProps}
        onCreate={() => false}
      />,
    );
    fireEvent.click(screen.getByRole('button', {name: 'Add'}));
    expect(
      await screen.findByText("Couldn't create the tag. Please try again."),
    ).toBeInTheDocument();
  });

  test('surfaces the delete failure alert when the handler rejects', async () => {
    await renderWithProviders(
      <TagsPage
        {...baseProps}
        onDelete={() => Promise.reject(new Error('network down'))}
      />,
    );
    const [deleteButton] = screen.getAllByText('Delete');
    if (!deleteButton) throw new Error('expected a Delete button');
    fireEvent.click(deleteButton);
    expect(
      await screen.findByText("Couldn't delete the tag. Please try again."),
    ).toBeInTheDocument();
  });

  test('dismisses the failed-operation alert', async () => {
    await renderWithProviders(
      <TagsPage
        {...baseProps}
        initialFailedOperation="delete"
      />,
    );
    expect(
      screen.getByText("Couldn't delete the tag. Please try again."),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', {name: 'Dismiss'}));
    expect(
      screen.queryByText("Couldn't delete the tag. Please try again."),
    ).toBeNull();
  });

  test('reports edit-form name and color changes', async () => {
    const onEditNameChange = jest.fn();
    const onEditColorChange = jest.fn();
    await renderWithProviders(
      <TagsPage
        {...baseProps}
        editingTagId="tag-1"
        editName="Weeknight"
        onStartEdit={() => {
          /* noop */
        }}
        onEditNameChange={onEditNameChange}
        onEditColorChange={onEditColorChange}
        onSaveEdit={() => {
          /* noop */
        }}
        onCancelEdit={() => {
          /* noop */
        }}
      />,
    );
    fireEvent.change(screen.getByLabelText('Rename tag Weeknight'), {
      target: {value: 'Weeknight!'},
    });
    expect(onEditNameChange).toHaveBeenCalledWith('Weeknight!');
    const [, editSwatch] = screen.getAllByRole('button', {
      name: 'Select color blue',
    });
    if (!editSwatch) throw new Error('expected an edit-form color swatch');
    fireEvent.click(editSwatch);
    expect(onEditColorChange).toHaveBeenCalledWith('blue');
  });

  test('tolerates the inline editor without the optional edit handlers', async () => {
    await renderWithProviders(
      <TagsPage
        {...baseProps}
        editingTagId="tag-1"
        editName="Weeknight"
      />,
    );
    fireEvent.change(screen.getByLabelText('Rename tag Weeknight'), {
      target: {value: 'Weeknight!'},
    });
    const [, editSwatch] = screen.getAllByRole('button', {
      name: 'Select color blue',
    });
    if (!editSwatch) throw new Error('expected an edit-form color swatch');
    fireEvent.click(editSwatch);
    fireEvent.click(screen.getByRole('button', {name: 'Save'}));
    fireEvent.click(screen.getByRole('button', {name: 'Cancel'}));
    expect(screen.getByDisplayValue('Weeknight')).toBeInTheDocument();
  });

  test('disables the edit actions while the save is in flight', async () => {
    await renderWithProviders(
      <TagsPage
        {...baseProps}
        editingTagId="tag-1"
        editName="Weeknight"
        isUpdating
        onStartEdit={() => {
          /* noop */
        }}
        onSaveEdit={() => {
          /* noop */
        }}
        onCancelEdit={() => {
          /* noop */
        }}
      />,
    );
    expect(screen.getByRole('button', {name: 'Save'})).toBeDisabled();
    expect(screen.getByRole('button', {name: 'Cancel'})).toBeDisabled();
  });

  test('renders the loading skeleton rows in place of the tag list', async () => {
    await renderWithProviders(
      <TagsPage
        {...baseProps}
        loading
        onStartEdit={() => {
          /* noop */
        }}
      />,
    );
    // The title and create form stay rendered; the list region
    // holds skeleton rows whose ghost actions render as nameless
    // bones (Edit and Delete per row when Edit is wired).
    expect(screen.getByText('Tags')).toBeInTheDocument();
    expect(screen.queryByText('Weeknight')).toBeNull();
    const bones = screen
      .getAllByRole('button', {hidden: true})
      .filter(button => !button.getAttribute('aria-label'));
    expect(bones).toHaveLength(6);
  });

  test('renders the loading skeleton rows without an Edit bone when edit is not wired', async () => {
    await renderWithProviders(
      <TagsPage
        {...baseProps}
        loading
      />,
    );
    const bones = screen
      .getAllByRole('button', {hidden: true})
      .filter(button => !button.getAttribute('aria-label'));
    expect(bones).toHaveLength(3);
  });
});
