const loadedFonts = new Set<string>()

export function loadFonts(fontNames: string[]): void {
  const toLoad = fontNames.filter(f => f && f !== 'sans-serif' && !loadedFonts.has(f))
  if (toLoad.length === 0) return

  for (const fontName of toLoad) {
    loadedFonts.add(fontName)
    const link = document.createElement('link')
    link.rel = 'stylesheet'
    link.href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(fontName)}:wght@100;300;400;500;600;700;900&display=swap`
    document.head.appendChild(link)
  }
}

export async function waitForFonts(): Promise<void> {
  await document.fonts.ready
}
