import './style.css'
import { renderPoster, exportPNG } from '@posterscript/renderer'
import type { PosterAST, Block } from '@posterscript/parser'
import { createInteraction } from './interaction.js'
import type { InteractionController } from './interaction.js'

import concertPs from '../../examples/concert.poster?raw'
import productPs from '../../examples/product.poster?raw'
import minimalPs from '../../examples/minimal.poster?raw'

const examples: Record<string, string> = { concert: concertPs, product: productPs, minimal: minimalPs }

const SHARE_SERVER = import.meta.env.VITE_SHARE_SERVER_URL ?? 'http://localhost:4000'

// ─── DOM Elements ───────────────────────────────────────

const editor = document.getElementById('editor') as HTMLTextAreaElement
const preview = document.getElementById('preview') as HTMLDivElement
const exampleSelect = document.getElementById('example-select') as HTMLSelectElement
const exportBtn = document.getElementById('export-btn') as HTMLButtonElement
const shareBtn = document.getElementById('share-btn') as HTMLButtonElement
const statusInfo = document.getElementById('status-info') as HTMLSpanElement
const snapToggle = document.getElementById('snap-toggle') as HTMLInputElement
const gridToggle = document.getElementById('grid-toggle') as HTMLInputElement

// Properties panel
const propsContent = document.getElementById('props-content') as HTMLDivElement
const propsEmpty = document.getElementById('props-empty') as HTMLDivElement
const propsId = document.getElementById('props-id') as HTMLDivElement
const propX = document.getElementById('prop-x') as HTMLInputElement
const propY = document.getElementById('prop-y') as HTMLInputElement
const propW = document.getElementById('prop-w') as HTMLInputElement
const propH = document.getElementById('prop-h') as HTMLInputElement
const propOpacity = document.getElementById('prop-opacity') as HTMLInputElement
const propOpacityVal = document.getElementById('prop-opacity-val') as HTMLSpanElement
const propRotation = document.getElementById('prop-rotation') as HTMLInputElement

// Layers
const layersList = document.getElementById('layers-list') as HTMLDivElement

// ─── State ──────────────────────────────────────────────

let currentCanvasEl: HTMLElement | null = null
let currentAST: PosterAST | null = null
let debounceTimer: ReturnType<typeof setTimeout> | null = null
let interaction: InteractionController | null = null
let currentScale = 1
let selectedIds: string[] = []

const GRID_SIZE = 16

// ─── Undo / Redo ────────────────────────────────────────

const history: string[] = []
let historyIdx = -1
let isUndoRedo = false
const MAX_HISTORY = 100

function pushHistory(source: string) {
  if (isUndoRedo) return
  if (historyIdx >= 0 && history[historyIdx] === source) return
  history.length = historyIdx + 1
  history.push(source)
  if (history.length > MAX_HISTORY) history.shift()
  historyIdx = history.length - 1
}

function undo() {
  if (historyIdx <= 0) return
  isUndoRedo = true
  historyIdx--
  editor.value = history[historyIdx]!
  render()
  isUndoRedo = false
}

function redo() {
  if (historyIdx >= history.length - 1) return
  isUndoRedo = true
  historyIdx++
  editor.value = history[historyIdx]!
  render()
  isUndoRedo = false
}

// ─── Render ─────────────────────────────────────────────

