export const CALENDAR_ACCESS = {
  Full: 0,
  Write: 1,
  Read: 2,
} as const

export type CalendarAccessValue = (typeof CALENDAR_ACCESS)[keyof typeof CALENDAR_ACCESS]

export const CALENDAR_VIEW = {
  Day: 'timeGridDay',
  Week: 'timeGridWeek',
  Month: 'dayGridMonth',
  List: 'listMonth',
} as const

export type CalendarViewType = (typeof CALENDAR_VIEW)[keyof typeof CALENDAR_VIEW]

/** Legacy toolbar / CSS view ids used for class bindings. */
export const CALENDAR_LEGACY_VIEW = {
  timeGridDay: 'agendaDay',
  timeGridWeek: 'agendaWeek',
  dayGridMonth: 'month',
  listMonth: 'listMonth',
} as const

export type CalendarLegacyViewType =
  (typeof CALENDAR_LEGACY_VIEW)[keyof typeof CALENDAR_LEGACY_VIEW]

export interface CalendarShareEntry {
  id: string
  name: string
  email: string
  access: CalendarAccessValue
}

export interface CalendarEventApiEntry {
  id: string
  calendarId: string
  uid: string
  subject: string
  description: string
  location: string
  start: string
  end: string
  allDay: boolean
  type: string
  status?: boolean
  rrule?: unknown
  recurrenceId?: string | number | null
  excluded?: boolean
  appointment?: boolean
  attendees?: unknown[]
  alarms?: number[]
  organizer?: string
  isPrivate?: boolean
  owner?: string
  lastModified?: string
  className?: string | string[]
  isCalendarShared?: boolean
}

export interface CalendarApiEntry {
  Id: string
  SyncToken?: string
  Name: string
  Description?: string
  Owner?: string
  IsDefault?: boolean
  Shared?: boolean
  SharedToAll?: boolean
  SharedToAllAccess?: CalendarAccessValue
  IsPublic?: boolean
  Access?: CalendarAccessValue
  Color?: string
  Url?: string
  ExportHash?: string
  PubHash?: string
  Shares?: CalendarShareEntry[]
  Events?: CalendarEventApiEntry[]
  Subscribed?: boolean
  Source?: string
}

export interface CalendarListItem {
  id: string
  syncToken: string
  name: string
  description: string
  owner: string
  isDefault: boolean
  isShared: boolean
  isSharedToAll: boolean
  sharedToAllAccess: CalendarAccessValue
  isPublic: boolean
  access: CalendarAccessValue
  color: string
  url: string
  exportUrl: string
  pubHash: string
  pubUrl: string
  shares: CalendarShareEntry[]
  subscribed: boolean
  source: string
  active: boolean
  davUrl: string
}

export interface CalendarGridEvent {
  id: string
  title: string
  start: string
  end: string
  allDay: boolean
  backgroundColor: string
  borderColor: string
  textColor: string
  classNames: string[]
  editable: boolean
  extendedProps: CalendarEventApiEntry
}

export interface GetCalendarsResult {
  calendars: CalendarListItem[]
  serverUrl: string
}
