import {
  mealPlanDayDropId,
  mealPlanEntryDragId,
  mealPlanMealDropId,
} from '@eciperay/client';
import {useDraggable, useDroppable} from '@dnd-kit/core';
import {CSS} from '@dnd-kit/utilities';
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
 * Each activator is a real button carrying the grip, an accessible
 * name, and the dnd-kit listeners/attributes (PointerSensor +
 * KeyboardSensor in the host context), so drag is never the only
 * path: keyboard drag works through the same handle, and the
 * "Move to day…" picker beside the page covers pointer-free moves.
 * (@spudly/ui 17 removed the DragActivatorView root export —
 * DS #1046 — so the host activator button is back; this is the
 * v17 adoption needed by #891.)
 */
export const MealPlanDragHandle = ({
  dragId,
  label,
  grip,
}: {
  dragId: string;
  label: string;
  grip: ReactNode;
}) => {
  const {attributes, listeners, setNodeRef, transform, isDragging} =
    useDraggable({id: dragId});
  return (
    <button
      ref={setNodeRef}
      type="button"
      aria-label={label}
      style={{
        transform: CSS.Translate.toString(transform),
        cursor: 'grab',
        border: 'none',
        backgroundColor: 'transparent',
        padding: 0,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        opacity: dragRowOpacity(isDragging),
        touchAction: 'none',
      }}
      {...attributes}
      {...listeners}
    >
      {grip}
    </button>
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
