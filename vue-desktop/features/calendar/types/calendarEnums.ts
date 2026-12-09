export const CALENDAR_EDIT_RECURRENCE = {
  None: 0,
  OnlyThisInstance: 1,
  AllEvents: 2,
} as const

export type CalendarEditRecurrenceValue =
  (typeof CALENDAR_EDIT_RECURRENCE)[keyof typeof CALENDAR_EDIT_RECURRENCE]

export const CALENDAR_REPEAT_PERIOD = {
  None: 0,
  Daily: 1,
  Weekly: 2,
  Monthly: 3,
  Yearly: 4,
} as const

export type CalendarRepeatPeriodValue =
  (typeof CALENDAR_REPEAT_PERIOD)[keyof typeof CALENDAR_REPEAT_PERIOD]

export const CALENDAR_ALWAYS = {
  Disable: 0,
  Enable: 1,
} as const

export type CalendarAlwaysValue = (typeof CALENDAR_ALWAYS)[keyof typeof CALENDAR_ALWAYS]

export const ICAL_TYPE = {
  Request: 'REQUEST',
  Reply: 'REPLY',
  Cancel: 'CANCEL',
  Save: 'SAVE',
} as const

export type IcalTypeValue = (typeof ICAL_TYPE)[keyof typeof ICAL_TYPE]

export const ICAL_CONFIG = {
  Accepted: 'ACCEPTED',
  Declined: 'DECLINED',
  Tentative: 'TENTATIVE',
  NeedsAction: 'NEEDS-ACTION',
} as const

export const ICAL_CONFIG_INT = {
  NeedsAction: 0,
  Accepted: 1,
  Declined: 2,
  Tentative: 3,
} as const

export interface CalendarRrule {
  byDays?: string[]
  count?: number | null
  end?: number
  interval?: number
  period?: number
  until?: number | null
  weekNum?: number | null
  startBase?: number
  endBase?: number
}

export interface CalendarAttendee {
  email: string
  name: string
  status: number
}

export interface CalendarEventFormData {
  calendarId: string
  newCalendarId: string
  id: string | null
  uid: string | null
  recurrenceId: string | null
  allEvents: CalendarEditRecurrenceValue
  subject: string
  allDay: boolean
  location: string
  description: string
  alarms: number[]
  attendees: CalendarAttendee[]
  owner: string
  organizer: string
  modified: boolean
  type: string
  status: boolean
  withDate: boolean
  isPrivate: boolean
  excluded: boolean
  appointment: boolean
  start: Date
  end: Date
  rrule: CalendarRrule | null
}
