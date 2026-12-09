export interface CalendarIcalOrganizer {
  email: string
  displayName: string
}

export interface CalendarIcalAttendeeEntry {
  email: string
  displayName: string
}

export interface CalendarIcalRaw {
  file: string
  uid: string
  sequence: number
  attendee: string
  organizer: CalendarIcalOrganizer
  attendeeList: CalendarIcalAttendeeEntry[]
  summary: string
  type: string
  location: string
  description: string
  start: string
  end: string
  when: string
  calendarId: string
  delivered: boolean
}

const ICS_OBJECT_TYPE = 'Object/Aurora\\Modules\\Calendar\\Classes\\Ics'

function readString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback
}

function readBool(value: unknown): boolean {
  return value === true
}

function readNumber(value: unknown, fallback = 0): number {
  const parsed = typeof value === 'number' ? value : Number(value)

  return Number.isNaN(parsed) ? fallback : parsed
}

function parseOrganizer(raw: unknown): CalendarIcalOrganizer {
  if (!raw || typeof raw !== 'object') {
    return { email: '', displayName: '' }
  }

  const data = raw as Record<string, unknown>

  return {
    email: readString(data.Email),
    displayName: readString(data.DisplayName),
  }
}

function parseAttendeeList(raw: unknown): CalendarIcalAttendeeEntry[] {
  if (!Array.isArray(raw)) {
    return []
  }

  return raw
    .map((entry) => {
      if (!entry || typeof entry !== 'object') {
        return null
      }

      const data = entry as Record<string, unknown>

      return {
        email: readString(data.Email),
        displayName: readString(data.DisplayName),
      }
    })
    .filter((entry): entry is CalendarIcalAttendeeEntry => entry != null)
}

export function parseCalendarIcalRaw(raw: unknown): CalendarIcalRaw | null {
  if (!raw || typeof raw !== 'object') {
    return null
  }

  const data = raw as Record<string, unknown>

  if (data['@Object'] !== ICS_OBJECT_TYPE) {
    return null
  }

  return {
    file: readString(data.File),
    uid: readString(data.Uid),
    sequence: readNumber(data.Sequence),
    attendee: readString(data.Attendee),
    organizer: parseOrganizer(data.Organizer),
    attendeeList: parseAttendeeList(data.AttendeeList),
    summary: readString(data.Summary),
    type: readString(data.Type),
    location: readString(data.Location),
    description: readString(data.Description),
    start: readString(data.Start),
    end: readString(data.End),
    when: readString(data.When),
    calendarId: readString(data.CalendarId),
    delivered: readBool(data.Delivered),
  }
}

export function findCalendarIcalInExtend(extend: unknown[]): CalendarIcalRaw | null {
  for (const entry of extend) {
    const parsed = parseCalendarIcalRaw(entry)

    if (parsed) {
      return parsed
    }
  }

  return null
}
