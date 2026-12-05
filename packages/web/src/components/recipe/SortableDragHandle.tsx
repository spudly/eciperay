import {useSortable} from '@dnd-kit/sortable';
import {CSS} from '@dnd-kit/utilities';
import {DragActivatorView} from '@spudly/ui';

import {dragRowOpacity} from './sortableDrag.js';

type Props = {rowKey: string; label: string};

/**
 * The web host's dnd-kit drag activator for one DS recipe-form row (B7 T5,
 * eciperay#555): Stephen's 2026-11-26 boundary revision
 * (design-system#878/#926) — the DS owns the handle VISUAL and the
 * host keeps only the drag behavior. Since design-system#983 the DS
 * also owns the activator surface itself (DragActivatorView: button
 * reset, grab cursor, grip, touch-action); this component supplies
 * only the drag state (transform/transition/opacity) as semantic
 * props and forwards the sortable wiring (attributes, listeners,
 * and the shared node/activator ref) through `activatorProps`. The
 * grip the DS list views render for `renderDragHandle` is
 * superseded by the view's own grip, so it is no longer passed
 * through. The host's single DndContext (in RecipeFormHost) routes
 * the drag-end back to the owning list as a new rows array via
 * sortableDrag.ts.
 */
export const SortableDragHandle = ({rowKey, label}: Props) => {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({id: rowKey});

  const setRefs = (node: HTMLElement | null) => {
    setNodeRef(node);
    setActivatorNodeRef(node);
  };

  return (
    <DragActivatorView
      accessibilityLabel={label}
      dragTransform={CSS.Transform.toString(transform)}
      dragTransition={transition}
      dragOpacity={dragRowOpacity(isDragging)}
      isDragging={isDragging}
      activatorProps={{...attributes, ...listeners, ref: setRefs}}
    />
  );
};
