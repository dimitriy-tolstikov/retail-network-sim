import { useEffect, useState, type RefObject } from 'react'

export interface HostSize {
  hostWidth: number
  hostHeight: number
}

/** Keeps the rendered host size in state for clamping the hover card. */
export function useHostSize(hostRef: RefObject<HTMLDivElement | null>): HostSize {
  const [hostWidth, setHostWidth] = useState(320)
  const [hostHeight, setHostHeight] = useState(240)

  useEffect(() => {
    const host = hostRef.current
    if (!host) return
    const syncHostSize = (): void => {
      const rect = host.getBoundingClientRect()
      setHostWidth(rect.width)
      setHostHeight(rect.height)
    }
    const ro = new ResizeObserver(syncHostSize)
    ro.observe(host)
    syncHostSize()
    return () => ro.disconnect()
  }, [hostRef])

  return { hostWidth, hostHeight }
}
