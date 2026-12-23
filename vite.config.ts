import path from 'node:path'
import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const rootDir = path.dirname(fileURLToPath(import.meta.url))

// Vite 8 bundles with Rolldown, so chunking is configured through
// `codeSplitting` (manualChunks/advancedChunks are deprecated there).
// Vendor groups keep the heavy charting stack out of the entry chunk and let
// framework/UI code stay cached between releases.
const vendorChunkGroups = [
  {
    name: 'react',
    test: /[\\/]node_modules[\\/](react|react-dom|scheduler)[\\/]/,
    priority: 30,
  },
  {
    name: 'plots',
    test: /[\\/]node_modules[\\/](@ant-design[\\/]plots|@ant-design[\\/]charts-util|@antv[\\/]|d3-[^\\/]+[\\/])/,
    priority: 20,
  },
  {
    name: 'antd',
    test: /[\\/]node_modules[\\/](antd|@ant-design[\\/](?!plots)|@rc-component[\\/]|rc-[^\\/]+[\\/]|@babel[\\/]runtime[\\/]|dayjs[\\/])/,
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
