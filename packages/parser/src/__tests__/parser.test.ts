import { describe, it, expect } from 'vitest'
import { parse } from '../index.js'
import type { TextBlock, ImageBlock, ShapeBlock, BgBlock } from '../index.js'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

// Helper to unwrap ParseResult
function unwrap(source: string) {
  const result = parse(source)
  if (!result.ok) throw new Error(`Parse failed: ${result.errors[0]?.message}`)
  return result.value
}

const CANVAS = `@canvas\n  size: 420x600\n`

// ─── @canvas ────────────────────────────────────────────

describe('parse — @canvas', () => {
  it('parses size', () => {
    const ast = unwrap(CANVAS)
    expect(ast.canvas).toEqual({ width: 420, height: 600 })
  })

  it('parses large canvas', () => {
    const ast = unwrap(`@canvas\n  size: 800x1100\n`)
    expect(ast.canvas).toEqual({ width: 800, height: 1100 })
  })

  it('uses default 420x600 when @canvas missing', () => {
    const ast = unwrap('')
    expect(ast.canvas).toEqual({ width: 420, height: 600 })
    expect(ast.warnings).toHaveLength(1)
  })

  it('uses default on invalid size format', () => {
    const ast = unwrap(`@canvas\n  size: abc\n`)
    expect(ast.canvas).toEqual({ width: 420, height: 600 })
    expect(ast.warnings.some(w => w.message.includes('Invalid'))).toBe(true)
  })
})

// ─── @bg ────────────────────────────────────────────────

describe('parse — @bg', () => {
  it('parses solid color', () => {
    const ast = unwrap(`${CANVAS}@bg\n  color: #0f0f1a\n`)
    const bg = ast.blocks[0] as BgBlock
    expect(bg.type).toBe('bg')
    expect(bg.color).toBe('#0f0f1a')
  })

  it('parses linear-gradient', () => {
    const ast = unwrap(`${CANVAS}@bg\n  color: linear-gradient(to bottom, #000, #fff)\n`)
    const bg = ast.blocks[0] as BgBlock
    expect(bg.color).toBe('linear-gradient(to bottom, #000, #fff)')
  })

  it('parses image + opacity', () => {
    const ast = unwrap(`${CANVAS}@bg\n  image: https://example.com/bg.jpg\n  opacity: 0.6\n`)
    const bg = ast.blocks[0] as BgBlock
    expect(bg.image).toBe('https://example.com/bg.jpg')
    expect(bg.opacity).toBe(0.6)
  })

  it('defaults color to #ffffff', () => {
    const ast = unwrap(`${CANVAS}@bg\n  opacity: 0.5\n`)
    const bg = ast.blocks[0] as BgBlock
    expect(bg.color).toBe('#ffffff')
  })

  it('opacity 0 is preserved (not coerced to 1)', () => {
    const ast = unwrap(`${CANVAS}@bg\n  color: #000\n  opacity: 0\n`)
    const bg = ast.blocks[0] as BgBlock
    expect(bg.opacity).toBe(0)
  })
})

// ─── @text ──────────────────────────────────────────────

