import { useSettingsStore } from '@/commons/store'
import { getStringSetting } from '@/commons/utils/settings'
import * as publicAppUrl from '@/commons/utils/resolvePublicAppUrl'
import { resolveWebclientActionUrl } from '@/commons/utils/resolveWebclientActionUrl'

import type { CalendarAttendee } from '../types/calendarEnums'
import {
  CALENDAR_ACCESS,
  type CalendarApiEntry,
  type CalendarEventApiEntry,
  type CalendarGridEvent,
  type CalendarListItem,
  type GetCalendarsResult,
} from '../types/calendar'
import { parseCalendarModuleConfig } from '../types/calendarModuleConfig'
import { isRecurringCalendarEvent } from './calendarRrule'
import { getCalendarEventTitle } from './calendarEventTitle'
import { getCalendarActiveFromStorage } from './calendarStorage'
import { parseCssColor, parseDescriptionLocation } from './calendarText'

function readString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback
}

export function parseCalendarAttendees(raw: unknown): CalendarAttendee[] {
  if (!Array.isArray(raw)) {
    return []
  }

  return raw
    .map((entry) => {
      if (!entry || typeof entry !== 'object') {
        return null
      }

      const data = entry as Record<string, unknown>
      const email = readString(data.email)

      if (email === '') {
        return null
      }

      const statusValue = typeof data.status === 'number' ? data.status : Number(data.status ?? 0)

      return {
        email,
        name: readString(data.name),
        status: Number.isNaN(statusValue) ? 0 : statusValue,
      }
    })
    .filter((entry): entry is CalendarAttendee => entry != null)
}

function readBool(value: unknown): boolean {
  return value === true || value === 'true' || value === 'True'
}

function readAccess(value: unknown): (typeof CALENDAR_ACCESS)[keyof typeof CALENDAR_ACCESS] {
  const parsed = typeof value === 'number' ? value : Number(value)

  if (
    parsed === CALENDAR_ACCESS.Full ||
    parsed === CALENDAR_ACCESS.Write ||
    parsed === CALENDAR_ACCESS.Read
  ) {
    return parsed
  }

  return CALENDAR_ACCESS.Write
}

export function parseCalendarEntry(
  entry: CalendarApiEntry,
  serverUrl = '',
): CalendarListItem {
  const id = readString(entry.Id)
  const exportHash = readString(entry.ExportHash)
  const pubHash = readString(entry.PubHash)

  return {
    id,
    syncToken: readString(entry.SyncToken),
    name: readString(entry.Name),
    description: readString(entry.Description),
    owner: readString(entry.Owner),
    isDefault: readBool(entry.IsDefault),
    isShared: readBool(entry.Shared),
    isSharedToAll: readBool(entry.SharedToAll),
    sharedToAllAccess: readAccess(entry.SharedToAllAccess),
    isPublic: readBool(entry.IsPublic),
    access: readAccess(entry.Access),
    color: parseCssColor(readString(entry.Color, '#f09650')),
    url: readString(entry.Url),
    exportUrl: exportHash !== '' ? resolveWebclientActionUrl(`?calendar-download/${exportHash}`) : '',
    pubHash,
    pubUrl: pubHash !== '' ? publicAppUrl.resolvePublicAppUrl(`?calendar-pub=${pubHash}`) : '',
    shares: Array.isArray(entry.Shares) ? entry.Shares : [],
    subscribed: readBool(entry.Subscribed),
    source: readString(entry.Source),
    active: getCalendarActiveFromStorage(id),
    davUrl: serverUrl,
  }
}

export function parseGetCalendarsResponse(raw: unknown): GetCalendarsResult {
  const section =
    raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {}

  const serverUrl = readString(section.ServerUrl)
  const calendarsRaw = section.Calendars

  const calendarEntries: CalendarApiEntry[] = []

  if (Array.isArray(calendarsRaw)) {
    for (const entry of calendarsRaw) {
      if (entry != null && typeof entry === 'object') {
        calendarEntries.push(entry as CalendarApiEntry)
      }
    }
  } else if (calendarsRaw && typeof calendarsRaw === 'object') {
    for (const entry of Object.values(calendarsRaw as Record<string, unknown>)) {
      if (entry != null && typeof entry === 'object') {
        calendarEntries.push(entry as CalendarApiEntry)
      }
    }
  }

  return {
    serverUrl,
    calendars: calendarEntries.map((entry) => parseCalendarEntry(entry, serverUrl)),
  }
}

