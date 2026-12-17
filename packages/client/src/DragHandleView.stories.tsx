import type {Meta, StoryObj} from '@storybook/react-vite';

import {DragHandleView} from './DragHandleView.js';

/**
 * Stories for DragHandleView (#1128 tranche 2 backfill): the six-dot
 * grip visual for reorderable rows — the view renders only the grip;
 * the host supplies the drag behavior around it. They run in the web
 * host's Storybook, which globs @eciperay/client stories since #1033.
 */
const meta: Meta<typeof DragHandleView> = {
  title: 'Components/DragHandleView',
  component: DragHandleView,
};

export default meta;
type Story = StoryObj<typeof DragHandleView>;

export const Default: Story = {};

export const CustomLabel: Story = {
  args: {accessibilityLabel: 'Drag to reorder this meal'},
};
