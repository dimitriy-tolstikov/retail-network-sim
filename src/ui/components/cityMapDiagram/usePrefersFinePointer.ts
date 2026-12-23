import { useEffect, useState } from 'react'

/** Tracks `(pointer: fine)` so hover hints only show where a cursor exists. */
export function usePrefersFinePointer(): boolean {
  const [fine, setFine] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(pointer: fine)').matches : true,
  )
  useEffect(() => {
    const mq = window.matchMedia('(pointer: fine)')
    const handler = (): void => setFine(mq.matches)
    mq.addEventListener('change', handler)
    return () => mq.removeEventListener('change', handler)
  }, [])
  return fine
}
