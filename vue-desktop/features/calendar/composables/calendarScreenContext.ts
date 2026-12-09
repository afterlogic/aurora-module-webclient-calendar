import { inject, type InjectionKey } from 'vue'

import type { CalendarScreenContext } from './useCalendarScreen'

export const calendarScreenKey: InjectionKey<CalendarScreenContext> = Symbol('calendarScreen')

export function injectCalendarScreen(): CalendarScreenContext {
  const context = injectCalendarScreenOptional()

  if (!context) {
    throw new Error('injectCalendarScreen must be used within CalendarView')
  }

  return context
}

export function injectCalendarScreenOptional(): CalendarScreenContext | null {
  return inject(calendarScreenKey) ?? null
}
