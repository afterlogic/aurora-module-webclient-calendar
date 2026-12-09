import type { CalendarApi } from '@fullcalendar/core'

/**
 * Legacy parity: modules/CalendarWebclient/js/utils/FullCalendar.js
 * Module-level `currentDate` + `recreateIfDateChanged`.
 */

let currentDate = new Date()

export function isComputerCalendarDayChanged(previous: Date, now: Date = new Date()): boolean {
  return (
    previous.getFullYear() !== now.getFullYear() ||
    previous.getMonth() !== now.getMonth() ||
    previous.getDate() !== now.getDate()
  )
}

/**
 * If the computer calendar day changed since last check, recreate FullCalendar
 * for the current view and restore the calendar cursor date (legacy `todayDate`
 * from `getDate()`, then `gotoDate`).
 *
 * Unlike jQuery FullCalendar (same element after destroy/create), Vue remount
 * invalidates the old API — callers must apply `gotoDate` inside
 * `recreateFullCalendar` using the new instance.
 */
export function recreateIfDateChanged(
  getCalendarApi: () => CalendarApi | null,
  recreateFullCalendar: (viewName: string, gotoDate: Date) => void,
): void {
  const nowDate = new Date()

  if (!isComputerCalendarDayChanged(currentDate, nowDate)) {
    return
  }

  const api = getCalendarApi()

  if (!api) {
    return
  }

  currentDate = nowDate
  const todayDate = api.getDate()
  const viewName = api.view.type
  recreateFullCalendar(viewName, todayDate)
}