function render() {
  const prevIds = interaction?.getSelectedIds() ?? []
  interaction?.destroy()
  interaction = null

  const source = editor.value
  const result = renderPoster(preview, source, {
    interactive: true,
    onEdit: (id, newContent) => {
      updateEditorContent(id, newContent)
    },
  })

  if (result) {
    currentCanvasEl = result.canvasEl
    currentAST = result.ast
    const { canvas, blocks, warnings } = result.ast
    const blockCount = blocks.filter(b => b.type !== 'bg').length
    statusInfo.textContent = `${canvas.width} × ${canvas.height}  ·  ${blockCount} blocks${warnings.length ? `  ·  ${warnings.length} warnings` : ''}`
    autoScale()

    // Grid overlay
    if (gridToggle.checked) {
      const grid = document.createElement('div')
      grid.className = 'ps-grid-overlay'
      grid.style.backgroundSize = `${GRID_SIZE}px ${GRID_SIZE}px`
      result.canvasEl.prepend(grid)
    }

    interaction = createInteraction(result.canvasEl, {
      onMoveEnd: handleMoveEnd,
      onResizeEnd: handleResizeEnd,
      onRotateEnd: handleRotateEnd,
      onSelect: handleSelect,
      getScale: () => currentScale,
      isSnapEnabled: () => snapToggle.checked,
      isGridSnapEnabled: () => gridToggle.checked,
      getGridSize: () => GRID_SIZE,
    })

    if (prevIds.length > 0) {
      if (prevIds.length === 1) interaction.select(prevIds[0]!)
      else interaction.selectAll(prevIds)
    } else {
      updatePropsPanel([])
    }

    updateLayerPanel()
  } else {
    currentCanvasEl = null
    currentAST = null
    statusInfo.textContent = 'Parse error'
    updatePropsPanel([])
    updateLayerPanel()
  }
}

// ─── Auto Scale ─────────────────────────────────────────

function autoScale() {
  if (!currentCanvasEl) return
  const panelRect = preview.getBoundingClientRect()
  const padding = 32
  const availW = panelRect.width - padding
  const availH = panelRect.height - padding
  const canvasW = parseInt(currentCanvasEl.style.width)
  const canvasH = parseInt(currentCanvasEl.style.height)
  const scale = Math.min(availW / canvasW, availH / canvasH, 1)
  currentScale = scale
  currentCanvasEl.style.transform = `scale(${scale})`
  currentCanvasEl.style.transformOrigin = 'top left'
  preview.style.width = ''
  preview.style.height = ''
}

// ─── Selection ──────────────────────────────────────────

function handleSelect(ids: string[]) {
  selectedIds = ids
  updatePropsPanel(ids)
  updateLayerPanel()
}

// ─── Properties Panel ───────────────────────────────────

function findBlock(id: string): Block | undefined {
  return currentAST?.blocks.find(b => 'id' in b && (b as { id: string }).id === id)
}

function updatePropsPanel(ids: string[]) {
  if (ids.length === 0 || !currentAST) {
    propsContent.style.display = 'none'
    propsEmpty.style.display = 'flex'
    return
  }

  if (ids.length > 1) {
    propsContent.style.display = 'block'
    propsEmpty.style.display = 'none'
    propsId.textContent = `${ids.length} elements`
    propX.value = ''; propY.value = ''; propW.value = ''; propH.value = ''
    propX.placeholder = 'mixed'; propY.placeholder = 'mixed'
    propW.placeholder = 'mixed'; propH.placeholder = 'mixed'
    propOpacity.value = '1'; propOpacityVal.textContent = '-'
    propRotation.value = ''
    return
  }

  const id = ids[0]!
  const block = findBlock(id)
  if (!block || block.type === 'bg') {
    propsContent.style.display = 'none'
    propsEmpty.style.display = 'flex'
    return
  }

  propsContent.style.display = 'block'
  propsEmpty.style.display = 'none'
  propsId.textContent = `${block.type}: ${block.id}`

  propX.value = String(Math.round(block.x))
  propY.value = String(Math.round(block.y))
  propX.placeholder = ''; propY.placeholder = ''

  if (block.type === 'text') {
    const el = currentCanvasEl?.querySelector(`[data-block-id="${id}"]`) as HTMLElement | null
    propW.value = block.w !== null ? String(Math.round(block.w)) : (el ? String(el.offsetWidth) : '')
    propH.value = block.h !== null ? String(Math.round(block.h)) : (el ? String(el.offsetHeight) : '')
    propW.placeholder = block.w === null ? 'auto' : ''
    propH.placeholder = block.h === null ? 'auto' : ''
  } else {
    propW.value = String(Math.round(block.w))
    propH.value = String(Math.round(block.h))
    propW.placeholder = ''; propH.placeholder = ''
  }

  propOpacity.value = String(block.opacity)
  propOpacityVal.textContent = String(block.opacity)
  propRotation.value = String(block.rotation)
}