describe('parse — @text', () => {
  const basic = `${CANVAS}@text\n  id: title\n  x: 40  y: 100\n  content: Hello World\n  size: 24\n  color: #fff\n`

  it('parses basic text block', () => {
    const ast = unwrap(basic)
    const block = ast.blocks[0] as TextBlock
    expect(block.type).toBe('text')
    expect(block.id).toBe('title')
    expect(block.x).toBe(40)
    expect(block.y).toBe(100)
    expect(block.content).toBe('Hello World')
    expect(block.size).toBe(24)
    expect(block.color).toBe('#fff')
  })

  it('@editable flag sets editable: true', () => {
    const src = `${CANVAS}@text\n  id: t\n  @editable\n  x: 0  y: 0\n  content: hi\n`
    const ast = unwrap(src)
    const block = ast.blocks[0] as TextBlock
    expect(block.editable).toBe(true)
  })

  it('editable defaults to false', () => {
    const ast = unwrap(basic)
    const block = ast.blocks[0] as TextBlock
    expect(block.editable).toBe(false)
  })

  it('resolves % units for x, y', () => {
    const src = `${CANVAS}@text\n  id: t\n  x: 50%  y: 25%\n  content: test\n`
    const ast = unwrap(src)
    const block = ast.blocks[0] as TextBlock
    expect(block.x).toBe(210)   // 50% of 420
    expect(block.y).toBe(150)   // 25% of 600
  })

  it('resolves % units for w, h', () => {
    const src = `${CANVAS}@text\n  id: t\n  x: 0  y: 0\n  w: 100%  h: 50%\n  content: test\n`
    const ast = unwrap(src)
    const block = ast.blocks[0] as TextBlock
    expect(block.w).toBe(420)
    expect(block.h).toBe(300)
  })

  it('converts \\n in content to real newline', () => {
    const src = `${CANVAS}@text\n  id: t\n  x: 0  y: 0\n  content: line one\\nline two\n`
    const ast = unwrap(src)
    const block = ast.blocks[0] as TextBlock
    expect(block.content).toBe('line one\nline two')
  })

  it('skips block with missing id', () => {
    const src = `${CANVAS}@text\n  x: 0  y: 0\n  content: no id\n`
    const ast = unwrap(src)
    expect(ast.blocks).toHaveLength(0)
    expect(ast.warnings.some(w => w.message.includes('id'))).toBe(true)
  })

  it('skips block with missing content', () => {
    const src = `${CANVAS}@text\n  id: t\n  x: 0  y: 0\n`
    const ast = unwrap(src)
    expect(ast.blocks).toHaveLength(0)
    expect(ast.warnings.some(w => w.message.includes('content'))).toBe(true)
  })

  it('skips block with missing x or y', () => {
    const src = `${CANVAS}@text\n  id: t\n  content: hi\n`
    const ast = unwrap(src)
    expect(ast.blocks).toHaveLength(0)
  })

  it('applies defaults for missing optional properties', () => {
    const src = `${CANVAS}@text\n  id: t\n  x: 0  y: 0\n  content: hi\n`
    const ast = unwrap(src)
    const block = ast.blocks[0] as TextBlock
    expect(block.font).toBe('sans-serif')
    expect(block.size).toBe(16)
    expect(block.weight).toBe('400')
    expect(block.color).toBe('#000000')
    expect(block.align).toBe('left')
    expect(block.valign).toBe('top')
    expect(block.lineHeight).toBe(1.35)
    expect(block.tracking).toBe(0)
    expect(block.uppercase).toBe(false)
    expect(block.opacity).toBe(1)
    expect(block.bg).toBe(null)
    expect(block.radius).toBe(0)
    expect(block.w).toBe(null)
    expect(block.h).toBe(null)
  })

  it('parses button-style text (bg, radius, align, valign)', () => {
    const src = `${CANVAS}@text\n  id: btn\n  x: 40  y: 400\n  w: 160  h: 44\n  content: Click\n  bg: #7c6cff\n  radius: 8\n  align: center\n  valign: middle\n`
    const ast = unwrap(src)
    const block = ast.blocks[0] as TextBlock
    expect(block.bg).toBe('#7c6cff')
    expect(block.radius).toBe(8)
    expect(block.align).toBe('center')
    expect(block.valign).toBe('middle')
  })

  it('parses font, weight, line-height, tracking, uppercase', () => {
    const src = `${CANVAS}@text\n  id: t\n  x: 0  y: 0\n  content: ABC\n  font: Bebas Neue\n  weight: 700\n  line-height: 1.1\n  tracking: 3\n  uppercase: true\n`
    const ast = unwrap(src)
    const block = ast.blocks[0] as TextBlock
    expect(block.font).toBe('Bebas Neue')
    expect(block.weight).toBe('700')
    expect(block.lineHeight).toBe(1.1)
    expect(block.tracking).toBe(3)
    expect(block.uppercase).toBe(true)
  })

  it('opacity 0 is preserved', () => {
    const src = `${CANVAS}@text\n  id: t\n  x: 0  y: 0\n  content: hi\n  opacity: 0\n`
    const ast = unwrap(src)
    const block = ast.blocks[0] as TextBlock
    expect(block.opacity).toBe(0)
  })
})

