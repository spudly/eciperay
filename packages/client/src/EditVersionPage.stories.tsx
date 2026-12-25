import type {Meta, StoryObj} from '@storybook/react-vite';
import {useState, type FC} from 'react';
import {Text} from 'tamagui';

import {eciperayFooterFixture} from './editVersionFixtures.js';
import {EditVersionPage} from './EditVersionPage.js';

/**
 * Stories for the migrated EditVersionPage (#999, DS #1137) — the full
 * inlined host copy of the DS page — adapted from
 * spudly/design-system `main` beside the page copy; they run in the web host's
 * Storybook, which globs @eciperay/client stories (#1033). Adaptation: the DS
 * RecipeFormPage shell children become a placeholder (the form is
 * host-composed — web's RecipeFormHost / native's RecipeForm, neither a
 * client module); the subject is the shell (heading, banner, change summary,
 * edit-name field, not-editable state), and the OUTER page owns the footer.
 */
const meta: Meta<typeof EditVersionPage> = {
  title: 'Pages/EditVersionPage',
  component: EditVersionPage,
};

export default meta;
type Story = StoryObj<typeof EditVersionPage>;

type ShellWithEditNameProps = Record<string, never>;

const ShellWithEditName: FC<ShellWithEditNameProps> = () => {
  const [editName, setEditName] = useState('');
  return (
    <EditVersionPage
      footer={eciperayFooterFixture}
      versionNumber={2}
      changeSummary="Reduced sugar and added citrus."
      editName={editName}
      onEditNameChange={setEditName}
    >
      <Text>Recipe form (host-composed)</Text>
    </EditVersionPage>
  );
};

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
        <Text>Recipe form (host-composed)</Text>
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