// ─── Property change handlers ───────────────────────────

function handlePropFieldChange(prop: string, value: string) {
  if (selectedIds.length !== 1 || !value) return
  if (debounceTimer) clearTimeout(debounceTimer)
  let source = editor.value
  source = setBlockProperty(source, selectedIds[0]!, prop, value)
  editor.value = source
  render()
  pushHistory(source)
}

propX.addEventListener('change', () => handlePropFieldChange('x', propX.value))
propY.addEventListener('change', () => handlePropFieldChange('y', propY.value))
propW.addEventListener('change', () => handlePropFieldChange('w', propW.value))
propH.addEventListener('change', () => handlePropFieldChange('h', propH.value))
propRotation.addEventListener('change', () => handlePropFieldChange('rotation', propRotation.value))

propOpacity.addEventListener('input', () => {
  propOpacityVal.textContent = propOpacity.value
  if (selectedIds.length !== 1 || !currentCanvasEl) return
  const el = currentCanvasEl.querySelector(`[data-block-id="${selectedIds[0]}"]`) as HTMLElement | null
  if (el) el.style.opacity = propOpacity.value
})
propOpacity.addEventListener('change', () => handlePropFieldChange('opacity', propOpacity.value))

// ─── Canvas → Code sync ────────────────────────────────

function handleMoveEnd(moves: Array<{ id: string; x: number; y: number }>) {
  if (debounceTimer) clearTimeout(debounceTimer)
  let source = editor.value
  for (const { id, x, y } of moves) {
    source = setBlockProperty(source, id, 'x', String(Math.round(x)))
    source = setBlockProperty(source, id, 'y', String(Math.round(y)))
  }
  editor.value = source
  render()
  pushHistory(source)
}

function handleResizeEnd(id: string, x: number, y: number, w: number, h: number) {
  if (debounceTimer) clearTimeout(debounceTimer)
  let source = editor.value
  source = setBlockProperty(source, id, 'x', String(Math.round(x)))
  source = setBlockProperty(source, id, 'y', String(Math.round(y)))
  source = setBlockProperty(source, id, 'w', String(Math.round(w)))
  source = setBlockProperty(source, id, 'h', String(Math.round(h)))
  editor.value = source
  render()
  pushHistory(source)
}

function handleRotateEnd(id: string, rotation: number) {
  if (debounceTimer) clearTimeout(debounceTimer)
  let source = editor.value
  source = setBlockProperty(source, id, 'rotation', String(rotation))
  editor.value = source
  render()
  pushHistory(source)
}

// ─── Block property update/add ──────────────────────────

function setBlockProperty(source: string, blockId: string, prop: string, newValue: string): string {
  const lines = source.split('\n')
  let blockStart = -1, blockEnd = lines.length, found = false

  for (let i = 0; i < lines.length; i++) {
    if (/^@\w/.test(lines[i]!)) { if (found) { blockEnd = i; break } blockStart = i }
    if (lines[i]!.trim() === `id: ${blockId}`) found = true
  }
  if (!found || blockStart === -1) return source

  const regex = new RegExp(`(\\b${prop}:\\s*)\\S+`)
  for (let i = blockStart; i < blockEnd; i++) {
    if (lines[i]!.trim().startsWith('content:')) continue
    if (regex.test(lines[i]!)) { lines[i] = lines[i]!.replace(regex, `$1${newValue}`); return lines.join('\n') }
  }

  let indent = '  '
  for (let i = blockStart + 1; i < blockEnd; i++) { const m = lines[i]!.match(/^(\s+)\S/); if (m) { indent = m[1]!; break } }
  let insertAt = blockEnd
  for (let i = blockEnd - 1; i > blockStart; i--) { if (lines[i]!.trim()) { insertAt = i + 1; break } }
  lines.splice(insertAt, 0, `${indent}${prop}: ${newValue}`)
  return lines.join('\n')
}

// ─── Block manipulation ────────────────────────────────

