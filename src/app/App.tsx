import { ConfigProvider, Layout, theme } from 'antd'
import ruRU from 'antd/locale/ru_RU'
import { SimulatorShell } from '@/ui/SimulatorShell'

const { Content } = Layout

export function App() {
  return (
    <ConfigProvider
      locale={ruRU}
      theme={{
        algorithm: theme.defaultAlgorithm,
        token: {
          colorPrimary: '#0f766e',
          borderRadius: 8,
          fontFamily: '"IBM Plex Sans", "Segoe UI", system-ui, -apple-system, sans-serif',
        },
      }}
    >
      <Layout style={{ minHeight: '100vh' }}>
        <Content
          style={{ padding: '12px 20px 24px', maxWidth: 1120, width: '100%', margin: '0 auto' }}
        >
          <SimulatorShell />
        </Content>
      </Layout>
    </ConfigProvider>
  )
}

export default App
