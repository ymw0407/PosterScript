# CLI Rules

Applies to: `packages/cli/**`

## Commands

### `posterscript render <file.poster>`
Opens browser with live preview. Hot-reloads on file save.
Uses Vite dev server with renderer package.

### `posterscript export <file.poster> [options]`
```
Options:
  --format  png | pdf          (default: png)
  --scale   number             (default: 2)
  --out     output filename    (default: <input>.png)
```
Renders headlessly via Playwright, saves to file.

### `posterscript generate "<prompt>" [options]`
```
Options:
  --out     output filename    (default: poster.poster)
  --open    open preview after generation (default: true)
```
Calls Claude API with POSTERSCRIPT spec as system prompt.
Requires `ANTHROPIC_API_KEY` environment variable.
Saves generated `.poster` to file, then opens preview.

### `posterscript validate <file.poster>`
Parses file, reports warnings (missing ids, unknown blocks, etc).
Exit code 0 if no errors, 1 if errors found.

## Generate Command — System Prompt

When calling Claude API for `generate`, use this system prompt:

```
You are a poster designer. You output PosterScript (.poster) files.

PosterScript format:
[embed full contents of spec/POSTERSCRIPT.md here at build time]

Rules:
- Output ONLY the .poster file content, no explanation, no markdown fences
- Mark all user-visible text blocks with @editable
- Use real image URLs from Unsplash for photos (format: https://images.unsplash.com/photo-ID?w=800&q=80)
- Canvas size: 420x600 for portrait, 600x420 for landscape
- Always include @canvas first, then @bg, then elements back-to-front
```

## Error Handling

- File not found → `Error: File not found: <path>` + exit 1
- Invalid .poster → show warnings from parser + exit 1
- Missing API key → `Error: ANTHROPIC_API_KEY not set` + exit 1
- Playwright not installed → `Error: Run: npx playwright install chromium` + exit 1
