import { lex } from './lexer.js'
import type { RawBlock } from './lexer.js'
import type {
  PosterAST,
  CanvasConfig,
  BgBlock,
  Block,
  TextBlock,
  ImageBlock,
  ShapeBlock,
  ParseResult,
  ParseError,
} from './types.js'
import {
  TEXT_DEFAULTS,
  IMAGE_DEFAULTS,
  SHAPE_DEFAULTS,
  BG_DEFAULTS,
} from './types.js'

// ─── Main Entry ─────────────────────────────────────────

export function parse(source: string): ParseResult<PosterAST> {
  const rawBlocks = lex(source)
  const warnings: ParseError[] = []

  const canvasRaw = rawBlocks.find(b => b.type === 'canvas')
  const canvas = parseCanvas(canvasRaw, warnings)

  const blocks: Block[] = []

  for (const raw of rawBlocks) {
    switch (raw.type) {
      case 'canvas':
        break
      case 'bg':
        blocks.push(parseBg(raw))
        break
      case 'text': {
        const block = parseText(raw, canvas, warnings)
        if (block) blocks.push(block)
        break
      }
      case 'image': {
        const block = parseImage(raw, canvas, warnings)
        if (block) blocks.push(block)
        break
      }
      case 'shape': {
        const block = parseShape(raw, canvas, warnings)
        if (block) blocks.push(block)
        break
      }
      default:
        warnings.push({
          message: `Unknown block type "@${raw.type}" — ignored`,
          line: raw.lineStart,
        })
    }
  }

  return { ok: true, value: { canvas, blocks, warnings } }
}

// ─── Block Parsers ──────────────────────────────────────

function parseCanvas(raw: RawBlock | undefined, warnings: ParseError[]): CanvasConfig {
  if (!raw) {
    warnings.push({ message: '@canvas block missing — using default 420x600' })
    return { width: 420, height: 600 }
  }
  const sizeStr = raw.props['size'] ?? '420x600'
  const match = sizeStr.match(/^(\d+)x(\d+)$/)
  if (!match) {
    warnings.push({ message: `Invalid canvas size "${sizeStr}" — using 420x600`, line: raw.lineStart })
    return { width: 420, height: 600 }
  }
  return { width: parseInt(match[1]!), height: parseInt(match[2]!) }
}

function parseBg(raw: RawBlock): BgBlock {
  const p = raw.props
  return {
    type: 'bg',
    color: p['color'] ?? BG_DEFAULTS.color,
    image: p['image'] ?? BG_DEFAULTS.image,
    opacity: parseNum(p['opacity'], BG_DEFAULTS.opacity),
  }
}

function parseText(raw: RawBlock, canvas: CanvasConfig, warnings: ParseError[]): TextBlock | null {
  const p = raw.props

  const id = p['id']
  if (!id) {
    warnings.push({ message: '@text block missing "id" — skipped', line: raw.lineStart })
    return null
  }

  const xRaw = p['x']
  const yRaw = p['y']
  if (xRaw === undefined || yRaw === undefined) {
    warnings.push({ message: `@text "${id}" missing x or y — skipped`, line: raw.lineStart })
    return null
  }

  const content = p['content']
  if (content === undefined) {
    warnings.push({ message: `@text "${id}" missing content — skipped`, line: raw.lineStart })
    return null
  }

  return {
    type: 'text',
    id,
    editable: raw.flags.includes('editable'),
    x: resolveUnit(xRaw, canvas.width),
    y: resolveUnit(yRaw, canvas.height),
    w: p['w'] !== undefined ? resolveUnit(p['w'], canvas.width) : null,
    h: p['h'] !== undefined ? resolveUnit(p['h'], canvas.height) : null,
    content: content.replace(/\\n/g, '\n'),
    font: p['font'] ?? TEXT_DEFAULTS.font,
    size: parseNum(p['size'], TEXT_DEFAULTS.size),
    weight: p['weight'] ?? TEXT_DEFAULTS.weight,
    color: p['color'] ?? TEXT_DEFAULTS.color,
    align: parseAlign(p['align']),
    valign: parseValign(p['valign']),
    lineHeight: parseNum(p['line-height'], TEXT_DEFAULTS.lineHeight),
    tracking: parseNum(p['tracking'], TEXT_DEFAULTS.tracking),
    uppercase: p['uppercase'] === 'true',
    opacity: parseNum(p['opacity'], TEXT_DEFAULTS.opacity),
    bg: p['bg'] ?? null,
    radius: parseNum(p['radius'], TEXT_DEFAULTS.radius),
    rotation: parseNum(p['rotation'], 0),
  }
}

