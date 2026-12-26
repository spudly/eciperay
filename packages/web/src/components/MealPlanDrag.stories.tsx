import {DndContext} from '@dnd-kit/core';
import type {Meta, StoryObj} from '@storybook/react-vite';
import {Text} from '@spudly/ui/widgets/data/Text';

import {
  MealPlanDayDropTarget,
  MealPlanDragHandle,
  MealPlanEntryDropTarget,
} from './MealPlanDrag.js';

/**
 * Stories for MealPlanDrag (#1128 tranche 3 backfill): the web
 * host's dnd-kit bindings for the DS MealPlanDetailPage's drag
 * render props (#646) — the drag handle activator and the day /
 * entry drop targets, composed inside one DndContext the way the
 * page host composes them. The grip is a stand-in for the DS
 * DragHandleView the page passes in.
 */
const meta: Meta<typeof MealPlanDragHandle> = {
  title: 'Hosts/Web/MealPlanDrag',
  component: MealPlanDragHandle,
};

export default meta;
type Story = StoryObj<typeof MealPlanDragHandle>;

export const HandleInDropTargets: Story = {
  render: () => (
    <DndContext>
      <MealPlanDayDropTarget dayId="2026-12-21">
        <MealPlanEntryDropTarget
          clientKey="entry-1"
          isMeal
        >
          <MealPlanDragHandle
            dragId="entry:entry-1"
            label="Drag to move this meal"
            grip={<Text>⠿</Text>}
          />
          <Text>Creamy Tuscan Garlic Chicken</Text>
        </MealPlanEntryDropTarget>
      </MealPlanDayDropTarget>
    </DndContext>
  ),
};

export const RecipeEntryDropTarget: Story = {
  render: () => (
    <DndContext>
      <MealPlanEntryDropTarget
        clientKey="entry-2"
        isMeal={false}
      >
        <Text>Garden Salad</Text>
      </MealPlanEntryDropTarget>
    </DndContext>
  ),
};