// ─── @image ─────────────────────────────────────────────

describe('parse — @image', () => {
  const basic = `${CANVAS}@image\n  id: hero\n  src: https://example.com/img.jpg\n  x: 0  y: 0  w: 100%  h: 60%\n  fit: cover\n`

  it('parses basic image block', () => {
    const ast = unwrap(basic)
    const block = ast.blocks[0] as ImageBlock
    expect(block.type).toBe('image')
    expect(block.id).toBe('hero')
    expect(block.src).toBe('https://example.com/img.jpg')
    expect(block.w).toBe(420)   // 100% of 420
    expect(block.h).toBe(360)   // 60% of 600
    expect(block.fit).toBe('cover')
  })

  it('resolves % units', () => {
    const src = `${CANVAS}@image\n  id: i\n  src: https://a.com/b.jpg\n  x: 50%  y: 10%  w: 80%  h: 40%\n`
    const ast = unwrap(src)
    const block = ast.blocks[0] as ImageBlock
    expect(block.x).toBe(210)
    expect(block.y).toBe(60)
    expect(block.w).toBe(336)
    expect(block.h).toBe(240)
  })

  it('defaults fit to cover', () => {
    const src = `${CANVAS}@image\n  id: i\n  src: https://a.com/b.jpg\n  x: 0  y: 0  w: 100  h: 100\n`
    const ast = unwrap(src)
    const block = ast.blocks[0] as ImageBlock
    expect(block.fit).toBe('cover')
  })

  it('parses contain and fill fit', () => {
    const containSrc = `${CANVAS}@image\n  id: i\n  src: https://a.com/b.jpg\n  x: 0  y: 0  w: 100  h: 100\n  fit: contain\n`
    const fillSrc = `${CANVAS}@image\n  id: i\n  src: https://a.com/b.jpg\n  x: 0  y: 0  w: 100  h: 100\n  fit: fill\n`
    expect((unwrap(containSrc).blocks[0] as ImageBlock).fit).toBe('contain')
    expect((unwrap(fillSrc).blocks[0] as ImageBlock).fit).toBe('fill')
  })

  it('defaults opacity to 1, radius to 0', () => {
    const src = `${CANVAS}@image\n  id: i\n  src: https://a.com/b.jpg\n  x: 0  y: 0  w: 100  h: 100\n`
    const ast = unwrap(src)
    const block = ast.blocks[0] as ImageBlock
    expect(block.opacity).toBe(1)
    expect(block.radius).toBe(0)
  })

  it('skips block with missing src', () => {
    const src = `${CANVAS}@image\n  id: hero\n  x: 0  y: 0  w: 100  h: 100\n`
    const ast = unwrap(src)
    expect(ast.blocks).toHaveLength(0)
    expect(ast.warnings.some(w => w.message.includes('src'))).toBe(true)
  })

  it('skips block with missing id', () => {
    const src = `${CANVAS}@image\n  src: https://a.com/b.jpg\n  x: 0  y: 0  w: 100  h: 100\n`
    const ast = unwrap(src)
    expect(ast.blocks).toHaveLength(0)
  })
})

// ─── @shape ─────────────────────────────────────────────

