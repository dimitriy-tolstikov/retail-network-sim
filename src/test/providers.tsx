import { ConfigProvider } from 'antd'
import ruRU from 'antd/locale/ru_RU'
import type { ReactNode } from 'react'

export function TestProviders({ children }: { children: ReactNode }) {
  return (
    <ConfigProvider
      locale={ruRU}
      // CSS variables are already the antd 6 default; disabling class hashing
      // keeps CSS-in-JS cheap in jsdom (no per-render hash work, one stable sheet).
      theme={{ hashed: false }}
    >
      {children}
    </ConfigProvider>
  )
}
