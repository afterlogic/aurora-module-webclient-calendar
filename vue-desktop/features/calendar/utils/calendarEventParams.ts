import { format } from 'date-fns'

import type { CalendarEventFormData, CalendarRrule } from '../types/calendarEnums'
import { getCalendarTimeZone, wallClockDateToUnixSeconds } from './calendarTimeZone'

export interface CalendarEventApiParams {
  id?: string | null
  uid?: string | null
  calendarId: string
  newCalendarId?: string
  subject: string
  allDay: number
  location: string
  description: string
  alarms: string
  attendees: string
  owner?: string
  recurrenceId?: string | null
  excluded?: boolean
  allEvents?: number
  modified?: number
  start: string
  end: string
  startTS: number
  endTS: number
  rrule: string | null
  type: string
  status?: boolean
  withDate?: boolean
  isPrivate?: boolean
  selectStart?: number
  selectEnd?: number
}

function formatEventDateTime(date: Date): string {
  return format(date, 'yyyy-MM-dd HH:mm:ss')
}

export function serializeCalendarRrule(rrule: CalendarRrule | null): string | null {
  if (!rrule) {
    return null
  }

  return JSON.stringify({
    byDays: rrule.byDays ?? [],
    count: rrule.count ?? null,
    end: rrule.end ?? 0,
    interval: rrule.interval ?? 1,
    period: rrule.period ?? 0,
    until: rrule.until ?? null,
    weekNum: rrule.weekNum ?? null,
  })
}

export function buildCalendarEventApiParams(
  event: CalendarEventFormData,
  options?: { selectStart?: number; selectEnd?: number },
): CalendarEventApiParams {
  const start = new Date(event.start)
  const end = new Date(event.end)
  const timeZone = getCalendarTimeZone()

  return {
    id: event.id,
    uid: event.uid,
    calendarId: event.calendarId,
    newCalendarId: event.newCalendarId || event.calendarId,
    subject: event.subject,
    allDay: event.allDay ? 1 : 0,
    location: event.location,
    description: event.description,
    alarms: JSON.stringify(event.alarms),
    attendees: JSON.stringify(event.attendees),
    owner: event.owner,
    recurrenceId: event.recurrenceId,
    excluded: event.excluded,
    allEvents: event.allEvents,
    modified: event.modified ? 1 : 0,
    start: formatEventDateTime(start),
    end: formatEventDateTime(end),
    startTS: wallClockDateToUnixSeconds(start, timeZone),
    endTS: wallClockDateToUnixSeconds(end, timeZone),
    rrule: serializeCalendarRrule(event.rrule),
    type: event.type,
    status: event.status,
    withDate: event.withDate,
    isPrivate: event.isPrivate,
    selectStart: options?.selectStart,
    selectEnd: options?.selectEnd,
  }
}
