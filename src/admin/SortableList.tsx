import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import type { ReactNode } from 'react'

interface SortableListProps<T extends { id: string }> {
  items: T[]
  onChange: (items: T[]) => void
  /** Names an item for screen readers and button labels. */
  describe: (item: T, index: number) => string
  render: (item: T, index: number) => ReactNode
  /** Whether the item at `from` may move to `to`. Everything may move if left out. */
  allowMove?: (from: number, to: number) => boolean
  /** Called when a drag ends somewhere `allowMove` refuses. */
  onBlocked?: (item: T) => void
}

function Row({ id, label, index, canUp, canDown, move, children }: {
  id: string
  label: string
  index: number
  canUp: boolean
  canDown: boolean
  move: (from: number, to: number) => void
  children: ReactNode
}) {
  const fixed = !canUp && !canDown
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } =
    useSortable({ id, disabled: { draggable: fixed, droppable: false } })
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={`flex gap-2 rounded border border-stone-300 bg-white p-2 ${isDragging ? 'relative z-10 shadow-lg' : ''}`}
    >
      {/* Something that can't move gets no controls, but keeps the width so rows line up. */}
      {fixed ? (
        <div className="w-9 flex-none" />
      ) : (
      <div className="flex w-9 flex-none flex-col items-center gap-1">
        <button
          type="button"
          ref={setActivatorNodeRef}
          {...attributes}
          {...listeners}
          aria-label={`Drag to reorder: ${label}`}
          className="grid min-h-11 w-9 cursor-grab touch-none place-items-center rounded text-stone-600 hover:bg-stone-100"
        >
          <svg width="14" height="20" viewBox="0 0 14 20" aria-hidden="true" fill="currentColor">
            {[3, 10, 17].flatMap((y) => [3, 11].map((x) => <circle key={`${x}${y}`} cx={x} cy={y} r="2" />))}
          </svg>
        </button>
        <button
          type="button"
          aria-label={`Move up: ${label}`}
          disabled={!canUp}
          onClick={() => move(index, index - 1)}
          className="min-h-9 w-9 rounded hover:bg-stone-100 disabled:opacity-30"
        >
          <span aria-hidden="true">▲</span>
        </button>
        <button
          type="button"
          aria-label={`Move down: ${label}`}
          disabled={!canDown}
          onClick={() => move(index, index + 1)}
          className="min-h-9 w-9 rounded hover:bg-stone-100 disabled:opacity-30"
        >
          <span aria-hidden="true">▼</span>
        </button>
      </div>
      )}
      <div className="min-w-0 flex-1">{children}</div>
    </li>
  )
}

/** A list that can be reordered by dragging, by keyboard, or with the arrow buttons. */
export default function SortableList<T extends { id: string }>({
  items,
  onChange,
  describe,
  render,
  allowMove = () => true,
  onBlocked,
}: SortableListProps<T>) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )
  const move = (from: number, to: number) => onChange(arrayMove(items, from, to))
  const finish = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return
    const from = items.findIndex((item) => item.id === active.id)
    const to = items.findIndex((item) => item.id === over.id)
    if (allowMove(from, to)) move(from, to)
    else onBlocked?.(items[from])
  }
  const label = (id: unknown) => {
    const index = items.findIndex((item) => item.id === id)
    return index === -1 ? 'item' : describe(items[index], index)
  }
  const position = (id: unknown) => items.findIndex((item) => item.id === id) + 1
  const allowed = (active: unknown, over: unknown) =>
    allowMove(position(active) - 1, position(over) - 1)

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={finish}
      accessibility={{
        announcements: {
          onDragStart: ({ active }) => `Picked up ${label(active.id)}.`,
          onDragOver: ({ active, over }) =>
            over
              ? `${label(active.id)} is now at position ${position(over.id)} of ${items.length}.${allowed(active.id, over.id) ? '' : " It can't be dropped here."}`
              : undefined,
          onDragEnd: ({ active, over }) =>
            over && !allowed(active.id, over.id)
              ? `${label(active.id)} can't go there, so it stayed where it was.`
              : over
                ? `Dropped ${label(active.id)} at position ${position(over.id)}.`
                : `Dropped ${label(active.id)}.`,
          onDragCancel: ({ active }) => `Cancelled moving ${label(active.id)}.`,
        },
        screenReaderInstructions: {
          draggable:
            'Press space or enter to pick up. Use the arrow keys to move, space or enter to drop, and escape to cancel.',
        },
      }}
    >
      <SortableContext items={items} strategy={verticalListSortingStrategy}>
        <ul className="space-y-2">
          {items.map((item, index) => (
            <Row
              key={item.id}
              id={item.id}
              label={describe(item, index)}
              index={index}
              canUp={index > 0 && allowMove(index, index - 1)}
              canDown={index < items.length - 1 && allowMove(index, index + 1)}
              move={move}
            >
              {render(item, index)}
            </Row>
          ))}
        </ul>
      </SortableContext>
    </DndContext>
  )
}