describe('parse — @shape', () => {
  it('parses shape with fill', () => {
    const src = `${CANVAS}@shape\n  id: bar\n  x: 40  y: 300\n  w: 48  h: 3\n  fill: #ff3aff\n  radius: 2\n`
    const ast = unwrap(src)
    const block = ast.blocks[0] as ShapeBlock
    expect(block.type).toBe('shape')
    expect(block.fill).toBe('#ff3aff')
    expect(block.radius).toBe(2)
  })

  it('parses gradient fill', () => {
    const src = `${CANVAS}@shape\n  id: overlay\n  x: 0  y: 40%\n  w: 100%  h: 60%\n  fill: linear-gradient(to bottom, transparent, #000)\n`
    const ast = unwrap(src)
    const block = ast.blocks[0] as ShapeBlock
    expect(block.fill).toBe('linear-gradient(to bottom, transparent, #000)')
    expect(block.y).toBe(240)   // 40% of 600
    expect(block.w).toBe(420)   // 100% of 420
    expect(block.h).toBe(360)   // 60% of 600
  })

  it('defaults fill to transparent', () => {
    const src = `${CANVAS}@shape\n  id: s\n  x: 0  y: 0  w: 100  h: 100\n`
    const ast = unwrap(src)
    const block = ast.blocks[0] as ShapeBlock
    expect(block.fill).toBe('transparent')
  })

  it('defaults radius to 0, opacity to 1, border to null', () => {
    const src = `${CANVAS}@shape\n  id: s\n  x: 0  y: 0  w: 100  h: 100\n  fill: #000\n`
    const ast = unwrap(src)
    const block = ast.blocks[0] as ShapeBlock
    expect(block.radius).toBe(0)
    expect(block.opacity).toBe(1)
    expect(block.border).toBe(null)
  })

  it('parses border', () => {
    const src = `${CANVAS}@shape\n  id: s\n  x: 0  y: 0  w: 100  h: 100\n  border: 1px solid #fff\n`
    const ast = unwrap(src)
    const block = ast.blocks[0] as ShapeBlock
    expect(block.border).toBe('1px solid #fff')
  })

  it('skips block with missing id', () => {
    const src = `${CANVAS}@shape\n  x: 0  y: 0  w: 100  h: 100\n  fill: #000\n`
    const ast = unwrap(src)
    expect(ast.blocks).toHaveLength(0)
  })

  it('skips block with missing position/size', () => {
    const src = `${CANVAS}@shape\n  id: s\n  x: 0  y: 0\n  fill: #000\n`
    const ast = unwrap(src)
    expect(ast.blocks).toHaveLength(0)
  })
})

// ─── Unknown blocks / properties ────────────────────────

describe('parse — unknown blocks and properties', () => {
  it('ignores unknown block type with warning', () => {
    const src = `${CANVAS}@unknownblock\n  foo: bar\n@text\n  id: t\n  x: 0  y: 0\n  content: hi\n`
    const ast = unwrap(src)
    expect(ast.blocks).toHaveLength(1)
    expect(ast.warnings.some(w => w.message.includes('unknownblock'))).toBe(true)
  })

  it('ignores unknown properties on known blocks', () => {
    const src = `${CANVAS}@text\n  id: t\n  x: 0  y: 0\n  content: hi\n  unknown-prop: value\n  another: 42\n`
    const ast = unwrap(src)
    expect(ast.blocks).toHaveLength(1)
    expect(ast.warnings).toHaveLength(0)
  })
})

// ─── Render order ───────────────────────────────────────

describe('parse — render order', () => {
  it('preserves block declaration order', () => {
    const src = `
${CANVAS}
@bg
  color: #000

@shape
  id: bg-shape
  x: 0  y: 0  w: 100  h: 100
  fill: #000

@image
  id: photo
  src: https://example.com/a.jpg
  x: 0  y: 0  w: 100  h: 100

@text
  id: label
  x: 10  y: 10
  content: hello
`
    const ast = unwrap(src)
    expect(ast.blocks[0]?.type).toBe('bg')
    expect(ast.blocks[1]?.type).toBe('shape')
    expect(ast.blocks[2]?.type).toBe('image')
    expect(ast.blocks[3]?.type).toBe('text')
  })
})

// ─── Comments ───────────────────────────────────────────

describe('parse — comments', () => {
  it('ignores comment lines', () => {
    const src = `
// This is a comment
${CANVAS}
// Another comment
@text
  id: t
  // inline comment
  x: 0  y: 0
  content: hi
`
    const ast = unwrap(src)
    expect(ast.blocks).toHaveLength(1)
  })
})

