const WEEKDAYS = [
  'понедельник',
  'вторник',
  'среда',
  'четверг',
  'пятница',
  'суббота',
  'воскресенье',
] as const

/** Day 1 of the simulation is Monday; then cycles every 7 days. */
export function getWeekdayLabel(day: number): string {
  const index = (((Math.max(1, Math.floor(day)) - 1) % 7) + 7) % 7
  return WEEKDAYS[index]
}
