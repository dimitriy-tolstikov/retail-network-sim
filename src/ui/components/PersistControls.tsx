import { Button, Popconfirm, Space, Upload, message } from 'antd'
import type { UploadProps } from 'antd'
import type { ImportJsonResult } from '@/app/useSimulationState'

export interface PersistControlsProps {
  onExport: () => string
  onImport: (json: string) => ImportJsonResult
  onReset: () => void
}

/**
 * Saves JSON as a file download. The anchor has to be in the DOM for the click
 * to count as a user download, and the object URL must stay alive until the
 * browser has started reading it, otherwise some browsers cancel the download.
 */
function downloadJsonFile(filename: string, json: string): void {
  const blob = new Blob([json], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  setTimeout(() => URL.revokeObjectURL(url), 0)
}

export function PersistControls({ onExport, onImport, onReset }: PersistControlsProps) {
  function handleExport(): void {
    downloadJsonFile(`retail-network-sim-${new Date().toISOString().slice(0, 10)}.json`, onExport())
  }

  function handleReset(): void {
    onReset()
    message.success('Состояние сброшено')
  }

  function handleImportedJson(json: string): void {
    const result = onImport(json)
    if (result.ok) {
      message.success('Состояние импортировано')
    } else {
      message.error(result.message)
    }
  }

  const uploadProps: UploadProps = {
    accept: 'application/json,.json',
    showUploadList: false,
    beforeUpload: (file) => {
      const reader = new FileReader()
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          handleImportedJson(reader.result)
        }
      }
      reader.onerror = () => {
        message.error('Не удалось прочитать файл')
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
      <Popconfirm
        title="Сбросить состояние?"
        description="Текущая симуляция будет удалена из localStorage. Сначала экспортируйте JSON, если нужен бэкап."
        okText="Сбросить"
        cancelText="Отмена"
        okButtonProps={{ danger: true }}
        onConfirm={handleReset}
      >
        <Button danger>Сбросить состояние</Button>
      </Popconfirm>
    </Space>
  )
}
