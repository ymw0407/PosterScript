import { parse } from '@posterscript/parser'
import type { PosterAST, Block, BgBlock, TextBlock, ImageBlock, ShapeBlock } from '@posterscript/parser'
import { loadFonts } from './font.js'

export interface RenderOptions {
  onEdit?: (id: string, newContent: string) => void
  interactive?: boolean
}

export interface RenderResult {
  ast: PosterAST
  canvasEl: HTMLElement
}

export function renderPoster(
  container: HTMLElement,
  source: string,
  options: RenderOptions = {},
): RenderResult | null {
  const result = parse(source)
  if (!result.ok) return null
  const ast = result.value

  container.innerHTML = ''

  // Collect and load fonts
  const fonts = new Set<string>()
  for (const block of ast.blocks) {
    if (block.type === 'text' && block.font !== 'sans-serif') {
      fonts.add(block.font)
    }
  }
  if (fonts.size > 0) loadFonts([...fonts])

  // Create canvas element
  const canvasEl = document.createElement('div')
  canvasEl.className = 'ps-canvas'
  canvasEl.style.position = 'relative'
  canvasEl.style.width = `${ast.canvas.width}px`
  canvasEl.style.height = `${ast.canvas.height}px`
  canvasEl.style.overflow = 'hidden'
  canvasEl.style.background = '#ffffff'

  // Render each block in declaration order
  for (let i = 0; i < ast.blocks.length; i++) {
    const block = ast.blocks[i]!
    const el = createBlockElement(block, i + 1, options)
    if (el) canvasEl.appendChild(el)
  }

  container.appendChild(canvasEl)
  return { ast, canvasEl }
}

// ─── Block Factory ──────────────────────────────────────

function createBlockElement(
  block: Block,
  zIndex: number,
  options: RenderOptions,
): HTMLElement | null {
  switch (block.type) {
    case 'bg': return createBgElement(block, zIndex)
    case 'image': return createImageElement(block, zIndex)
    case 'shape': return createShapeElement(block, zIndex)
    case 'text': return createTextElement(block, zIndex, options)
  }
}

// ─── @bg ────────────────────────────────────────────────

function createBgElement(block: BgBlock, zIndex: number): HTMLElement {
  const el = document.createElement('div')
  el.className = 'ps-bg'
  el.style.position = 'absolute'
  el.style.inset = '0'
  el.style.zIndex = String(zIndex)
  el.style.background = block.color

  if (block.image) {
    const img = document.createElement('img')
    img.src = block.image
    img.alt = ''
    img.style.position = 'absolute'
    img.style.inset = '0'
    img.style.width = '100%'
    img.style.height = '100%'
    img.style.objectFit = 'cover'
    img.style.opacity = String(block.opacity)
    el.appendChild(img)
  } else if (block.opacity < 1) {
    el.style.opacity = String(block.opacity)
  }

  return el
}

// ─── @image ─────────────────────────────────────────────

function createImageElement(block: ImageBlock, zIndex: number): HTMLElement {
  const img = document.createElement('img')
  img.className = 'ps-image'
  img.dataset.blockId = block.id
  img.dataset.blockType = 'image'
  img.draggable = false
  img.src = block.src
  img.alt = ''
  img.loading = 'lazy'
  img.style.position = 'absolute'
  img.style.left = `${block.x}px`
  img.style.top = `${block.y}px`
  img.style.width = `${block.w}px`
  img.style.height = `${block.h}px`
  img.style.zIndex = String(zIndex)
  img.style.objectFit = block.fit
  img.style.opacity = String(block.opacity)
  img.style.borderRadius = `${block.radius}px`
  img.style.display = 'block'
  img.dataset.rotation = String(block.rotation)
  if (block.rotation !== 0) {
    img.style.transform = `rotate(${block.rotation}deg)`
    img.style.transformOrigin = 'center center'
  }

  img.onerror = () => {
    const ph = document.createElement('div')
    ph.style.position = 'absolute'
    ph.style.left = `${block.x}px`
    ph.style.top = `${block.y}px`
    ph.style.width = `${block.w}px`
    ph.style.height = `${block.h}px`
    ph.style.zIndex = String(zIndex)
    ph.style.border = '1px dashed #555'
    ph.style.display = 'flex'
    ph.style.alignItems = 'center'
    ph.style.justifyContent = 'center'
    ph.style.fontSize = '12px'
    ph.style.color = '#666'
    ph.style.background = '#1a1a1a'
    ph.style.borderRadius = `${block.radius}px`
    ph.style.boxSizing = 'border-box'
    ph.dataset.blockId = block.id
    ph.dataset.blockType = 'image'
    ph.textContent = '이미지 없음'
    img.replaceWith(ph)
  }

  return img
}

