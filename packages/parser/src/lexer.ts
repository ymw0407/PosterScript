// Lexer: raw source string → array of RawBlock tokens
// No interpretation, just structure extraction.

export interface RawBlock {
  type: string           // block type without '@' e.g. 'text', 'image'
  flags: string[]        // flag names without '@' e.g. ['editable']
  props: RawProps        // key → raw string value
  lineStart: number      // for error reporting
}

export type RawProps = Record<string, string>

export function lex(source: string): RawBlock[] {
  const lines = source.split('\n')
  const blocks: RawBlock[] = []
  let current: RawBlock | null = null

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i]
    if (raw === undefined) continue
    const line = raw.trimEnd()
    const trimmed = line.trim()

    // Skip empty lines and comments
    if (!trimmed || trimmed.startsWith('//')) continue

    // New block declaration (no indentation, starts with @)
    if (/^@\w/.test(line)) {
      if (current) blocks.push(current)
      const blockType = trimmed.slice(1).toLowerCase()
      current = { type: blockType, flags: [], props: {}, lineStart: i + 1 }
      continue
    }

    if (!current) continue

    // Indented line inside a block
    // Flag line: starts with @, no colon
    if (/^\s+@\w+$/.test(line)) {
      const flag = trimmed.slice(1).toLowerCase()
      current.flags.push(flag)
      continue
    }

    // Key-value line(s)
    // Handle shorthand: "x: 40  y: 100  w: 320  h: 60"
    // Split on 2+ spaces between pairs, then parse each
    const pairs = splitShorthand(trimmed)
    for (const pair of pairs) {
      const colonIdx = pair.indexOf(':')
      if (colonIdx === -1) continue
      const key = pair.slice(0, colonIdx).trim()
      const value = pair.slice(colonIdx + 1).trim()
      if (key) current.props[key] = value
    }
  }

  if (current) blocks.push(current)
  return blocks
}

/**
 * Splits a shorthand line like "x: 40  y: 100  w: 50%" into
 * individual "key: value" strings.
 *
 * Rule: split on 2+ spaces that are followed by a word + colon pattern.
 * This avoids splitting content values that contain spaces.
 */
function splitShorthand(line: string): string[] {
  // Check if line looks like shorthand (multiple key: value on one line)
  // Pattern: at least two occurrences of "word:"
  const keyPattern = /\b\w[\w-]*\s*:/g
  const matches = [...line.matchAll(keyPattern)]
  if (matches.length <= 1) return [line]

  // Split on 2+ spaces that precede a key pattern
  const parts = line.split(/\s{2,}(?=[\w-]+\s*:)/)
  return parts.filter(p => p.trim())
}
