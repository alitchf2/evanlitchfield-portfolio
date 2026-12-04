/** Photos are shrunk and converted to WebP in the browser before upload. */

export const MAX_PHOTO_BYTES = 25 * 1024 * 1024
export const MAX_PDF_BYTES = 10 * 1024 * 1024
export const PHOTO_TYPES = 'image/jpeg,image/png,image/webp'

export interface ProcessedImage {
  blob: Blob
  width: number
  height: number
}

export class FileProblem extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'FileProblem'
  }
}

/** Explains why a photo can't be used, or returns null. */
export function photoProblem(file: File): string | null {
  if (/\.hei[cf]$/i.test(file.name) || /hei[cf]/i.test(file.type)) {
    return `${file.name} is an iPhone HEIC photo. Export or share it as a JPEG, then try again.`
  }
  if (!PHOTO_TYPES.split(',').includes(file.type)) {
    return `${file.name} isn't a JPEG, PNG, or WebP photo.`
  }
  if (file.size > MAX_PHOTO_BYTES) return `${file.name} is larger than 25 MB.`
  return null
}

export function pdfProblem(file: File): string | null {
  if (file.type !== 'application/pdf' && !/\.pdf$/i.test(file.name)) {
    return `${file.name} isn't a PDF.`
  }
  if (file.size > MAX_PDF_BYTES) return `${file.name} is larger than 10 MB.`
  return null
}

/**
 * Makes one copy per size, each with its longest side at most that many pixels,
 * keeping the photo's rotation. The photo is opened once: opening the same file
 * twice at the same time fails in some browsers.
 */
export async function processImage(file: Blob, ...maxEdges: number[]): Promise<ProcessedImage[]> {
  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch {
    throw new FileProblem("This photo couldn't be opened. It may be damaged.")
  }
  try {
    const results: ProcessedImage[] = []
    for (const maxEdge of maxEdges) results.push(await resize(bitmap, maxEdge))
    return results
  } finally {
    bitmap.close()
  }
}

async function resize(bitmap: ImageBitmap, maxEdge: number): Promise<ProcessedImage> {
  const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height))
  const width = Math.max(1, Math.round(bitmap.width * scale))
  const height = Math.max(1, Math.round(bitmap.height * scale))
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')!
  context.imageSmoothingQuality = 'high'
  context.drawImage(bitmap, 0, 0, width, height)
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/webp', 0.86))
  // Browsers that can't make WebP silently return PNG instead.
  if (!blob || blob.type !== 'image/webp') {
    throw new FileProblem(
      "This browser can't prepare photos. Use an up-to-date Chrome, Edge, Firefox, or Safari.",
    )
  }
  return { blob, width, height }
}
