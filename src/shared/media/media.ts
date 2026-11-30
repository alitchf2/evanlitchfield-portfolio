import { createContext, useContext } from 'react'

export type ResolveMedia = (key: string) => string

const base = (import.meta.env.VITE_MEDIA_URL ?? '').replace(/\/$/, '')

/** Turns a stored file key into a URL. Admin previews and demo mode replace this. */
export const MediaContext = createContext<ResolveMedia>((key) => `${base}/${key}`)

export function useMedia(): ResolveMedia {
  return useContext(MediaContext)
}
