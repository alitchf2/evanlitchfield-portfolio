import { z } from 'zod'

const MB = 1024 * 1024

/** What may be uploaded where. Photos are converted to WebP in the browser first. */
export const uploadRules = {
  home: { contentType: 'image/webp', extension: 'webp', maxBytes: 8 * MB },
  about: { contentType: 'image/webp', extension: 'webp', maxBytes: 8 * MB },
  gallery: { contentType: 'image/webp', extension: 'webp', maxBytes: 8 * MB },
  resume: { contentType: 'application/pdf', extension: 'pdf', maxBytes: 10 * MB },
} as const

export type UploadFolder = keyof typeof uploadRules

export const uploadRequestSchema = z.object({
  folder: z.enum(Object.keys(uploadRules) as [UploadFolder, ...UploadFolder[]]),
  /** The name visitors get when they download the resume. */
  fileName: z.string().trim().min(1).max(200).optional(),
})
export type UploadRequest = z.infer<typeof uploadRequestSchema>

/** Where and how the browser should send the file. */
export interface UploadTicket {
  key: string
  url: string
  fields: Record<string, string>
}
