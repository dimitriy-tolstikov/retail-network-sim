import { screen } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'

/** Sets Ant Design InputNumber value reliably in jsdom. */
export async function setQuantity(user: UserEvent, value: number): Promise<void> {
  const input = screen.getByLabelText('Количество')
  await user.click(input)
  await user.keyboard('{Control>}a{/Control}{Backspace}')
  await user.type(input, String(value))
}