function parseImage(raw: RawBlock, canvas: CanvasConfig, warnings: ParseError[]): ImageBlock | null {
  const p = raw.props

  const id = p['id']
  if (!id) {
    warnings.push({ message: '@image block missing "id" — skipped', line: raw.lineStart })
    return null
  }
  const src = p['src']
  if (!src) {
    warnings.push({ message: `@image "${id}" missing "src" — skipped`, line: raw.lineStart })
    return null
  }

  const xRaw = p['x']
  const yRaw = p['y']
  const wRaw = p['w']
  const hRaw = p['h']
  if (xRaw === undefined || yRaw === undefined || wRaw === undefined || hRaw === undefined) {
    warnings.push({ message: `@image "${id}" missing position/size — skipped`, line: raw.lineStart })
    return null
  }

  const fitRaw = p['fit']
  const fit: ImageBlock['fit'] =
    fitRaw === 'contain' ? 'contain' :
    fitRaw === 'fill' ? 'fill' :
    IMAGE_DEFAULTS.fit

  return {
    type: 'image',
    id,
    src,
    x: resolveUnit(xRaw, canvas.width),
    y: resolveUnit(yRaw, canvas.height),
    w: resolveUnit(wRaw, canvas.width),
    h: resolveUnit(hRaw, canvas.height),
    fit,
    opacity: parseNum(p['opacity'], IMAGE_DEFAULTS.opacity),
    radius: parseNum(p['radius'], IMAGE_DEFAULTS.radius),
    rotation: parseNum(p['rotation'], 0),
  }
}

function parseShape(raw: RawBlock, canvas: CanvasConfig, warnings: ParseError[]): ShapeBlock | null {
  const p = raw.props

  const id = p['id']
  if (!id) {
    warnings.push({ message: '@shape block missing "id" — skipped', line: raw.lineStart })
    return null
  }

  const xRaw = p['x']
  const yRaw = p['y']
  const wRaw = p['w']
  const hRaw = p['h']
  if (xRaw === undefined || yRaw === undefined || wRaw === undefined || hRaw === undefined) {
    warnings.push({ message: `@shape "${id}" missing position/size — skipped`, line: raw.lineStart })
    return null
  }

  return {
    type: 'shape',
    id,
    x: resolveUnit(xRaw, canvas.width),
    y: resolveUnit(yRaw, canvas.height),
    w: resolveUnit(wRaw, canvas.width),
    h: resolveUnit(hRaw, canvas.height),
    fill: p['fill'] ?? SHAPE_DEFAULTS.fill,
    radius: parseNum(p['radius'], SHAPE_DEFAULTS.radius),
    opacity: parseNum(p['opacity'], SHAPE_DEFAULTS.opacity),
    border: p['border'] ?? SHAPE_DEFAULTS.border,
    rotation: parseNum(p['rotation'], 0),
  }
}

// ─── Helpers ────────────────────────────────────────────

function resolveUnit(raw: string, base: number): number {
  const trimmed = raw.trim()
  if (trimmed.endsWith('%')) {
    return (parseFloat(trimmed) / 100) * base
  }
  return parseFloat(trimmed) || 0
}

function parseNum(raw: string | undefined, fallback: number): number {
  if (raw === undefined) return fallback
  const n = parseFloat(raw)
  return Number.isNaN(n) ? fallback : n
}

function parseAlign(raw: string | undefined): TextBlock['align'] {
  if (raw === 'center' || raw === 'right') return raw
  return 'left'
}

function parseValign(raw: string | undefined): TextBlock['valign'] {
  if (raw === 'middle' || raw === 'bottom') return raw
  return 'top'
}
