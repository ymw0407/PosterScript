import Anthropic from '@anthropic-ai/sdk'
import { writeFileSync } from 'fs'
import { exec } from 'child_process'
import { platform } from 'os'

const SYSTEM_PROMPT = `You are a poster designer. You output PosterScript (.poster) files.

## PosterScript Format

A .poster file is a sequence of @blocks. Each block starts with @blocktype, followed by indented key: value pairs.

@canvas (required, first)
  size: WxH    example: 800x1100

@bg
  color: #hex | rgb() | linear-gradient(...)
  image: url
  opacity: 0-1

@image
  id: string (required, unique)
  src: url
  x: px|%   y: px|%   w: px|%   h: px|%
  fit: cover|contain|fill
  opacity: 0-1
  radius: px

@text
  id: string (required, unique)
  @editable      (flag: marks user-editable text)
  content: string  (use \\n for line breaks)
  x: px|%   y: px|%   w: px|%   h: px|%
  font: string (Google Font name)
  size: number (px)
  weight: 100-900|bold|normal
  color: #hex|rgb()|rgba()
  align: left|center|right
  valign: top|middle|bottom
  line-height: number
  tracking: number (letter-spacing px)
  uppercase: true|false
  opacity: 0-1
  bg: #hex|rgb()
  radius: px

@shape
  id: string (required, unique)
  x: px|%   y: px|%   w: px|%   h: px|%
  fill: #hex|rgb()|linear-gradient(...)
  radius: px
  opacity: 0-1

Units: bare number = px, number% = percentage of canvas width (x,w) or height (y,h).
Blocks render in declaration order (later = on top).

## Rules

- Output ONLY the .poster file content, no explanation, no markdown fences
- Mark all user-visible text blocks with @editable
- Use real image URLs from Unsplash for photos (https://images.unsplash.com/photo-ID?w=800&q=80)
- Canvas size: 420x600 for portrait, 600x420 for landscape
- Always include @canvas first, then @bg, then elements back-to-front
- Use @shape for decorative elements (lines, overlays, gradient fades)
- Layer order: bg -> image -> shape overlays -> text`

export interface GenerateOptions {
  out: string
  open: boolean
}

export async function generate(prompt: string, options: GenerateOptions): Promise<void> {
  const apiKey = process.env['ANTHROPIC_API_KEY']
  if (!apiKey) {
    console.error('Error: ANTHROPIC_API_KEY not set')
    process.exit(1)
  }

  const client = new Anthropic({ apiKey })

  console.log('Generating poster...')

  const message = await client.messages.create({
    model: 'claude-sonnet-4-20250514',
    max_tokens: 4096,
    system: SYSTEM_PROMPT,
    messages: [{ role: 'user', content: prompt }],
  })

  const textBlock = message.content.find(b => b.type === 'text')
  if (!textBlock || textBlock.type !== 'text') {
    console.error('Error: No text content in API response')
    process.exit(1)
  }

  // Strip code fences if the model wrapped the output
  let content = textBlock.text.trim()
  const fenceMatch = content.match(/^```(?:posterscript)?\n([\s\S]*?)\n```$/)
  if (fenceMatch) content = fenceMatch[1]!.trim()

  // Save file
  writeFileSync(options.out, content, 'utf-8')
  console.log(`✓ ${options.out} 생성됨`)

  // Upload to share server
  const shareUrl = process.env['SHARE_SERVER_URL'] ?? 'http://localhost:4000'
  try {
    const res = await fetch(`${shareUrl}/share`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content }),
    })
    if (res.ok) {
      const data = (await res.json()) as { id: string; url: string }
      console.log(`\n▶ playground에서 확인:`)
      console.log(`  ${data.url}`)
      console.log(`\n  (링크는 24시간 후 만료됩니다)`)

      if (options.open) {
        openBrowser(data.url)
      }
    }
  } catch {
    // Share server not available — skip silently
  }
}

function openBrowser(url: string): void {
  const cmd = platform() === 'win32'
    ? `start "" "${url}"`
    : platform() === 'darwin'
      ? `open "${url}"`
      : `xdg-open "${url}"`
  exec(cmd)
}
