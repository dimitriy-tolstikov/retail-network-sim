import path from 'node:path'
import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const rootDir = path.dirname(fileURLToPath(import.meta.url))

// Vite 8 bundles with Rolldown, so chunking is configured through
// `codeSplitting` (manualChunks/advancedChunks are deprecated there).
// Vendor groups keep framework/UI code cached between releases.
// Do not give the charting stack (@ant-design/plots, @antv, d3) its own group:
// Vite's preload helper is shared by the entry and that chunk, so Rolldown puts
// the helper into it, the entry statically imports it, and index.html
// modulepreloads the whole ~420 kB gzip analytics bundle on startup. Left
// ungrouped, it stays inside the lazily imported AnalyticsScreen chunk.
const vendorChunkGroups = [
  {
    name: 'react',
    test: /[\\/]node_modules[\\/](react|react-dom|scheduler)[\\/]/,
    priority: 30,
  },
  {
    name: 'antd',
    test: /[\\/]node_modules[\\/](antd|@ant-design[\\/](?!plots|charts-util)|@rc-component[\\/]|rc-[^\\/]+[\\/]|@babel[\\/]runtime[\\/]|dayjs[\\/])/,
    priority: 10,
  },
]

// https://vite.dev/config/
export default defineConfig({
  // Relative base makes GitHub Pages project deploys work without a fixed repo name.
  base: './',
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(rootDir, './src'),
    },
  },
  server: {
    host: true,
  },
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: vendorChunkGroups,
        },
      },
    },
  },
})
