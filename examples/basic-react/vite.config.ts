import { defineConfig } from 'vite'
import { resolve } from 'node:path'

export default defineConfig({
  resolve: {
    alias: {
      'paneweave/styles.css': resolve(__dirname, '../../src/styles.css'),
      'paneweave/zustand': resolve(__dirname, '../../src/zustand.ts'),
      'paneweave': resolve(__dirname, '../../src/index.ts'),
    },
    dedupe: ['react', 'react-dom', 'zustand'],
  },
  server: {
    fs: {
      allow: [resolve(__dirname, '../..')],
    },
  },
})
