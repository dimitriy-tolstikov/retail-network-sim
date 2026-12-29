import path from 'node:path'
import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

const rootDir = path.dirname(fileURLToPath(import.meta.url))

/** Reads a positive number from the environment, falling back when unset/invalid. */
function envNumber(name: string, fallback: number): number {
  const value = Number(process.env[name])
  return Number.isFinite(value) && value > 0 ? value : fallback
}

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(rootDir, './src'),
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    // Avoid fork worker teardown issues in restricted environments.
    pool: 'threads',
    // Ant Design cold CSS-in-JS + userEvent under parallel jsdom workers can
    // exceed the default 5s budget (CPU oversubscription), not a true hang.
    // Heavy shell screens take ~40-60s on a loaded machine, so allow 60s by
    // default; override with VITEST_TEST_TIMEOUT when running on slower CI.
    testTimeout: envNumber('VITEST_TEST_TIMEOUT', 60_000),
    // Cap workers so antd/jsdom renders are not ~20x slower from oversubscription.
    // Two workers keep the suite parallel without starving each jsdom render;
    // override with VITEST_MAX_WORKERS on machines with more headroom.
    maxWorkers: envNumber('VITEST_MAX_WORKERS', 2),
    css: true,
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html'],
      include: ['src/domain/**/*.{ts,tsx}', 'src/storage/**/*.{ts,tsx}'],
      // UI/app stay out of the numeric gate on purpose: screen tests are
      // targeted and expensive (antd + jsdom), and their coverage swings with
      // the environment. The gate guards pure domain/storage logic instead.
      // Thresholds sit just below the measured domain+storage run
      // (86.6 / 74.3 / 93.2 / 88.5) so one uncovered defensive branch does not
      // fail CI, but a real regression does.
      thresholds: {
        statements: 85,
        branches: 72,
        functions: 91,
        lines: 87,
      },
    },
  },
})
