import { localStorage } from '@/commons/utils/storages/storages'

const ACTIVE_PREFIX = 'aurora_calendar_'
const ACTIVE_SUFFIX = '_is-active'

export function getCalendarActiveFromStorage(calendarId: string): boolean {
  const legacyValue = localStorage.getItem(calendarId)

  if (legacyValue != null) {
    localStorage.removeItem(calendarId)
    localStorage.setItem(`${ACTIVE_PREFIX}${calendarId}${ACTIVE_SUFFIX}`, legacyValue)
    return legacyValue === 'true'
  }

  const value = localStorage.getItem(`${ACTIVE_PREFIX}${calendarId}${ACTIVE_SUFFIX}`)

  if (value == null) {
    return true
  }

  return value === 'true'
}

export function setCalendarActiveInStorage(calendarId: string, active: boolean): void {
  localStorage.setItem(`${ACTIVE_PREFIX}${calendarId}${ACTIVE_SUFFIX}`, String(active))
}
