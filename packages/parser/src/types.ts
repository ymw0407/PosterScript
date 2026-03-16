// PosterScript Parser Types
// All spatial units are resolved to px at parse time.

// ─── Result Types ───────────────────────────────────────

export interface ParseError {
  message: string
  line?: number
}

export type ParseResult<T> =
  | { ok: true; value: T }
  | { ok: false; errors: ParseError[] }

// ─── AST ────────────────────────────────────────────────

export interface PosterAST {
  canvas: CanvasConfig
  blocks: Block[]
  warnings: ParseError[]
}

export interface CanvasConfig {
  width: number
  height: number
}

// ─── Block Union ────────────────────────────────────────

export type Block = BgBlock | ImageBlock | TextBlock | ShapeBlock

// ─── @bg ────────────────────────────────────────────────

export interface BgBlock {
  type: 'bg'
  color: string
  image: string | null
  opacity: number
}

// ─── @text ──────────────────────────────────────────────

export interface TextBlock {
  type: 'text'
  id: string
  editable: boolean
  x: number
  y: number
  w: number | null
  h: number | null
  content: string
  font: string
  size: number
  weight: string
  color: string
  align: 'left' | 'center' | 'right'
  valign: 'top' | 'middle' | 'bottom'
  lineHeight: number
  tracking: number
  uppercase: boolean
  opacity: number
  bg: string | null
  radius: number
  rotation: number
}

// ─── @image ─────────────────────────────────────────────

export interface ImageBlock {
  type: 'image'
  id: string
  src: string
  x: number
  y: number
  w: number
  h: number
  fit: 'cover' | 'contain' | 'fill'
  opacity: number
  radius: number
  rotation: number
}

// ─── @shape ─────────────────────────────────────────────

export interface ShapeBlock {
  type: 'shape'
  id: string
  x: number
  y: number
  w: number
  h: number
  fill: string
  radius: number
  opacity: number
  border: string | null
  rotation: number
}

// ─── Defaults ───────────────────────────────────────────

export const BG_DEFAULTS: Omit<BgBlock, 'type'> = {
  color: '#ffffff',
  image: null,
  opacity: 1,
}

export const TEXT_DEFAULTS: Omit<TextBlock, 'type' | 'id' | 'x' | 'y' | 'content'> = {
  editable: false,
  w: null,
  h: null,
  font: 'sans-serif',
  size: 16,
  weight: '400',
  color: '#000000',
  align: 'left',
  valign: 'top',
  lineHeight: 1.35,
  tracking: 0,
  uppercase: false,
  opacity: 1,
  bg: null,
  radius: 0,
  rotation: 0,
}

export const IMAGE_DEFAULTS: Omit<ImageBlock, 'type' | 'id' | 'src' | 'x' | 'y' | 'w' | 'h'> = {
  fit: 'cover',
  opacity: 1,
  radius: 0,
  rotation: 0,
}

export const SHAPE_DEFAULTS: Omit<ShapeBlock, 'type' | 'id' | 'x' | 'y' | 'w' | 'h'> = {
  fill: 'transparent',
  radius: 0,
  opacity: 1,
  border: null,
  rotation: 0,
}