function normalizeClassNames(className: string | string[] | undefined): string[] {
  if (Array.isArray(className)) {
    return [...className]
  }

  if (typeof className === 'string' && className !== '') {
    return [className]
  }

  return []
}

export function parseCalendarGridEvent(
  event: CalendarEventApiEntry,
  calendar: CalendarListItem,
  userPublicId: string,
): CalendarGridEvent {
  const { allowAppointments } = parseCalendarModuleConfig()

  const description = parseDescriptionLocation(event.description ?? '')
  const location = parseDescriptionLocation(event.location ?? '')
  const classNames = normalizeClassNames(event.className)

  const parsedEvent: CalendarEventApiEntry = {
    ...event,
    description,
    location,
    isCalendarShared: calendar.isShared,
  }

  let editable = !event.appointment

  if (calendar.access === CALENDAR_ACCESS.Read) {
    if (!classNames.includes('fc-event-readonly')) {
      classNames.push('fc-event-readonly')
    }
    editable = false
  } else {
    const readonlyIndex = classNames.indexOf('fc-event-readonly')
    if (readonlyIndex >= 0) {
      classNames.splice(readonlyIndex, 1)
    }

    if (calendar.subscribed) {
      editable = false
    }
  }

  if (isRecurringCalendarEvent(event) && !event.excluded) {
    if (!classNames.includes('fc-event-repeat')) {
      classNames.push('fc-event-repeat')
    }
  } else {
    const repeatIndex = classNames.indexOf('fc-event-repeat')
    if (repeatIndex >= 0) {
      classNames.splice(repeatIndex, 1)
    }
  }

  if (Array.isArray(event.attendees) && event.attendees.length > 0 && allowAppointments) {
    if (!classNames.includes('fc-event-appointment')) {
      classNames.push('fc-event-appointment')
    }
  } else {
    const appointmentIndex = classNames.indexOf('fc-event-appointment')
    if (appointmentIndex >= 0) {
      classNames.splice(appointmentIndex, 1)
    }
  }

  if (event.isPrivate && userPublicId !== event.owner) {
    editable = false
  }

  if (event.isPrivate) {
    if (!classNames.includes('fc-event-private')) {
      classNames.push('fc-event-private')
    }
  } else {
    const privateIndex = classNames.indexOf('fc-event-private')
    if (privateIndex >= 0) {
      classNames.splice(privateIndex, 1)
    }
  }

  if (event.type === 'VTODO') {
    classNames.push('fc-custom-task')
  }

  return {
    id: event.id,
    title: getCalendarEventTitle(event.subject ?? '', description),
    start: event.start,
    end: event.end,
    allDay: event.allDay === true,
    backgroundColor: calendar.color,
    borderColor: calendar.color,
    textColor: '#ffffff',
    classNames,
    editable,
    extendedProps: parsedEvent,
  }
}

export function getUserPublicId(): string {
  const settingsStore = useSettingsStore()
  const corePublicId = settingsStore.get('Core.UserPublicId')

  if (typeof corePublicId === 'string' && corePublicId !== '') {
    return corePublicId
  }

  return getStringSetting('User.PublicId', '')
}

export function eventOverlapsRange(
  event: CalendarGridEvent,
  rangeStartUnix: number,
  rangeEndUnix: number,
): boolean {
  const eventStart = Math.floor(new Date(event.start).getTime() / 1000)
  const eventEnd = Math.floor(new Date(event.end).getTime() / 1000)

  return (
    (eventStart >= rangeStartUnix && eventEnd <= rangeEndUnix) ||
    (eventStart <= rangeStartUnix && eventEnd >= rangeEndUnix) ||
    (eventStart >= rangeStartUnix && eventStart <= rangeEndUnix) ||
    (eventEnd <= rangeEndUnix && eventEnd >= rangeStartUnix)
  )
}

export function collectBusyDates(events: CalendarGridEvent[]): Date[] {
  const busyDates: Date[] = []

  for (const event of events) {
    const start = new Date(event.start)
    let end = event.end ? new Date(event.end) : null

    if (event.allDay && end) {
      end = new Date(end)
      end.setDate(end.getDate() - 1)
    }

    const endDate = end ?? start
    const cursor = new Date(start)
    cursor.setHours(0, 0, 0, 0)

    while (cursor <= endDate) {
      busyDates.push(new Date(cursor))
      cursor.setDate(cursor.getDate() + 1)
    }
  }

  return busyDates
}
