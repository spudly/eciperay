import {useSortable} from '@dnd-kit/sortable';
import {CSS} from '@dnd-kit/utilities';
import type {ReactNode} from 'react';

import {dragRowOpacity} from './sortableDrag.js';

type Props = {rowKey: string; label: string; grip: ReactNode};

/**
 * The web host's dnd-kit drag activator for one DS recipe-form row (B7 T5,
 * eciperay#555; grip visual adopted in #671): Stephen's 2026-11-26 boundary
 * revision (design-system#878/#926) — the DS owns the handle VISUAL and the
 * host keeps only the drag behavior. The DS list views pass their rendered
 * grip (DragHandleView) into `renderDragHandle` as the third argument; this
 * component renders that grip inside the row's sortable activator button and
 * holds no grip styling or label text of its own. (@spudly/ui 17 removed
 * the DragActivatorView root export — DS #1046 — so the host activator
 * button is back; this is the v17 adoption needed by #891.) The host's single
 * DndContext (in RecipeFormHost) routes the drag-end back to the owning list
 * as a new rows array via sortableDrag.ts.
 */
export const SortableDragHandle = ({rowKey, label, grip}: Props) => {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({id: rowKey});

  return (
    <button
      ref={node => {
        setNodeRef(node);
        setActivatorNodeRef(node);
      }}
      type="button"
      aria-label={label}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        cursor: 'grab',
        border: 'none',
        backgroundColor: 'transparent',
        padding: 0,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        opacity: dragRowOpacity(isDragging),
      }}
      {...attributes}
      {...listeners}
    >
      {grip}
    </button>
  );
};
