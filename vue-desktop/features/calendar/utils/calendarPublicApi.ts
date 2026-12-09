import { getWeekStartsOn as getWeekStartsOnFromSettings } from '@/commons/utils/weekStartsOn'

import {
  getCalendarEditEventAdditionalButtons,
  registerCalendarEditEventAdditionalButton,
  type CalendarEditEventAdditionalButton,
} from './calendarEditEventPlugins'

export type { CalendarEditEventAdditionalButton }
export { registerCalendarEditEventAdditionalButton, getCalendarEditEventAdditionalButtons }

export interface CalendarWebclientApi {
  getWeekStartsOn: () => string
}

declare global {
  interface Window {
    CalendarWebclientApi?: CalendarWebclientApi
  }
}

export function getWeekStartsOn(): string {
  return String(getWeekStartsOnFromSettings())
}

export function registerCalendarWebclientApi(): void {
  window.CalendarWebclientApi = {
    getWeekStartsOn,
  }
}
