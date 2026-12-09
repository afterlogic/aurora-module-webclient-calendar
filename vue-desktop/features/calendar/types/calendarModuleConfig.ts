import { getRawSetting } from '@/commons/utils/settings'

export interface CalendarModuleConfig {
  allowTasks: boolean
  allowShare: boolean
  allowSubscribedCalendars: boolean
  allowPrivateEvents: boolean
  addDescriptionToTitle: boolean
  showTasksInCalendars: boolean
  allowAppointments: boolean
  calendarColors: string[]
}

function readBool(value: unknown, defaultValue: boolean): boolean {
  if (value === true || value === 'true' || value === 'True') {
    return true
  }

  if (value === false || value === 'false' || value === 'False') {
    return false
  }

  return defaultValue
}

function readSection(raw: unknown): Record<string, unknown> {
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    return raw as Record<string, unknown>
  }

  return {}
}

export function parseCalendarModuleConfig(): CalendarModuleConfig {
  const calendarSection = readSection(getRawSetting('Calendar'))
  const corporateSection = readSection(getRawSetting('CorporateCalendar'))
  const meetingsSection = readSection(getRawSetting('CalendarMeetingsPlugin'))

  const calendarColors = Array.isArray(calendarSection.CalendarColors)
    ? calendarSection.CalendarColors.filter((entry): entry is string => typeof entry === 'string')
    : ['#f09650']

  return {
    allowTasks: readBool(calendarSection.AllowTasks, true),
    allowShare: readBool(corporateSection.AllowShare, false),
    allowSubscribedCalendars: readBool(calendarSection.AllowSubscribedCalendars, false),
    allowPrivateEvents: readBool(calendarSection.AllowPrivateEvents, true),
    addDescriptionToTitle: readBool(calendarSection.AddDescriptionToTitle, false),
    showTasksInCalendars: readBool(calendarSection.ShowTasksInCalendars, true),
    allowAppointments: readBool(meetingsSection.AllowAppointments, true),
    calendarColors,
  }
}
