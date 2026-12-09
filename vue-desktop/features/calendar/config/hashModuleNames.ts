export const CALENDAR_ROUTE_NAME = 'calendar'

const DEFAULT_CALENDAR_HASH_MODULE_NAME = 'calendar'

/** Vue Router path (leading slash, no hash). */
export function getCalendarPath(): string {
  return `/${DEFAULT_CALENDAR_HASH_MODULE_NAME}`
}

/** Legacy hash href (no slash after `#`). */
export function getCalendarHash(): string {
  return `#${DEFAULT_CALENDAR_HASH_MODULE_NAME}`
}
