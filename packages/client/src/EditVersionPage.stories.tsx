import type {Meta, StoryObj} from '@storybook/react-vite';
import {useState} from 'react';
import {Text} from 'tamagui';

import {eciperayFooterFixture} from './editVersionFixtures.js';
import {EditVersionPage} from './EditVersionPage.js';

/**
 * Stories for the migrated EditVersionPage (#999, DS #1137),
 * adapted from spudly/design-system `main`
 * (src/pages/eciperay/EditVersionPage.stories.tsx) beside the
 * page copy; they run in the web host's Storybook, which globs
 * @eciperay/client stories since the pages moved there (#1033).
 *
 * Adaptation: the DS stories compose the DS RecipeFormPage as
 * the shell's children, driven by DS-internal recipe-form story
 * props. In the host, the form is host-composed children by
 * design (web's RecipeFormHost / native's RecipeForm — neither
 * is a client module), so the stories render a representative
 * form placeholder in the shell's content slot instead — the
 * stories' subject is the shell: the "Edit Draft (vN)" heading,
 * the imported-draft banner, the change summary, the optional
 * edit-name field, and the not-editable state. Footer ownership
 * follows the DS stories' rule: the OUTER page owns the one
 * footer in the composition.
 */
const meta: Meta<typeof EditVersionPage> = {
  title: 'Pages/EditVersionPage',
  component: EditVersionPage,
};

export default meta;
type Story = StoryObj<typeof EditVersionPage>;

const RECIPE_FORM_LABEL = 'Recipe form (host-composed)';

function ShellWithEditName() {
  const [editName, setEditName] = useState('');
  return (
    <EditVersionPage
      footer={eciperayFooterFixture}
      versionNumber={2}
      changeSummary="Reduced sugar and added citrus."
      editName={editName}
      onEditNameChange={setEditName}
    >
      <Text>{RECIPE_FORM_LABEL}</Text>
    </EditVersionPage>
  );
}

export const WithEditName: Story = {
  render: () => (
    <>
      <ShellWithEditName />
    </>
  ),
};

export const Default: Story = {
  render: () => (
    <>
      <EditVersionPage
        footer={eciperayFooterFixture}
        versionNumber={2}
        changeSummary="Reduced sugar and added citrus."
        showImportBanner
        parentVersionNumber={1}
      >
        <Text>{RECIPE_FORM_LABEL}</Text>
      </EditVersionPage>
    </>
  ),
};

export const NotEditable: Story = {
  render: () => (
    <>
      <EditVersionPage
        footer={eciperayFooterFixture}
        versionNumber={1}
        notEditable
        backHref="/recipes/1"
      />
    </>
  ),
};
