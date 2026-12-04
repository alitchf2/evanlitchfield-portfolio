import { useState } from 'react'
import type { UploadFolder } from '../shared/content/uploads.ts'
import { FileProblem, photoProblem, PHOTO_TYPES, processImage } from './images.ts'
import { Button, FilePicker, Notice } from './ui.tsx'

export interface Image {
  key: string
  width: number
  height: number
}

interface ImageFieldProps {
  label: string
  value: Image | null
  onChange: (image: Image | null) => void
  folder: UploadFolder
  maxEdge: number
  addFile: (blob: Blob, folder: UploadFolder) => string
  fileUrl: (key: string) => string
}

/** Choose, replace, or remove one photo. */
export default function ImageField(props: ImageFieldProps) {
  const { label, value, onChange, folder, maxEdge, addFile, fileUrl } = props
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')

  const choose = async ([file]: File[]) => {
    if (!file) return
    const issue = photoProblem(file)
    if (issue) return setProblem(issue)
    setProblem('')
    setBusy(true)
    try {
      const [image] = await processImage(file, maxEdge)
      onChange({ key: addFile(image.blob, folder), width: image.width, height: image.height })
    } catch (error) {
      setProblem(error instanceof FileProblem ? error.message : "This photo couldn't be prepared.")
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-3">
      <p className="font-medium">{label}</p>
      {value && (
        <img
          src={fileUrl(value.key)}
          alt={`Chosen ${label.toLowerCase()}`}
          className="max-h-56 rounded border border-stone-300 object-contain"
        />
      )}
      <div className="flex flex-wrap gap-2">
        <FilePicker
          label={busy ? 'Preparing photo...' : value ? 'Replace photo' : 'Choose photo'}
          accept={PHOTO_TYPES}
          onFiles={(files) => void choose(files)}
          disabled={busy}
        />
        {value && (
          <Button tone="danger" onClick={() => onChange(null)}>
            Remove photo
          </Button>
        )}
      </div>
      <p className="text-sm text-stone-600">JPEG, PNG, or WebP, up to 25 MB.</p>
      {problem && <Notice tone="error">{problem}</Notice>}
    </div>
  )
}
