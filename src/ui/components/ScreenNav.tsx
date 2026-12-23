import { Button } from 'antd'
import { useRef, type KeyboardEvent } from 'react'
import { SCREEN_OPTIONS, type ScreenKey } from '@/ui/constants'

export interface ScreenNavProps {
  active: ScreenKey
  onChange: (screen: ScreenKey) => void
}

type TabElement = HTMLAnchorElement | HTMLButtonElement

export function ScreenNav({ active, onChange }: ScreenNavProps) {
  const tabRefs = useRef(new Map<ScreenKey, TabElement>())

  function selectAndFocus(screen: ScreenKey): void {
    onChange(screen)
    tabRefs.current.get(screen)?.focus()
  }

  function handleKeyDown(event: KeyboardEvent<HTMLElement>, index: number): void {
    const lastIndex = SCREEN_OPTIONS.length - 1
    let nextIndex: number
    switch (event.key) {
      case 'ArrowLeft':
        nextIndex = index === 0 ? lastIndex : index - 1
        break
      case 'ArrowRight':
        nextIndex = index === lastIndex ? 0 : index + 1
        break
      case 'Home':
        nextIndex = 0
        break
      case 'End':
        nextIndex = lastIndex
        break
      default:
        return
    }
    event.preventDefault()
    const next = SCREEN_OPTIONS[nextIndex]
    if (next) {
      selectAndFocus(next.value)
    }
  }

  return (
    <div
      role="tablist"
      aria-label="Навигация по экранам"
      aria-orientation="horizontal"
      className="screen-nav"
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: 6,
        minWidth: 0,
      }}
    >
      {SCREEN_OPTIONS.map((option, index) => {
        const isActive = active === option.value
        return (
          <Button
            key={option.value}
            ref={(element) => {
              if (element) {
                tabRefs.current.set(option.value, element)
              } else {
                tabRefs.current.delete(option.value)
              }
            }}
            id={`screen-tab-${option.value}`}
            type={isActive ? 'primary' : 'default'}
            size="small"
            className={isActive ? 'screen-nav-tab screen-nav-tab--active' : 'screen-nav-tab'}
            role="tab"
            aria-selected={isActive}
            tabIndex={isActive ? 0 : -1}
            onClick={() => onChange(option.value)}
            onKeyDown={(event) => handleKeyDown(event, index)}
          >
            {option.label}
          </Button>
        )
      })}
    </div>
  )
}
