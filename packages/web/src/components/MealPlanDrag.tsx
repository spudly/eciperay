import {
  mealPlanDayDropId,
  mealPlanEntryDragId,
  mealPlanMealDropId,
} from '@eciperay/client';
import {useDraggable, useDroppable} from '@dnd-kit/core';
import {CSS} from '@dnd-kit/utilities';
import {DragActivatorView} from '@spudly/ui';
import type {ReactNode} from 'react';

import {dragRowOpacity} from './recipe/sortableDrag.js';

/**
 * The web host's dnd-kit bindings for the DS MealPlanDetailPage's
 * drag render props (#646, tranche 4 — DS #965): the DS owns the
 * grip visual (DragHandleView) and the drop-target outline state
 * (`isDropTarget` / `isDropActive` on the day/entry models); these
 * components keep only the drag behavior, exactly as
 * SortableDragHandle does for the recipe form (#926). The single
 * DndContext lives in MealPlanDetailPage (the page host), which
 * translates drag-end into the shared client drag core
 * (mealPlanDrag.ts) — drag ids are the core's encodings verbatim.
 *
 * Each activator is the DS DragActivatorView (#983): it owns the
 * activator surface and its grip, carries the accessible name, and
 * forwards the dnd-kit listeners/attributes and node ref it is
 * handed (PointerSensor + KeyboardSensor in the host context), so
 * drag is never the only path: keyboard drag works through the
 * same handle, and the "Move to day…" picker beside the page
 * covers pointer-free moves. The grip the DS page renders for the
 * host's render prop is superseded by the view's own grip, so the
 * render props no longer pass it through.
 */
export const MealPlanDragHandle = ({
  dragId,
  label,
}: {
  dragId: string;
  label: string;
}) => {
  const {attributes, listeners, setNodeRef, transform, isDragging} =
    useDraggable({id: dragId});
  return (
    <DragActivatorView
      accessibilityLabel={label}
      dragTransform={CSS.Translate.toString(transform)}
      dragOpacity={dragRowOpacity(isDragging)}
      isDragging={isDragging}
      activatorProps={{...attributes, ...listeners, ref: setNodeRef}}
    />
  );
};

/**
 * Wrap one day's rendered column in the host's droppable node
 * (the DS `renderDayDropTarget` prop). The droppable id is the
 * client core's day drop id for the day's `YYYY-MM-DD` id.
 */
export const MealPlanDayDropTarget = ({
  dayId,
  children,
}: {
  dayId: string;
  children: ReactNode;
}) => {
  const {setNodeRef} = useDroppable({id: mealPlanDayDropId(dayId)});
  // A real box (not display:contents): dnd-kit measures the
  // droppable node's rect for collision detection.
  return <div ref={setNodeRef}>{children}</div>;
};

/**
 * Wrap one entry's rendered content in the host's droppable
 * node(s) (the DS `renderEntryDropTarget` prop). An entry is two
 * drop targets at once: dropping another ENTRY on it inserts
 * before it (the core's `entry:` drop id), and dropping a recipe
 * entry or meal MEMBER on a MEAL entry joins that meal (the
 * core's `meal:` drop id) — the drag-end outcome resolver tells
 * the shapes apart by the active id, so both registrations share
 * this wrapper. Non-meal entries register only the entry id.
 */
export const MealPlanEntryDropTarget = ({
  clientKey,
  isMeal,
  children,
}: {
  clientKey: string;
  isMeal: boolean;
  children: ReactNode;
}) => {
  const entryDrop = useDroppable({id: mealPlanEntryDragId(clientKey)});
  const mealDrop = useDroppable({
    id: mealPlanMealDropId(clientKey),
    disabled: !isMeal,
  });
  return (
    <div
      ref={node => {
        entryDrop.setNodeRef(node);
        mealDrop.setNodeRef(node);
      }}
    >
      {children}
    </div>
  );
};