// ─── @shape ─────────────────────────────────────────────

function createShapeElement(block: ShapeBlock, zIndex: number): HTMLElement {
  const el = document.createElement('div')
  el.className = 'ps-shape'
  el.dataset.blockId = block.id
  el.dataset.blockType = 'shape'
  el.style.position = 'absolute'
  el.style.left = `${block.x}px`
  el.style.top = `${block.y}px`
  el.style.width = `${block.w}px`
  el.style.height = `${block.h}px`
  el.style.zIndex = String(zIndex)
  el.style.background = block.fill
  el.style.borderRadius = `${block.radius}px`
  el.style.opacity = String(block.opacity)
  if (block.border) {
    el.style.border = block.border
    el.style.boxSizing = 'border-box'
  }
  el.dataset.rotation = String(block.rotation)
  if (block.rotation !== 0) {
    el.style.transform = `rotate(${block.rotation}deg)`
    el.style.transformOrigin = 'center center'
  }
  return el
}

// ─── @text ──────────────────────────────────────────────

function createTextElement(
  block: TextBlock,
  zIndex: number,
  options: RenderOptions,
): HTMLElement {
  const el = document.createElement('div')
  el.className = 'ps-text'
  el.dataset.blockId = block.id
  el.dataset.blockType = 'text'

  if (block.editable) {
    el.dataset.editable = 'true'
  }

  // Position
  el.style.position = 'absolute'
  el.style.left = `${block.x}px`
  el.style.top = `${block.y}px`
  el.style.zIndex = String(zIndex)
  if (block.w !== null) el.style.width = `${block.w}px`
  if (block.h !== null) el.style.height = `${block.h}px`

  // Typography
  el.style.fontFamily = `'${block.font}', sans-serif`
  el.style.fontSize = `${block.size}px`
  el.style.fontWeight = block.weight
  el.style.color = block.color
  el.style.textAlign = block.align
  el.style.lineHeight = String(block.lineHeight)
  el.style.letterSpacing = `${block.tracking}px`
  el.style.textTransform = block.uppercase ? 'uppercase' : 'none'
  el.style.whiteSpace = 'pre-wrap'
  el.style.wordBreak = 'break-word'
  el.style.opacity = String(block.opacity)
  el.style.margin = '0'
  el.style.padding = '0'
  el.style.boxSizing = 'border-box'

  // Button style (has bg)
  if (block.bg) {
    el.style.background = block.bg
    el.style.borderRadius = `${block.radius}px`
    el.style.display = 'flex'
    el.style.alignItems = block.valign === 'middle' ? 'center' : block.valign === 'bottom' ? 'flex-end' : 'flex-start'
    el.style.justifyContent = block.align === 'center' ? 'center' : block.align === 'right' ? 'flex-end' : 'flex-start'
  } else if (block.valign !== 'top' && block.h !== null) {
    el.style.display = 'flex'
    el.style.alignItems = block.valign === 'middle' ? 'center' : 'flex-end'
  }

  // Rotation
  el.dataset.rotation = String(block.rotation)
  if (block.rotation !== 0) {
    el.style.transform = `rotate(${block.rotation}deg)`
    el.style.transformOrigin = 'center center'
  }

  // Editable cursor hint
  if (block.editable) {
    el.style.cursor = 'pointer'
  }

  // Content
  el.textContent = block.content

  // Editable behavior
  if (block.editable) {
    let originalContent = block.content

    if (!options.interactive) {
      el.addEventListener('click', () => {
        el.style.outline = '2px solid rgba(168, 85, 247, 0.5)'
        el.style.outlineOffset = '2px'
      })
    }

    el.addEventListener('dblclick', () => {
      el.contentEditable = 'true'
      el.focus()
      const range = document.createRange()
      range.selectNodeContents(el)
      range.collapse(false)
      const sel = window.getSelection()
      sel?.removeAllRanges()
      sel?.addRange(range)
      el.style.outline = '2px solid rgba(168, 85, 247, 0.8)'
      el.style.outlineOffset = '2px'
    })

    el.addEventListener('blur', () => {
      el.contentEditable = 'false'
      el.style.outline = 'none'
      const newContent = el.textContent ?? ''
      if (newContent !== originalContent) {
        originalContent = newContent
        options.onEdit?.(block.id, newContent)
      }
    })

    el.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        el.textContent = originalContent
        el.blur()
      }
    })
  }

  return el
}
