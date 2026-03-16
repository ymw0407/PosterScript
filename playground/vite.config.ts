import { defineConfig } from 'vite'
import { resolve } from 'path'

export default defineConfig({
  resolve: {
    alias: {
      '@posterscript/parser': resolve(__dirname, '../packages/parser/src/index.ts'),
      '@posterscript/renderer': resolve(__dirname, '../packages/renderer/src/index.ts'),
    },
  },
})
