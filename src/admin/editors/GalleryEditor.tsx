import {
  closestCenter,
  DndContext,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import { arrayMove, rectSortingStrategy, SortableContext, useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { useRef, useState } from 'react'
import type { PageContent } from '../../shared/content/schemas.ts'
import { FileProblem, photoProblem, PHOTO_TYPES, processImage } from '../images.ts'
import { newId } from '../ids.ts'
import type { EditorProps } from '../PageEditor.tsx'
import { Button, Dialog, FilePicker, Notice, Panel, TextField } from '../ui.tsx'

type Photo = PageContent['gallery']['photos'][number]

const hasCaption = (photo: Photo) => Boolean(photo.caption?.trim())

function Tile({ photo, number, src, onOpen }: {
  photo: Photo
  number: number
  src: string
  onOpen: () => void
}) {
  // Dragging is by mouse or touch; keyboard users reorder inside the photo's box.
  const { listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: photo.id })
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={isDragging ? 'relative z-10' : undefined}
    >
      <button
        type="button"
        {...listeners}
        onClick={onOpen}
        aria-label={`Photo ${number}${hasCaption(photo) ? `: ${photo.caption}` : ', no caption'}`}
        className={`group relative block aspect-square w-full cursor-grab overflow-hidden rounded border border-stone-300 bg-stone-200 ${isDragging ? 'shadow-xl ring-2 ring-[#4d0f1b]' : ''}`}
      >
        <img src={src} alt="" draggable={false} className="size-full object-cover" />
        {hasCaption(photo) && (
          <span className="pointer-events-none absolute inset-x-0 bottom-0 line-clamp-3 bg-black/75 p-1.5 text-left text-xs text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
            {photo.caption}
          </span>
        )}
      </button>
    </li>
  )
}

export default function GalleryEditor({ draft, setDraft, addFile, fileUrl }: EditorProps<'gallery'>) {
  const [progress, setProgress] = useState('')
  const [problems, setProblems] = useState<string[]>([])
  const [openId, setOpenId] = useState<string | null>(null)
  const [stepping, setStepping] = useState(false)
  const justDragged = useRef(false)
  const { photos } = draft
  const setPhotos = (update: (photos: Photo[]) => Photo[]) =>
    setDraft((page) => ({ ...page, photos: update(page.photos) }))
  const missing = photos.filter((photo) => !hasCaption(photo))

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    // On touch screens, press and hold to drag, so the page still scrolls.
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 8 } }),
  )
  const finishDrag = ({ active, over }: DragEndEvent) => {
    justDragged.current = true
    setTimeout(() => (justDragged.current = false))
    if (!over || active.id === over.id) return
    setPhotos((list) =>
      arrayMove(list, list.findIndex((p) => p.id === active.id), list.findIndex((p) => p.id === over.id)),
    )
  }

  const add = async (files: File[]) => {
    const found: string[] = []
    for (const [index, file] of files.entries()) {
      setProgress(`Preparing photo ${index + 1} of ${files.length}...`)
      const issue = photoProblem(file)
      if (issue) {
        found.push(issue)
        continue
      }
      try {
        const [large, small] = await processImage(file, 2400, 800)
        const photo: Photo = {
          id: newId(),
          image: {
            key: addFile(large.blob, 'gallery'),
            thumbKey: addFile(small.blob, 'gallery'),
            width: large.width,
            height: large.height,
          },
        }
        setPhotos((list) => [...list, photo])
      } catch (error) {
        found.push(error instanceof FileProblem ? `${file.name}: ${error.message}` : `${file.name} couldn't be prepared.`)
      }
    }
    setProgress('')
    setProblems(found)
  }

  const openIndex = photos.findIndex((photo) => photo.id === openId)
  const open = openIndex === -1 ? null : photos[openIndex]
  const close = () => {
    setOpenId(null)
    setStepping(false)
  }
  // The next photo without a caption after the open one, going round to the start.
  const nextMissing = [...photos.slice(openIndex + 1), ...photos.slice(0, Math.max(openIndex, 0))].find(
    (photo) => !hasCaption(photo),
  )
  const move = (to: number) => setPhotos((list) => arrayMove(list, openIndex, to))

  return (
    <Panel
      title={`Photos (${photos.length})`}
      actions={
        <FilePicker
          label={progress || 'Add photos'}
          accept={PHOTO_TYPES}
          multiple
          disabled={progress !== ''}
          onFiles={(files) => void add(files)}
        />
      }
    >
      {missing.length > 0 && (
        <button
          type="button"
          className="-mt-2 flex min-h-11 items-center gap-2 rounded px-1 font-medium text-[#4d0f1b] hover:underline"
          onClick={() => {
            setStepping(true)
            setOpenId(missing[0].id)
          }}
        >
          Photos without captions ({missing.length})
          <span aria-hidden="true" className="text-xl leading-none">→</span>
        </button>
      )}
      {progress && <p role="status">{progress}</p>}
      {problems.length > 0 && (
        <Notice tone="error">
          <p>Some photos weren't added:</p>
          <ul className="list-disc pl-5">
            {problems.map((problem) => <li key={problem}>{problem}</li>)}
          </ul>
        </Notice>
      )}
      {photos.length === 0 ? (
        <p className="text-stone-600">No photos yet.</p>
      ) : (
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={finishDrag}>
          <SortableContext items={photos} strategy={rectSortingStrategy}>
            <ul className="grid grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))] gap-2" aria-label="Photos">
              {photos.map((photo, index) => (
                <Tile
                  key={photo.id}
                  photo={photo}
                  number={index + 1}
                  src={fileUrl(photo.image.thumbKey ?? photo.image.key)}
                  onOpen={() => {
                    if (!justDragged.current) setOpenId(photo.id)
                  }}
                />
              ))}
            </ul>
          </SortableContext>
        </DndContext>
      )}

      {open && (
        <Dialog title={`Photo ${openIndex + 1} of ${photos.length}`} onClose={close}>
          <img
            src={fileUrl(open.image.key)}
            alt={`Photo ${openIndex + 1}`}
            className="mx-auto max-h-[45svh] rounded object-contain"
          />
          <TextField
            key={open.id}
            label="Caption"
            markOptional={false}
            multiline
            maxLength={500}
            value={open.caption ?? ''}
            onChange={(caption) =>
              setPhotos((list) =>
                list.map((entry) => (entry.id === open.id ? { ...entry, caption: caption || undefined } : entry)),
              )
            }
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-2">
              <Button aria-label="Move earlier" disabled={openIndex === 0} onClick={() => move(openIndex - 1)}>
                <span aria-hidden="true">← </span>Move earlier
              </Button>
              <Button aria-label="Move later" disabled={openIndex === photos.length - 1} onClick={() => move(openIndex + 1)}>
                Move later<span aria-hidden="true"> →</span>
              </Button>
            </div>
            <Button
              tone="danger"
              onClick={() => {
                setPhotos((list) => list.filter((entry) => entry.id !== open.id))
                close()
              }}
            >
              Remove photo
            </Button>
          </div>
          {stepping && (
            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-stone-200 pt-4">
              {nextMissing ? (
                <Button tone="primary" onClick={() => setOpenId(nextMissing.id)}>
                  Next photo without a caption<span aria-hidden="true"> →</span>
                </Button>
              ) : (
                <p role="status" className="font-medium text-green-800">
                  {hasCaption(open) ? 'Every photo has a caption now.' : 'This is the only photo without a caption.'}
                </p>
              )}
            </div>
          )}
        </Dialog>
      )}
    </Panel>
  )
}