function removeBlock(source: string, blockId: string): string {
  const lines = source.split('\n')
  const starts: number[] = []
  for (let i = 0; i < lines.length; i++) if (/^@\w/.test(lines[i]!)) starts.push(i)

  for (let bi = 0; bi < starts.length; bi++) {
    const start = starts[bi]!
    const end = bi + 1 < starts.length ? starts[bi + 1]! : lines.length
    for (let i = start; i < end; i++) {
      if (lines[i]!.trim() === `id: ${blockId}`) {
        lines.splice(start, end - start)
        return lines.join('\n')
      }
    }
  }
  return source
}

function escapeRegex(s: string): string { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') }

function duplicateBlock(source: string, blockId: string): { source: string; newId: string } {
  const lines = source.split('\n')
  const starts: number[] = []
  for (let i = 0; i < lines.length; i++) if (/^@\w/.test(lines[i]!)) starts.push(i)

  for (let bi = 0; bi < starts.length; bi++) {
    const start = starts[bi]!
    const end = bi + 1 < starts.length ? starts[bi + 1]! : lines.length
    let found = false
    for (let i = start; i < end; i++) if (lines[i]!.trim() === `id: ${blockId}`) { found = true; break }
    if (!found) continue

    let newId = `${blockId}-copy`
    let c = 2
    while (source.includes(`id: ${newId}`)) { newId = `${blockId}-copy${c++}` }

    const copy = lines.slice(start, end).map(l => {
      let line = l.replace(new RegExp(`(\\bid:\\s*)${escapeRegex(blockId)}`), `$1${newId}`)
      if (!l.trim().startsWith('content:')) {
        line = line.replace(/(\bx:\s*)(\d+)/, (_, pre, val) => `${pre}${parseInt(val) + 10}`)
        line = line.replace(/(\by:\s*)(\d+)/, (_, pre, val) => `${pre}${parseInt(val) + 10}`)
      }
      return line
    })
    lines.splice(end, 0, ...copy)
    return { source: lines.join('\n'), newId }
  }
  return { source, newId: blockId }
}

function moveBlockZOrder(source: string, blockId: string, direction: 'up' | 'down'): string {
  const lines = source.split('\n')
  const starts: number[] = []
  for (let i = 0; i < lines.length; i++) if (/^@\w/.test(lines[i]!)) starts.push(i)

  let targetBi = -1
  for (let bi = 0; bi < starts.length; bi++) {
    const start = starts[bi]!
    const end = bi + 1 < starts.length ? starts[bi + 1]! : lines.length
    for (let i = start; i < end; i++) {
      if (lines[i]!.trim() === `id: ${blockId}`) { targetBi = bi; break }
    }
    if (targetBi >= 0) break
  }
  if (targetBi < 0) return source

  const swapBi = direction === 'up' ? targetBi + 1 : targetBi - 1
  if (swapBi < 0 || swapBi >= starts.length) return source
  if (lines[starts[swapBi]!]!.trim().startsWith('@canvas')) return source

  const aStart = starts[targetBi]!, aEnd = targetBi + 1 < starts.length ? starts[targetBi + 1]! : lines.length
  const bStart = starts[swapBi]!, bEnd = swapBi + 1 < starts.length ? starts[swapBi + 1]! : lines.length
  const [fS, fE, sS, sE] = aStart < bStart ? [aStart, aEnd, bStart, bEnd] : [bStart, bEnd, aStart, aEnd]
  return [...lines.slice(0, fS), ...lines.slice(sS, sE), ...lines.slice(fE, sS), ...lines.slice(fS, fE), ...lines.slice(sE)].join('\n')
}

// ─── Layer Panel ────────────────────────────────────────

function updateLayerPanel() {
  if (!currentAST) { layersList.innerHTML = ''; return }
  const blocks = [...currentAST.blocks].reverse()
  layersList.innerHTML = blocks.map(block => {
    const id = 'id' in block ? (block as { id: string }).id : null
    const isSel = id !== null && selectedIds.includes(id)
    const isBg = block.type === 'bg'
    return `<div class="layer-item${isSel ? ' layer-selected' : ''}${isBg ? ' layer-bg' : ''}" ${id ? `data-layer-id="${id}"` : ''}>
      <span class="layer-type">${block.type}</span>
      <span class="layer-name">${id ?? ''}</span>
    </div>`
  }).join('')
}

layersList.addEventListener('click', (e) => {
  const item = (e.target as HTMLElement).closest('[data-layer-id]') as HTMLElement | null
  if (!item || !interaction) return
  const id = item.dataset.layerId!
  if (e.shiftKey) interaction.toggleSelect(id)
  else interaction.select(id)
})

// ─── Editor → Preview sync ─────────────────────────────

function updateEditorContent(id: string, newContent: string) {
  const lines = editor.value.split('\n')
  let foundId = false
  for (let i = 0; i < lines.length; i++) {
    if (/^@\w/.test(lines[i]!)) foundId = false
    if (lines[i]!.trim() === `id: ${id}`) { foundId = true; continue }
    if (foundId && lines[i]!.trim().startsWith('content:')) {
      const indent = lines[i]!.match(/^(\s*)/)?.[1] ?? '  '
      lines[i] = `${indent}content: ${newContent.replace(/\n/g, '\\n')}`
      editor.value = lines.join('\n')
      return
    }
  }
}

// ─── Debounced Render ───────────────────────────────────

function debouncedRender() {
  if (debounceTimer) clearTimeout(debounceTimer)
  debounceTimer = setTimeout(() => { render(); pushHistory(editor.value) }, 300)
}

// ─── Event Listeners ────────────────────────────────────

editor.addEventListener('input', debouncedRender)

editor.addEventListener('keydown', (e) => {
  if (e.ctrlKey && e.key === 'Enter') { e.preventDefault(); if (debounceTimer) clearTimeout(debounceTimer); render(); pushHistory(editor.value) }
  if (e.key === 'Tab') {
    e.preventDefault()
    const start = editor.selectionStart, end = editor.selectionEnd
    editor.value = editor.value.substring(0, start) + '  ' + editor.value.substring(end)
    editor.selectionStart = editor.selectionEnd = start + 2
    debouncedRender()
  }
})

exampleSelect.addEventListener('change', () => {
  const example = examples[exampleSelect.value]
  if (example) { editor.value = example; render(); pushHistory(editor.value) }
})

exportBtn.addEventListener('click', async () => {
  if (!currentCanvasEl) return
  try {
    exportBtn.disabled = true; exportBtn.textContent = '내보내는 중...'
    interaction?.deselect()
    const savedTransform = currentCanvasEl.style.transform
    currentCanvasEl.style.transform = 'none'
    const blob = await exportPNG(currentCanvasEl)
    currentCanvasEl.style.transform = savedTransform
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a'); a.download = 'poster.png'; a.href = url; a.click()
    URL.revokeObjectURL(url)
  } catch (err) { console.error('Export failed:', err); statusInfo.textContent = 'PNG 내보내기 실패' }
  finally { exportBtn.disabled = false; exportBtn.textContent = 'PNG 저장' }
})

shareBtn.addEventListener('click', async () => {
  try {
    shareBtn.disabled = true
    shareBtn.textContent = '공유 중...'
    const res = await fetch(`${SHARE_SERVER}/share`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content: editor.value }),
    })
    if (!res.ok) throw new Error(`Server error: ${res.status}`)
    const data = await res.json() as { id: string; url: string }
    await navigator.clipboard.writeText(data.url)
    shareBtn.textContent = '복사됨!'
    setTimeout(() => { shareBtn.textContent = '링크 공유' }, 2000)
  } catch (err) {
    console.error('Share failed:', err)
    shareBtn.textContent = '공유 실패'
    setTimeout(() => { shareBtn.textContent = '링크 공유' }, 2000)
  } finally {
    shareBtn.disabled = false
  }
})

