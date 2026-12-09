export interface CalendarRouteState {
  calendarId: string
  eventId: string
  start: string
  action: string
}

const ROUTE_ACTIONS = new Set(['create-event'])

export function parseCalendarRouteSegments(segments: string[]): CalendarRouteState {
  if (segments.length === 1 && ROUTE_ACTIONS.has(segments[0] ?? '')) {
    return {
      calendarId: '',
      eventId: '',
      start: '',
      action: segments[0] ?? '',
    }
  }

  if (segments.length >= 3) {
    return {
      calendarId: segments[0] ?? '',
      eventId: segments[1] ?? '',
      start: segments[2] ?? '',
      action: '',
    }
  }

  return {
    calendarId: '',
    eventId: '',
    start: '',
    action: '',
  }
}

export function parseCalendarRouteStart(value: string): Date | null {
  if (value === '') {
    return null
  }

  const asNumber = Number(value)

  if (!Number.isNaN(asNumber) && asNumber > 0) {
    const millis = asNumber > 1_000_000_000_000 ? asNumber : asNumber * 1000
    const date = new Date(millis)

    return Number.isNaN(date.getTime()) ? null : date
  }

  const parsed = Date.parse(value)

  if (Number.isNaN(parsed)) {
    return null
  }

  return new Date(parsed)
}
