import { render, type RenderOptions, type RenderResult } from '@testing-library/react'
import userEvent, { PointerEventsCheckLevel, type UserEvent } from '@testing-library/user-event'
import type { ReactElement } from 'react'
import { TestProviders } from './providers'

export interface RenderUiResult extends RenderResult {
  user: UserEvent
}

export function renderUi(
  ui: ReactElement,
  options?: Omit<RenderOptions, 'wrapper'>,
): RenderUiResult {
  // Ant Design overlays (Select/Dropdown via rc-trigger) keep pointer-events:none
  // until CSS transitions finish; jsdom never completes those animations, so the
  // default userEvent pointer-events check can hang. See ant-design#31105.
  const user = userEvent.setup({
    pointerEventsCheck: PointerEventsCheckLevel.Never,
    // No artificial tick between events: tests are already CPU-bound in jsdom.
    delay: null,
  })
  const result = render(ui, {
    wrapper: TestProviders,
    ...options,
  })

  return {
    user,
    ...result,
  }
}
