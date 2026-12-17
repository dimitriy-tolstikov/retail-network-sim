import { Button, Space, Upload, message } from 'antd'
import type { UploadProps } from 'antd'

export interface PersistControlsProps {
  onExport: () => string
  onImport: (json: string) => void
  onReset: () => void
}

export function PersistControls({ onExport, onImport, onReset }: PersistControlsProps) {
  function handleExport(): void {
    const json = onExport()
    const blob = new Blob([json], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `retail-network-sim-${new Date().toISOString().slice(0, 10)}.json`
    anchor.click()
    URL.revokeObjectURL(url)
  }

  function handleReset(): void {
    onReset()
    message.success('Состояние сброшено')
  }

  const uploadProps: UploadProps = {
    accept: 'application/json,.json',
    showUploadList: false,
    beforeUpload: (file) => {
      const reader = new FileReader()
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          onImport(reader.result)
        }
      }
      reader.readAsText(file)
      return false
    },
  }

  return (
    <Space wrap>
      <Button onClick={handleExport}>Экспорт JSON</Button>
      <Upload {...uploadProps}>
        <Button>Импорт JSON</Button>
      </Upload>
      <Button danger onClick={handleReset}>
        Сбросить состояние
      </Button>
    </Space>
  )
}
