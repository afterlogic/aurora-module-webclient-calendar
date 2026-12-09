import type { QueryClient } from '@tanstack/vue-query'

import type { CalendarApiEntry } from '../types/calendar'
import { CALENDARS_QUERY_KEY } from '../queries/getCalendars.query'

type CalendarsApiResult = Record<string, unknown>

function readString(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

function cloneCalendarsResult(data: unknown): CalendarsApiResult | null {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return null
  }

  return { ...(data as CalendarsApiResult) }
}

function getCalendarsArray(section: CalendarsApiResult): CalendarApiEntry[] {
  const calendarsRaw = section.Calendars

  if (Array.isArray(calendarsRaw)) {
    return calendarsRaw.filter((entry): entry is CalendarApiEntry => entry != null && typeof entry === 'object')
  }

  if (calendarsRaw && typeof calendarsRaw === 'object') {
    return Object.values(calendarsRaw as Record<string, unknown>).filter(
      (entry): entry is CalendarApiEntry => entry != null && typeof entry === 'object',
    )
  }

  return []
}

function setCalendarsArray(section: CalendarsApiResult, entries: CalendarApiEntry[]): void {
  section.Calendars = entries
}

export function buildOptimisticCalendarApiEntry(
  optimisticId: string,
  params: {
    Name: string
    Description: string
    Color: string
    Source?: string
    Subscribed?: boolean
  },
): CalendarApiEntry {
  return {
    Id: optimisticId,
    Name: params.Name,
    Description: params.Description,
    Color: params.Color,
    SyncToken: '',
    Source: params.Source ?? '',
    Subscribed: params.Subscribed ?? false,
    Access: 1,
  }
}

export function snapshotCalendarsQuery(queryClient: QueryClient): unknown {
  return queryClient.getQueryData(CALENDARS_QUERY_KEY)
}

export function restoreCalendarsQuery(queryClient: QueryClient, snapshot: unknown): void {
  queryClient.setQueryData(CALENDARS_QUERY_KEY, snapshot)
}

export function addCalendarToCalendarsQuery(
  queryClient: QueryClient,
  entry: CalendarApiEntry,
): void {
  queryClient.setQueryData(CALENDARS_QUERY_KEY, (current) => {
    const section = cloneCalendarsResult(current)

    if (!section) {
      return current
    }

    setCalendarsArray(section, [...getCalendarsArray(section), entry])
    return section
  })
}

export function replaceCalendarInCalendarsQuery(
  queryClient: QueryClient,
  calendarId: string,
  entry: CalendarApiEntry,
): void {
  queryClient.setQueryData(CALENDARS_QUERY_KEY, (current) => {
    const section = cloneCalendarsResult(current)

    if (!section) {
      return current
    }

    const calendars = getCalendarsArray(section).map((item) =>
      readString(item.Id) === calendarId ? entry : item,
    )
    setCalendarsArray(section, calendars)
    return section
  })
}

export function removeCalendarFromCalendarsQuery(
  queryClient: QueryClient,
  calendarId: string,
): void {
  queryClient.setQueryData(CALENDARS_QUERY_KEY, (current) => {
    const section = cloneCalendarsResult(current)

    if (!section) {
      return current
    }

    const calendars = getCalendarsArray(section).filter(
      (item) => readString(item.Id) !== calendarId,
    )
    setCalendarsArray(section, calendars)
    return section
  })
}

export function getServerUrlFromCalendarsQuery(queryClient: QueryClient): string {
  const data = queryClient.getQueryData(CALENDARS_QUERY_KEY)

  if (!data || typeof data !== 'object') {
    return ''
  }

  return readString((data as CalendarsApiResult).ServerUrl)
}

export function updateCalendarSyncTokenInCalendarsQuery(
  queryClient: QueryClient,
  calendarId: string,
  syncToken: string,
): void {
  queryClient.setQueryData(CALENDARS_QUERY_KEY, (current) => {
    const section = cloneCalendarsResult(current)

    if (!section) {
      return current
    }

    const calendars = getCalendarsArray(section).map((item) =>
      readString(item.Id) === calendarId ? { ...item, SyncToken: syncToken } : item,
    )
    setCalendarsArray(section, calendars)
    return section
  })
}
