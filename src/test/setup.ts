import '@testing-library/jest-dom/vitest'
import { vi } from 'vitest'

vi.mock('@ant-design/plots', () => ({
  Line: () => null,
  Column: () => null,
}))

Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => undefined,
    removeListener: () => undefined,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    dispatchEvent: () => false,
  }),
})

class ResizeObserverStub {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
}

Object.defineProperty(window, 'ResizeObserver', {
  writable: true,
  value: ResizeObserverStub,
})

// jsdom does not implement getComputedStyle(..., pseudoElement) and logs
// "Not implemented: Window's getComputedStyle() method: with pseudo-elements"
// (Ant Design / CSS-in-JS often request ::before / ::after). Strip the
// unsupported argument so the element's own computed style is returned.
const originalGetComputedStyle = window.getComputedStyle.bind(window)
window.getComputedStyle = ((elt: Element, _pseudoElt?: string | null) =>
  originalGetComputedStyle(elt)) as typeof window.getComputedStyle
