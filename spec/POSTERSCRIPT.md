# PosterScript Language Specification v0.1

PosterScript is an open, plain-text format for AI-generated posters.
An LLM writes a `.poster` file. A renderer turns it into a visual.
A user (or another LLM call) edits the `.poster` file. The renderer updates instantly.

---

## Design Principles

1. **AI-writable** — Declarative, not imperative. Describe *what*, not *how*.
2. **Deterministic** — Same `.poster` file always produces identical output.
3. **Surgically editable** — Change one line to change one element. Nothing else shifts.
4. **Platform-independent** — Plain text. No proprietary runtime required.

---

## File Structure

A `.poster` file is a sequence of **blocks**. Each block:
- Starts with `@blocktype` on its own line (no indentation)
- Contains `key: value` pairs, indented by 2 spaces
- Ends when the next `@block` begins or EOF is reached
- May include **flags** — lines starting with `@` inside the block (e.g. `@editable`)

```
@canvas
  size: 420x600
  unit: px

@bg
  color: #0a0010

@text
  id: headline
  @editable
  x: 40  y: 300
  content: Hello World
  size: 48
  color: #ffffff
```

---

## Comments

Lines beginning with `//` are ignored.

```
// This is a comment
```

---

## Units

- **Bare number** → pixels: `x: 40` means 40px
- **Percent** → relative to canvas: `w: 100%` means full canvas width, `h: 50%` means half canvas height
- Percentages are resolved at parse time into absolute px values

---

## Block Reference

### @canvas *(required, must be first)*

Defines the poster dimensions.

| Key  | Type     | Default  | Description             |
|------|----------|----------|-------------------------|
| size | WxH      | 420x600  | Canvas size in pixels   |
| unit | string   | px       | Unit (px only for now)  |

```
@canvas
  size: 800x1100
  unit: px
```

---

### @bg

Canvas background. Must appear after `@canvas`.

| Key     | Type           | Default     | Description                      |
|---------|----------------|-------------|----------------------------------|
| color   | color          | #ffffff     | Solid color or CSS gradient      |
| image   | url            | —           | Background image URL             |
| fit     | cover/contain  | cover       | Image fit mode                   |
| opacity | 0–1            | 1           | Layer opacity                    |

```
@bg
  color: linear-gradient(160deg, #0f0f1a, #1a0f2e)
```

```
@bg
  image: https://example.com/bg.jpg
  fit: cover
  opacity: 0.6
```

---

### @image

A raster image element.

| Key     | Type          | Required | Description                    |
|---------|---------------|----------|--------------------------------|
| id      | string        | yes      | Unique identifier              |
| src     | url or path   | yes      | Image source                   |
| x       | px or %       | yes      | Left position                  |
| y       | px or %       | yes      | Top position                   |
| w       | px or %       | yes      | Width                          |
| h       | px or %       | yes      | Height                         |
| fit     | cover/contain/fill | cover | How image fills the box      |
| opacity | 0–1           | —        | Opacity (default 1)            |
| radius  | px            | —        | Border radius                  |

```
@image
  id: hero
  src: https://images.unsplash.com/photo-abc?w=800
  x: 0  y: 0  w: 100%  h: 60%
  fit: cover
  opacity: 0.85
```

---

### @text

A text element. The most important block.

| Key         | Type                      | Default      | Description                        |
|-------------|---------------------------|--------------|-------------------------------------|
| id          | string                    | required     | Unique identifier                   |
| x           | px or %                   | required     | Left position                       |
| y           | px or %                   | required     | Top position                        |
| w           | px or %                   | —            | Max width (wraps if set)            |
| h           | px or %                   | —            | Fixed height (clips if set)         |
| content     | string                    | required     | Text content. Use \n for line break |
| font        | string                    | system-ui    | Font name (Google Fonts supported)  |
| size        | number (px)               | 16           | Font size                           |
| weight      | 100–900 or bold/normal    | 400          | Font weight                         |
| color       | color                     | #000000      | Text color                          |
| align       | left/center/right         | left         | Horizontal alignment                |
| valign      | top/middle/bottom         | top          | Vertical alignment (needs h set)    |
| line-height | number                    | 1.35         | Line height multiplier              |
| tracking    | number (px)               | 0            | Letter spacing in px                |
| uppercase   | true/false                | false        | Force uppercase                     |
| opacity     | 0–1                       | 1            | Opacity                             |
| bg          | color                     | —            | Background fill (for button-style)  |
| radius      | px                        | 0            | Border radius (used with bg)        |
| padding     | px                        | 0            | Inner padding (used with bg)        |

