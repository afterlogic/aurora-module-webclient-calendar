import { format } from 'date-fns'

import { CALENDAR_EDIT_RECURRENCE, type CalendarEventFormData } from '../types/calendarEnums'
import type { CalendarEventApiEntry, CalendarGridEvent, CalendarListItem } from '../types/calendar'
import { parseCalendarGridEvent } from './parseCalendar'
import { serializeCalendarRrule } from './calendarEventParams'
import { isRecurringCalendarEvent } from './calendarRrule'

export interface CreateEventResult {
  Events?: CalendarEventApiEntry[]
  SyncToken?: string
}

export type UpdateEventResult = CreateEventResult

function formatEventDateTime(date: Date): string {
  return format(date, 'yyyy-MM-dd HH:mm:ss')
}

export function cloneEventsMap(
  eventsByCalendarId: Record<string, CalendarGridEvent[]>,
): Record<string, CalendarGridEvent[]> {
  const next: Record<string, CalendarGridEvent[]> = {}

  for (const [calendarId, events] of Object.entries(eventsByCalendarId)) {
    next[calendarId] = [...events]
  }

  return next
}

export function buildOptimisticCalendarEventApiEntry(
  eventId: string,
  data: CalendarEventFormData,
): CalendarEventApiEntry {
  const calendarId = data.newCalendarId || data.calendarId
  const rrule = serializeCalendarRrule(data.rrule)

  return {
    id: eventId,
    calendarId,
    uid: data.uid ?? eventId,
    subject: data.subject,
    description: data.description,
    location: data.location,
    start: formatEventDateTime(data.start),
    end: formatEventDateTime(data.end),
    allDay: data.allDay,
    type: data.type,
    status: data.status,
    rrule: rrule ?? undefined,
    excluded: data.excluded,
    appointment: data.appointment || data.attendees.length > 0,
    attendees: data.attendees,
    alarms: [...data.alarms],
    organizer: data.organizer,
    isPrivate: data.isPrivate,
    owner: data.owner,
  }
}

export function buildOptimisticGridEvent(
  optimisticId: string,
  data: CalendarEventFormData,
  calendar: CalendarListItem,
  userPublicId: string,
): CalendarGridEvent {
  return parseCalendarGridEvent(
    buildOptimisticCalendarEventApiEntry(optimisticId, data),
    calendar,
    userPublicId,
  )
}

export function addEventToEventsMap(
  eventsByCalendarId: Record<string, CalendarGridEvent[]>,
  calendarId: string,
  event: CalendarGridEvent,
): Record<string, CalendarGridEvent[]> {
  return {
    ...eventsByCalendarId,
    [calendarId]: [...(eventsByCalendarId[calendarId] ?? []), event],
  }
}

export function removeEventFromEventsMap(
  eventsByCalendarId: Record<string, CalendarGridEvent[]>,
  calendarId: string,
  eventId: string,
): Record<string, CalendarGridEvent[]> {
  const existing = eventsByCalendarId[calendarId] ?? []

  return {
    ...eventsByCalendarId,
    [calendarId]: existing.filter((event) => event.id !== eventId),
  }
}

export function removeEventByUidFromEventsMap(
  eventsByCalendarId: Record<string, CalendarGridEvent[]>,
  calendarId: string,
  uid: string,
  skipExcluded = false,
): Record<string, CalendarGridEvent[]> {
  const existing = eventsByCalendarId[calendarId] ?? []

  return {
    ...eventsByCalendarId,
    [calendarId]: existing.filter((event) => {
      if (event.extendedProps.uid !== uid) {
        return true
      }

      if (skipExcluded && event.extendedProps.excluded === true) {
        return true
      }

      return false
    }),
  }
}

export function removeEventForUpdateFromEventsMap(
  eventsByCalendarId: Record<string, CalendarGridEvent[]>,
  data: CalendarEventFormData,
): Record<string, CalendarGridEvent[]> {
  const sourceCalendarId = data.calendarId
  const hasRecurrence = isRecurringCalendarEvent({
    rrule: data.rrule,
  })
  const updateAllEvents = data.allEvents === CALENDAR_EDIT_RECURRENCE.AllEvents

  if (hasRecurrence && updateAllEvents && data.uid) {
    return removeEventByUidFromEventsMap(eventsByCalendarId, sourceCalendarId, data.uid)
  }

  if (data.id) {
    return removeEventFromEventsMap(eventsByCalendarId, sourceCalendarId, data.id)
  }

  return eventsByCalendarId
}

export function applyServerEventsToEventsMap(
  eventsByCalendarId: Record<string, CalendarGridEvent[]>,
  calendarId: string,
  serverEvents: CalendarEventApiEntry[],
  calendar: CalendarListItem,
  userPublicId: string,
): Record<string, CalendarGridEvent[]> {
  const merged = [...(eventsByCalendarId[calendarId] ?? [])]

  for (const rawEvent of serverEvents) {
    const parsed = parseCalendarGridEvent(
      {
        ...rawEvent,
        calendarId: rawEvent.calendarId || calendarId,
      },
      calendar,
      userPublicId,
    )
    const existingIndex = merged.findIndex((event) => event.id === parsed.id)

    if (existingIndex >= 0) {
      merged[existingIndex] = parsed
    } else {
      merged.push(parsed)
    }
  }

  return {
    ...eventsByCalendarId,
    [calendarId]: merged,
  }
}

export function replaceOptimisticEventInEventsMap(
  eventsByCalendarId: Record<string, CalendarGridEvent[]>,
  calendarId: string,
  optimisticId: string,
  createdEvents: CalendarEventApiEntry[],
  calendar: CalendarListItem,
  userPublicId: string,
): Record<string, CalendarGridEvent[]> {
  const withoutOptimistic = removeEventFromEventsMap(
    eventsByCalendarId,
    calendarId,
    optimisticId,
  )

  return applyServerEventsToEventsMap(
    withoutOptimistic,
    calendarId,
    createdEvents,
    calendar,
    userPublicId,
  )
}
