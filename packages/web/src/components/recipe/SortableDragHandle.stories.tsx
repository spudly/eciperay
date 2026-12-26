import {DndContext} from '@dnd-kit/core';
import {SortableContext} from '@dnd-kit/sortable';
import type {Meta, StoryObj} from '@storybook/react-vite';
import {Text} from '@spudly/ui/widgets/data/Text';

import {SortableDragHandle} from './SortableDragHandle.js';

/**
 * Stories for SortableDragHandle (#1128 tranche 3 backfill): the
 * web host's dnd-kit sortable activator for one DS recipe-form
 * row (#555) — the DS grip visual renders inside the host's
 * activator button, composed here inside the DndContext +
 * SortableContext the RecipeFormHost supplies. The grip is a
 * stand-in for the DragHandleView the DS list views pass in.
 */
const meta: Meta<typeof SortableDragHandle> = {
  title: 'Hosts/Web/SortableDragHandle',
  component: SortableDragHandle,
};

export default meta;
type Story = StoryObj<typeof SortableDragHandle>;

export const Default: Story = {
  render: () => (
    <DndContext>
      <SortableContext items={['row-1']}>
        <SortableDragHandle
          rowKey="row-1"
          label="Drag to reorder this ingredient"
          grip={<Text>⠿</Text>}
        />
      </SortableContext>
    </DndContext>
  ),
};