**Flags:**

`@editable` — marks this text as LLM-editable. The LLM should surgically change
only the `content:` line of this block when asked to edit text. Never regenerate
the entire poster to change an @editable field.

```
@text
  id: artist-name
  @editable
  x: 40  y: 320
  w: 340
  content: NOVA ECLIPSE
  font: Bebas Neue
  size: 64
  weight: 900
  color: #ffffff
  tracking: 2
```

```
@text
  id: cta-btn
  @editable
  x: 40  y: 500
  w: 160  h: 44
  content: 지금 등록하기
  font: Noto Sans KR
  size: 14
  weight: 600
  color: #ffffff
  align: center
  valign: middle
  bg: #7c6cff
  radius: 8
  padding: 12
```

---

### @shape

A geometric shape (rectangle, decorative element).

| Key     | Type         | Required | Description             |
|---------|--------------|----------|-------------------------|
| id      | string       | yes      | Unique identifier       |
| x       | px or %      | yes      | Left position           |
| y       | px or %      | yes      | Top position            |
| w       | px or %      | yes      | Width                   |
| h       | px or %      | yes      | Height                  |
| fill    | color        | yes      | Fill color or gradient  |
| radius  | px           | —        | Border radius           |
| opacity | 0–1          | —        | Opacity                 |

```
@shape
  id: accent-bar
  x: 40  y: 310
  w: 48  h: 3
  fill: #ff3aff
  radius: 2
```

```
@shape
  id: overlay
  x: 0  y: 40%
  w: 100%  h: 60%
  fill: linear-gradient(to bottom, transparent, #0a0010 60%)
```

---

## Multiline Content

Use `\n` for line breaks within `content:`.

```
@text
  id: headline
  @editable
  content: 인공지능의\n미래를 만나다
  size: 52
  line-height: 1.1
```

---

## Color Values

Any valid CSS color:
- Hex: `#ff3aff`, `#fff`
- RGB/RGBA: `rgba(255, 58, 255, 0.8)`
- Gradients: `linear-gradient(to bottom, transparent, #000)`
- Named: `white`, `black`, `transparent`

---

## Coordinate Shorthand

Multiple keys can be written on one line separated by spaces:

```
x: 40  y: 300  w: 320  h: 60
```

This is equivalent to:
```
x: 40
y: 300
w: 320
h: 60
```

---

## Render Order

Blocks render in the order they appear in the file (top = bottom layer).
Later blocks appear on top of earlier blocks.

---

## Example: Minimal Poster

```
@canvas
  size: 420x600

@bg
  color: #0f0f1a

@text
  id: title
  @editable
  x: 40  y: 200
  w: 340
  content: 제목을 여기에
  font: Noto Sans KR
  size: 48
  weight: 700
  color: #ffffff

@text
  id: subtitle
  @editable
  x: 40  y: 270
  w: 340
  content: 부제목
  size: 18
  color: rgba(255,255,255,0.6)
```

---

## LLM Usage Guide

### Generating a poster

When asked to create a poster, output a complete `.poster` file.
Mark all user-facing text blocks with `@editable`.
Do not mark decorative shapes or background elements as editable.

### Editing a poster

When asked to change text (e.g. "날짜를 9월로 바꿔줘"):
1. Find the relevant `@text` block by its `id` or `content`
2. Change ONLY the `content:` line
3. Return the full updated `.poster` file
4. Never regenerate the entire poster

**Wrong:**
```
// Re-generating entire poster because user asked to change one word
@canvas
  size: 420x600
...
```

**Correct:**
```
// Only this line changed:
  content: 9월 20일 토요일
```

### Identifying editable fields

Fields marked `@editable` are the ones users typically want to change:
- Event names, dates, venues
- Headlines, body copy, CTAs
- Prices, contact info

Fields NOT marked `@editable` are design decisions:
- Background colors and gradients
- Decorative shapes and accent lines
- Layout positions and sizes

---

## Versioning

This is v0.1. The spec may evolve. Parsers should ignore unknown keys and blocks
gracefully (never throw on unknown input).
