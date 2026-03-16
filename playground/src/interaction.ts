// Canva-style interactive element manipulation for PosterScript playground
// Phase 3: Multi-select, rotation, grid snap

export interface InteractionCallbacks {
  onMoveEnd: (moves: Array<{ id: string; x: number; y: number }>) => void
  onResizeEnd: (id: string, x: number, y: number, w: number, h: number) => void
  onRotateEnd: (id: string, rotation: number) => void
  onSelect: (ids: string[]) => void
  getScale: () => number
  isSnapEnabled: () => boolean
  isGridSnapEnabled: () => boolean
  getGridSize: () => number
}

export interface InteractionController {
  destroy: () => void
  getSelectedIds: () => string[]
  select: (id: string) => void
  toggleSelect: (id: string) => void
  selectAll: (ids: string[]) => void
  deselect: () => void
}

type HandleDir = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w'
const HANDLE_DIRS: HandleDir[] = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w']

interface Rect { x: number; y: number; w: number; h: number }

const DRAG_THRESHOLD = 3
const MIN_SIZE = 20
const SNAP_THRESHOLD = 5

export function createInteraction(
  canvasEl: HTMLElement,
  callbacks: InteractionCallbacks,
): InteractionController {
  let selectedIds: string[] = []
  let overlayMap = new Map<string, HTMLElement>()

  let mode: 'none' | 'pending-move' | 'moving' | 'resizing' | 'rotating' = 'none'
  let startMouse = { x: 0, y: 0 }
  let startRect: Rect = { x: 0, y: 0, w: 0, h: 0 }
  let startPositions = new Map<string, { x: number; y: number }>()
  let target: HTMLElement | null = null
  let resizeDir: HandleDir | null = null
  let startAspect = 1

  // Rotation
  let startAngle = 0
  let startRotation = 0
  let rotCenter = { x: 0, y: 0 }

  // Snap guides
  let guideEls: HTMLElement[] = []

  function getEl(id: string): HTMLElement | null {
    return canvasEl.querySelector(`[data-block-id="${id}"]`)
  }

  function primaryId(): string | null {
    return selectedIds.length > 0 ? selectedIds[selectedIds.length - 1]! : null
  }

  // ─── Selection ──────────────────────────────────────────

  function selectSingle(id: string) {
    clearOverlays()
    selectedIds = [id]
    refreshOverlays()
    callbacks.onSelect([...selectedIds])
  }

  function select(id: string) {
    selectSingle(id)
  }

  function toggleSelect(id: string) {
    const idx = selectedIds.indexOf(id)
    if (idx >= 0) {
      selectedIds.splice(idx, 1)
    } else {
      selectedIds.push(id)
    }
    refreshOverlays()
    callbacks.onSelect([...selectedIds])
  }

  function selectAll(ids: string[]) {
    clearOverlays()
    selectedIds = [...ids]
    refreshOverlays()
    callbacks.onSelect([...selectedIds])
  }

  function deselectAll() {
    clearOverlays()
    clearGuides()
    selectedIds = []
    callbacks.onSelect([])
  }

  function deselect() {
    deselectAll()
  }

  // ─── Overlays ───────────────────────────────────────────

  function refreshOverlays() {
    clearOverlays()
    const pid = primaryId()
    for (const id of selectedIds) {
      showOverlay(id, id === pid)
    }
  }

  function showOverlay(id: string, primary: boolean) {
    const el = getEl(id)
    if (!el) return

    const o = document.createElement('div')
    o.className = primary ? 'ps-sel-overlay ps-sel-primary' : 'ps-sel-overlay ps-sel-secondary'
    syncOverlayFromEl(o, el)

    // Apply element rotation to overlay
    const rot = parseFloat(el.dataset.rotation ?? '0')
    if (rot !== 0) {
      o.style.transform = `rotate(${rot}deg)`
      o.style.transformOrigin = 'center center'
    }

    if (primary) {
      for (const pos of HANDLE_DIRS) {
        const h = document.createElement('div')
        h.className = `ps-handle ps-handle-${pos}`
        h.dataset.handle = pos
        o.appendChild(h)
      }
      // Rotation handle
      const rotLine = document.createElement('div')
      rotLine.className = 'ps-rotation-line'
      o.appendChild(rotLine)
      const rotHandle = document.createElement('div')
      rotHandle.className = 'ps-handle-rotation'
      rotHandle.dataset.handle = 'rotate'
      o.appendChild(rotHandle)
    }

    canvasEl.appendChild(o)
    overlayMap.set(id, o)
  }

  function syncOverlayFromEl(o: HTMLElement, el: HTMLElement) {
    o.style.left = `${parseFloat(el.style.left) || 0}px`
    o.style.top = `${parseFloat(el.style.top) || 0}px`
    o.style.width = `${el.offsetWidth}px`
    o.style.height = `${el.offsetHeight}px`
  }

  function clearOverlays() {
    for (const o of overlayMap.values()) o.remove()
    overlayMap.clear()
  }

  // ─── Snap ───────────────────────────────────────────────

  function collectSnapTargets(excludeIds: string[]): { xs: number[]; ys: number[] } {
    const xs: number[] = []
    const ys: number[] = []
    const cw = parseInt(canvasEl.style.width) || 0
    const ch = parseInt(canvasEl.style.height) || 0
    xs.push(0, Math.round(cw / 2), cw)
    ys.push(0, Math.round(ch / 2), ch)

    canvasEl.querySelectorAll('[data-block-id]').forEach(node => {
      const el = node as HTMLElement
      if (excludeIds.includes(el.dataset.blockId!)) return
      const ex = parseFloat(el.style.left) || 0
      const ey = parseFloat(el.style.top) || 0
      xs.push(ex, Math.round(ex + el.offsetWidth / 2), ex + el.offsetWidth)
      ys.push(ey, Math.round(ey + el.offsetHeight / 2), ey + el.offsetHeight)
    })
    return { xs, ys }
  }

  function applySnap(rect: Rect, excludeIds: string[]): { rect: Rect; gx: number | null; gy: number | null } {
    if (!callbacks.isSnapEnabled()) return { rect, gx: null, gy: null }
    const { xs, ys } = collectSnapTargets(excludeIds)
    const r = { ...rect }
    let gx: number | null = null, gy: number | null = null

    const elXs = [rect.x, rect.x + rect.w / 2, rect.x + rect.w]
    let bestDx = SNAP_THRESHOLD + 1
    for (const ex of elXs) for (const sx of xs) {
      const d = Math.abs(ex - sx)
      if (d < bestDx) { bestDx = d; r.x = rect.x + (sx - ex); gx = sx }
    }
    if (bestDx > SNAP_THRESHOLD) { r.x = rect.x; gx = null }

    const elYs = [rect.y, rect.y + rect.h / 2, rect.y + rect.h]
    let bestDy = SNAP_THRESHOLD + 1
    for (const ey of elYs) for (const sy of ys) {
      const d = Math.abs(ey - sy)
      if (d < bestDy) { bestDy = d; r.y = rect.y + (sy - ey); gy = sy }
    }
    if (bestDy > SNAP_THRESHOLD) { r.y = rect.y; gy = null }

    return { rect: r, gx, gy }
  }

  function showGuides(gx: number | null, gy: number | null) {
    clearGuides()
    const cw = parseInt(canvasEl.style.width) || 0
    const ch = parseInt(canvasEl.style.height) || 0
    if (gx !== null) {
      const l = document.createElement('div')
      l.className = 'ps-snap-guide ps-snap-guide-v'
      l.style.left = `${gx}px`; l.style.height = `${ch}px`
      canvasEl.appendChild(l); guideEls.push(l)
    }
    if (gy !== null) {
      const l = document.createElement('div')
      l.className = 'ps-snap-guide ps-snap-guide-h'
      l.style.top = `${gy}px`; l.style.width = `${cw}px`
      canvasEl.appendChild(l); guideEls.push(l)
    }
  }

  function clearGuides() {
    for (const el of guideEls) el.remove()
    guideEls = []
  }

  // ─── Resize ─────────────────────────────────────────────

  function computeResize(dir: HandleDir, dx: number, dy: number, shift: boolean): Rect {
    let { x, y, w, h } = startRect
    switch (dir) {
      case 'nw': x += dx; y += dy; w -= dx; h -= dy; break
      case 'n':  y += dy; h -= dy; break
      case 'ne': y += dy; w += dx; h -= dy; break
      case 'e':  w += dx; break
      case 'se': w += dx; h += dy; break
      case 's':  h += dy; break
      case 'sw': x += dx; w -= dx; h += dy; break
      case 'w':  x += dx; w -= dx; break
    }
    if (shift && startAspect > 0) {
      const isCorner = dir === 'nw' || dir === 'ne' || dir === 'se' || dir === 'sw'
      if (isCorner) {
        const newH = Math.round(w / startAspect)
        if (dir === 'nw' || dir === 'ne') y = startRect.y + startRect.h - newH
        h = newH
        if (dir === 'nw' || dir === 'sw') x = startRect.x + startRect.w - w
      } else if (dir === 'n' || dir === 's') {
        w = Math.round(h * startAspect); x = startRect.x + (startRect.w - w) / 2
      } else {
        h = Math.round(w / startAspect); y = startRect.y + (startRect.h - h) / 2
      }
    }
    if (w < MIN_SIZE) { if (dir.includes('w')) x -= (MIN_SIZE - w); w = MIN_SIZE }
    if (h < MIN_SIZE) { if (dir.includes('n')) y -= (MIN_SIZE - h); h = MIN_SIZE }
    return { x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h) }
  }

  // ─── Event Handlers ────────────────────────────────────

  function onMouseDown(e: MouseEvent) {
    if (e.button !== 0) return

    // 1. Rotation handle
    const rotEl = (e.target as HTMLElement).closest('.ps-handle-rotation')
    if (rotEl && selectedIds.length === 1) {
      e.preventDefault()
      const id = primaryId()!
      const el = getEl(id)
      if (!el) return
      mode = 'rotating'
      target = el
      canvasEl.style.userSelect = 'none'
      startRotation = parseFloat(el.dataset.rotation ?? '0')
      const ex = parseFloat(el.style.left) || 0
      const ey = parseFloat(el.style.top) || 0
      rotCenter = { x: ex + el.offsetWidth / 2, y: ey + el.offsetHeight / 2 }
      const s = callbacks.getScale()
      const cr = canvasEl.getBoundingClientRect()
      const mx = (e.clientX - cr.left) / s
      const my = (e.clientY - cr.top) / s
      startAngle = Math.atan2(mx - rotCenter.x, -(my - rotCenter.y))
      startMouse = { x: e.clientX, y: e.clientY }
      return
    }

    // 2. Resize handle (single selection only)
    const handleEl = (e.target as HTMLElement).closest('[data-handle]') as HTMLElement | null
    if (handleEl && handleEl.dataset.handle !== 'rotate' && selectedIds.length === 1) {
      e.preventDefault()
      e.stopPropagation()
      const id = primaryId()!
      const el = getEl(id)
      if (!el) return
      resizeDir = handleEl.dataset.handle as HandleDir
      mode = 'resizing'
      target = el
      startMouse = { x: e.clientX, y: e.clientY }
      startRect = { x: parseFloat(el.style.left) || 0, y: parseFloat(el.style.top) || 0, w: el.offsetWidth, h: el.offsetHeight }
      startAspect = startRect.h > 0 ? startRect.w / startRect.h : 1
      canvasEl.style.userSelect = 'none'
      return
    }

    // 3. Block elements
    const hit = (e.target as HTMLElement).closest('[data-block-id]') as HTMLElement | null
    if (hit?.contentEditable === 'true') return
    if (!hit) { deselectAll(); return }

    e.preventDefault()
    const id = hit.dataset.blockId!

    if (e.shiftKey) {
      toggleSelect(id)
      if (!selectedIds.includes(id)) return
    } else if (!selectedIds.includes(id)) {
      selectSingle(id)
    }

    // Prepare group drag
    mode = 'pending-move'
    startMouse = { x: e.clientX, y: e.clientY }
    startPositions.clear()
    for (const sid of selectedIds) {
      const el = getEl(sid)
      if (el) startPositions.set(sid, { x: parseFloat(el.style.left) || 0, y: parseFloat(el.style.top) || 0 })
    }
    const pid = primaryId()
    const pEl = pid ? getEl(pid) : null
    if (pEl) {
      startRect = { x: parseFloat(pEl.style.left) || 0, y: parseFloat(pEl.style.top) || 0, w: pEl.offsetWidth, h: pEl.offsetHeight }
    }
  }

  function onMouseMove(e: MouseEvent) {
    if (mode === 'none') return
    const s = callbacks.getScale()
    const dx = (e.clientX - startMouse.x) / s
    const dy = (e.clientY - startMouse.y) / s

    if (mode === 'pending-move') {
      if (Math.abs(dx * s) < DRAG_THRESHOLD && Math.abs(dy * s) < DRAG_THRESHOLD) return
      mode = 'moving'
      canvasEl.style.cursor = 'grabbing'
      canvasEl.style.userSelect = 'none'
    }

    if (mode === 'moving') {
      // Compute snap delta based on primary element
      let snapDx = dx, snapDy = dy
      const pid = primaryId()
      const startP = pid ? startPositions.get(pid) : undefined
      if (startP) {
        let rect: Rect = { x: Math.round(startP.x + dx), y: Math.round(startP.y + dy), w: startRect.w, h: startRect.h }
        if (callbacks.isGridSnapEnabled()) {
          const g = callbacks.getGridSize()
          rect.x = Math.round(rect.x / g) * g
          rect.y = Math.round(rect.y / g) * g
          showGuides(null, null)
        } else {
          const snapped = applySnap(rect, selectedIds)
          rect = snapped.rect
          showGuides(snapped.gx, snapped.gy)
        }
        snapDx = rect.x - startP.x
        snapDy = rect.y - startP.y
      }

      for (const [sid, sp] of startPositions) {
        const nx = Math.round(sp.x + snapDx)
        const ny = Math.round(sp.y + snapDy)
        const el = getEl(sid)
        if (el) { el.style.left = `${nx}px`; el.style.top = `${ny}px` }
        const ov = overlayMap.get(sid)
        if (ov) { ov.style.left = `${nx}px`; ov.style.top = `${ny}px` }
      }
    }

    if (mode === 'resizing' && resizeDir && target) {
      const rect = computeResize(resizeDir, dx, dy, e.shiftKey)
      target.style.left = `${rect.x}px`; target.style.top = `${rect.y}px`
      target.style.width = `${rect.w}px`; target.style.height = `${rect.h}px`
      const ov = overlayMap.get(primaryId()!)
      if (ov) { ov.style.left = `${rect.x}px`; ov.style.top = `${rect.y}px`; ov.style.width = `${rect.w}px`; ov.style.height = `${rect.h}px` }
    }

    if (mode === 'rotating' && target) {
      const cr = canvasEl.getBoundingClientRect()
      const mx = (e.clientX - cr.left) / s
      const my = (e.clientY - cr.top) / s
      const curAngle = Math.atan2(mx - rotCenter.x, -(my - rotCenter.y))
      let rotation = startRotation + (curAngle - startAngle) * (180 / Math.PI)
      if (e.shiftKey) rotation = Math.round(rotation / 15) * 15
      target.style.transform = `rotate(${rotation}deg)`
      target.style.transformOrigin = 'center center'
      target.dataset.rotation = String(rotation)
      const ov = overlayMap.get(primaryId()!)
      if (ov) { ov.style.transform = `rotate(${rotation}deg)`; ov.style.transformOrigin = 'center center' }
    }
  }

  function onMouseUp() {
    if (mode === 'none') return
    clearGuides()
    canvasEl.style.cursor = ''
    canvasEl.style.userSelect = ''

    if (mode === 'moving') {
      const moves: Array<{ id: string; x: number; y: number }> = []
      let changed = false
      for (const [sid, sp] of startPositions) {
        const el = getEl(sid)
        if (el) {
          const nx = parseFloat(el.style.left) || 0
          const ny = parseFloat(el.style.top) || 0
          if (nx !== sp.x || ny !== sp.y) changed = true
          moves.push({ id: sid, x: nx, y: ny })
        }
      }
      if (changed) callbacks.onMoveEnd(moves)
    }

    if (mode === 'resizing' && target) {
      const pid = primaryId()
      if (pid) {
        const nx = parseFloat(target.style.left) || 0
        const ny = parseFloat(target.style.top) || 0
        const nw = target.offsetWidth, nh = target.offsetHeight
        if (nx !== startRect.x || ny !== startRect.y || nw !== startRect.w || nh !== startRect.h) {
          callbacks.onResizeEnd(pid, nx, ny, nw, nh)
        }
      }
    }

    if (mode === 'rotating' && target) {
      const pid = primaryId()
      if (pid) {
        const rotation = parseFloat(target.dataset.rotation ?? '0')
        if (Math.abs(rotation - startRotation) > 0.1) {
          callbacks.onRotateEnd(pid, Math.round(rotation * 10) / 10)
        }
      }
    }

    mode = 'none'
    target = null
    resizeDir = null
    startPositions.clear()
  }

  // ─── Attach ─────────────────────────────────────────────

  canvasEl.addEventListener('mousedown', onMouseDown)
  document.addEventListener('mousemove', onMouseMove)
  document.addEventListener('mouseup', onMouseUp)

  return {
    destroy() {
      canvasEl.removeEventListener('mousedown', onMouseDown)
      document.removeEventListener('mousemove', onMouseMove)
      document.removeEventListener('mouseup', onMouseUp)
      clearOverlays()
      clearGuides()
    },
    getSelectedIds: () => [...selectedIds],
    select,
    toggleSelect,
    selectAll,
    deselect,
  }
}