gridToggle.addEventListener('change', () => {
  if (!currentCanvasEl) return
  const existing = currentCanvasEl.querySelector('.ps-grid-overlay')
  if (gridToggle.checked && !existing) {
    const grid = document.createElement('div')
    grid.className = 'ps-grid-overlay'
    grid.style.backgroundSize = `${GRID_SIZE}px ${GRID_SIZE}px`
    currentCanvasEl.prepend(grid)
  } else if (!gridToggle.checked && existing) {
    existing.remove()
  }
})

// ─── Keyboard Shortcuts ────────────────────────────────

document.addEventListener('keydown', (e) => {
  const tgt = e.target as HTMLElement
  if (tgt.contentEditable === 'true') return
  const isInput = tgt.tagName === 'TEXTAREA' || tgt.tagName === 'INPUT'
  const ctrl = e.ctrlKey || e.metaKey

  // Undo / Redo (works even when editor focused)
  if (ctrl && e.key === 'z' && !e.shiftKey) { e.preventDefault(); undo(); return }
  if (ctrl && e.key === 'z' && e.shiftKey) { e.preventDefault(); redo(); return }
  if (ctrl && e.key === 'y') { e.preventDefault(); redo(); return }

  // Following shortcuts only when not typing in editor/input
  if (isInput) return

  // Arrow keys: move selected elements
  if (e.key.startsWith('Arrow') && selectedIds.length > 0) {
    e.preventDefault()
    const step = e.shiftKey ? 10 : 1
    const prop = (e.key === 'ArrowLeft' || e.key === 'ArrowRight') ? 'x' : 'y'
    const delta = (e.key === 'ArrowRight' || e.key === 'ArrowDown') ? step : -step
    if (debounceTimer) clearTimeout(debounceTimer)
    let source = editor.value
    for (const id of selectedIds) {
      const block = findBlock(id)
      if (block && block.type !== 'bg') {
        const current = prop === 'x' ? block.x : block.y
        source = setBlockProperty(source, id, prop, String(Math.round(current + delta)))
      }
    }
    editor.value = source
    render()
    pushHistory(source)
    return
  }

  // Delete / Backspace
  if ((e.key === 'Delete' || e.key === 'Backspace') && selectedIds.length > 0) {
    e.preventDefault()
    if (debounceTimer) clearTimeout(debounceTimer)
    let source = editor.value
    for (const id of [...selectedIds]) source = removeBlock(source, id)
    editor.value = source
    selectedIds = []
    render()
    pushHistory(source)
    return
  }

  // Ctrl+D: duplicate
  if (ctrl && e.key === 'd' && selectedIds.length === 1) {
    e.preventDefault()
    if (debounceTimer) clearTimeout(debounceTimer)
    const { source: newSource, newId } = duplicateBlock(editor.value, selectedIds[0]!)
    editor.value = newSource
    render()
    pushHistory(newSource)
    interaction?.select(newId)
    return
  }

  // Ctrl+A: select all
  if (ctrl && e.key === 'a') {
    e.preventDefault()
    if (!currentAST || !interaction) return
    const allIds = currentAST.blocks.filter(b => 'id' in b).map(b => (b as { id: string }).id)
    interaction.selectAll(allIds)
    return
  }

  // [ / ] : z-order
  if ((e.key === '[' || e.key === ']') && selectedIds.length === 1) {
    e.preventDefault()
    if (debounceTimer) clearTimeout(debounceTimer)
    const direction = e.key === ']' ? 'up' : 'down'
    const source = moveBlockZOrder(editor.value, selectedIds[0]!, direction)
    if (source !== editor.value) {
      editor.value = source
      render()
      pushHistory(source)
    }
    return
  }
})

const resizeObserver = new ResizeObserver(() => autoScale())
resizeObserver.observe(preview)

// ─── Initial Load ───────────────────────────────────────

async function init() {
  const shareId = new URLSearchParams(window.location.search).get('p')
  if (shareId) {
    statusInfo.textContent = '불러오는 중...'
    try {
      const res = await fetch(`${SHARE_SERVER}/share/${shareId}`)
      if (res.ok) {
        const data = await res.json() as { content: string }
        editor.value = data.content
        render()
        pushHistory(editor.value)
        return
      }
    } catch (err) {
      console.error('Failed to load shared poster:', err)
    }
    statusInfo.textContent = '공유 포스터를 불러올 수 없습니다'
  }

  editor.value = concertPs
  render()
  pushHistory(editor.value)
}

init()
