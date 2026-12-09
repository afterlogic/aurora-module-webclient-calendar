import { isLoggedIn } from '@/commons/utils/auth'
import { isPublicCalendarMode } from '@/commons/utils/publicMode'

/**
 * Legacy CalendarView.applyFirstDay skips firstDay for Anonymous users on the grid
 * (FullCalendar defaults to Sunday). Logged-in viewers use their bootstrap settings.
 */
export function resolveCalendarGridFirstDay(weekStartsOn: number): number {
  if (isPublicCalendarMode() && !isLoggedIn()) {
    return 0
  }

  return weekStartsOn
}

export function getWeekBounds(
  anchorDate: Date,
  weekStartsOn: number,
): { start: Date; end: Date } {
  const day = anchorDate.getDay()
  const diff = (day - weekStartsOn + 7) % 7
  const start = new Date(anchorDate)
  start.setDate(anchorDate.getDate() - diff)
  start.setHours(0, 0, 0, 0)

  const end = new Date(start)
  end.setDate(start.getDate() + 6)
  end.setHours(23, 59, 59, 999)

  return { start, end }
}

export function isDateInWeek(date: Date, anchorDate: Date, weekStartsOn: number): boolean {
  const { start, end } = getWeekBounds(anchorDate, weekStartsOn)

  return date >= start && date <= end
}