// ─── ParseResult wrapper ────────────────────────────────

describe('parse — ParseResult', () => {
  it('returns ok: true for valid input', () => {
    const result = parse(CANVAS)
    expect(result.ok).toBe(true)
  })

  it('returns ok: true even for empty input (with warnings)', () => {
    const result = parse('')
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.value.warnings.length).toBeGreaterThan(0)
    }
  })
})

// ─── Example files ──────────────────────────────────────

describe('parse — example .poster files', () => {
  const examplesDir = resolve(__dirname, '../../../../examples')

  it('parses concert.poster', () => {
    const source = readFileSync(resolve(examplesDir, 'concert.poster'), 'utf-8')
    const ast = unwrap(source)
    expect(ast.canvas).toEqual({ width: 800, height: 1100 })

    // @bg block
    const bg = ast.blocks.find(b => b.type === 'bg') as BgBlock
    expect(bg).toBeDefined()
    expect(bg.color).toBe('#070010')

    // @image hero
    const hero = ast.blocks.find(b => b.type === 'image' && b.id === 'hero') as ImageBlock
    expect(hero).toBeDefined()
    expect(hero.w).toBe(800)        // 100% of 800
    expect(hero.h).toBeCloseTo(682) // 62% of 1100
    expect(hero.opacity).toBe(0.75)

    // @shape gradient-fade
    const fade = ast.blocks.find(b => b.type === 'shape' && b.id === 'gradient-fade') as ShapeBlock
    expect(fade).toBeDefined()
    expect(fade.fill).toContain('linear-gradient')

    // @text artist-name with @editable
    const artist = ast.blocks.find(b => b.type === 'text' && b.id === 'artist-name') as TextBlock
    expect(artist).toBeDefined()
    expect(artist.editable).toBe(true)
    expect(artist.content).toBe('NOVA ECLIPSE')
    expect(artist.font).toBe('Bebas Neue')
    expect(artist.uppercase).toBe(true)

    // @text cta with bg (button style)
    const cta = ast.blocks.find(b => b.type === 'text' && b.id === 'cta') as TextBlock
    expect(cta).toBeDefined()
    expect(cta.bg).toBe('#a855f7')
    expect(cta.align).toBe('center')
    expect(cta.valign).toBe('middle')
  })

  it('parses minimal.poster', () => {
    const source = readFileSync(resolve(examplesDir, 'minimal.poster'), 'utf-8')
    const ast = unwrap(source)
    expect(ast.canvas).toEqual({ width: 800, height: 1000 })

    // Multiline content with \n
    const headline = ast.blocks.find(b => b.type === 'text' && b.id === 'headline') as TextBlock
    expect(headline).toBeDefined()
    expect(headline.content).toBe('고요함이\n머무는 곳')
    expect(headline.editable).toBe(true)
    expect(headline.lineHeight).toBe(1.1)

    // Body text also has \n
    const body = ast.blocks.find(b => b.type === 'text' && b.id === 'body') as TextBlock
    expect(body.content).toContain('\n')

    // Total block count: bg(1) + shapes(3) + image(1) + texts(4) = 9
    expect(ast.blocks).toHaveLength(9)
  })

  it('parses product.poster', () => {
    const source = readFileSync(resolve(examplesDir, 'product.poster'), 'utf-8')
    const ast = unwrap(source)
    expect(ast.canvas).toEqual({ width: 800, height: 1000 })

    // Product image with contain fit, and % x position
    const product = ast.blocks.find(b => b.type === 'image' && b.id === 'product') as ImageBlock
    expect(product).toBeDefined()
    expect(product.fit).toBe('contain')
    expect(product.x).toBe(400)   // 50% of 800

    // Unknown property (transform) should be ignored silently
    expect(ast.warnings).toHaveLength(0)

    // CTA button
    const cta = ast.blocks.find(b => b.type === 'text' && b.id === 'cta') as TextBlock
    expect(cta).toBeDefined()
    expect(cta.bg).toBe('#1a1a1a')
    expect(cta.radius).toBe(4)
  })
})
