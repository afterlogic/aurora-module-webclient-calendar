import type { CalendarApi } from '@fullcalendar/core'
import { onMounted, onUnmounted } from 'vue'

import { recreateIfDateChanged } from '../utils/recreateCalendarIfDateChanged'

const EVERY_MINUTE_MS = 60_000

/**
 * Legacy parity: Pulse.registerEveryMinuteFunction → CalendarView.applyDateTime
 * → FullCalendarUtils.recreateIfDateChanged.
 */
export function useCalendarDayChangeRebuild(options: {
  getCalendarApi: () => CalendarApi | null
  recreateFullCalendar: (viewName: string, gotoDate: Date) => void
}): void {
  function applyDateTime(): void {
    recreateIfDateChanged(options.getCalendarApi, options.recreateFullCalendar)
  }

  let intervalId: ReturnType<typeof setInterval> | null = null

  onMounted(() => {
    intervalId = setInterval(applyDateTime, EVERY_MINUTE_MS)
  })

  onUnmounted(() => {
    if (intervalId != null) {
      clearInterval(intervalId)
      intervalId = null
    }
  })
}
