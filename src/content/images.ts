import manifest from './images.generated.json'

export interface ImageEntry {
  /** Content hash baked into every file name (cache-busting). */
  hash: string
  widths: number[]
  formats: ('avif' | 'webp' | 'jpg')[]
  /** Original dimensions. */
  width: number
  height: number
  aspect: number
  placeholder: string
}

export type ImageName = keyof typeof manifest

export const images = manifest as Record<ImageName, ImageEntry>

export function imageUrl(name: ImageName, width: number, ext: 'avif' | 'webp' | 'jpg'): string {
  return `/images/scenes/${name}-${width}.${images[name].hash}.${ext}`
}
