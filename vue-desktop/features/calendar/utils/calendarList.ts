import { CALENDAR_ACCESS, type CalendarListItem } from '../types/calendar'

export function isCalendarEditable(calendar: CalendarListItem): boolean {
  if (calendar.access === CALENDAR_ACCESS.Read) {
    return false
  }

  if (calendar.subscribed) {
    return false
  }

  return true
}

export function isCalendarEditableAndActive(calendar: CalendarListItem): boolean {
  return calendar.active && isCalendarEditable(calendar)
}

export function isCalendarOwner(calendar: CalendarListItem, userPublicId: string): boolean {
  return calendar.owner === userPublicId || (!calendar.isShared && !calendar.isSharedToAll)
}

export function canShareCalendar(calendar: CalendarListItem, userPublicId: string): boolean {
  if (!calendar.isShared) {
    return true
  }

  if (calendar.owner === userPublicId) {
    return true
  }

  return calendar.access === CALENDAR_ACCESS.Write && calendar.shares.length > 0
}

export function pickDefaultCalendar(calendars: CalendarListItem[]): CalendarListItem | null {
  const editable = calendars.filter(isCalendarEditable)

  if (editable.length === 0) {
    return calendars[0] ?? null
  }

  return editable.find((calendar) => calendar.isDefault) ?? editable[0] ?? null
}

/**
 * Mirrors legacy CCalendarListModel.pickCurrentCalendar:
 * keep current if still editable+active, otherwise prefer picked → default → first editable+active.
 */
export function pickCurrentCalendar(
  calendars: CalendarListItem[],
  currentCalendarId: string | null,
  pickedCalendarId: string | null = null,
): CalendarListItem | null {
  const current = currentCalendarId
    ? (calendars.find((calendar) => calendar.id === currentCalendarId) ?? null)
    : null

  if (current && isCalendarEditableAndActive(current)) {
    return current
  }

  const picked = pickedCalendarId
    ? (calendars.find((calendar) => calendar.id === pickedCalendarId) ?? null)
    : null

  if (picked && isCalendarEditableAndActive(picked)) {
    return picked
  }

  const defaultCalendar = calendars.find((calendar) => calendar.isDefault) ?? null

  if (defaultCalendar && isCalendarEditableAndActive(defaultCalendar)) {
    return defaultCalendar
  }

  const firstActiveEditable = calendars.find(isCalendarEditableAndActive)

  if (firstActiveEditable) {
    return firstActiveEditable
  }

  return calendars.find(isCalendarEditable) ?? calendars[0] ?? null
}

export function getUnusedCalendarColor(
  calendars: CalendarListItem[],
  palette: string[],
): string {
  const used = new Set(calendars.map((calendar) => calendar.color))
  const unused = palette.find((color) => !used.has(color))

  return unused ?? palette[0] ?? '#f09650'
}
