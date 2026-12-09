import {
  getRawSetting,
} from '@/commons/utils/settings'

import {
  CALENDAR_DEFAULT_TAB,
  CALENDAR_REMINDER_VALUES_IN_MINUTES,
  type CalendarDefaultTabValue,
  type CalendarModuleSettings,
} from '../types/calendarSettings'

function readSection(raw: unknown): Record<string, unknown> {
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    return raw as Record<string, unknown>
  }

  return {}
}

function readPositiveInt(value: unknown, defaultValue: number): number {
  const parsed = typeof value === 'number' ? value : Number(value)

  if (!Number.isFinite(parsed) || parsed < 0) {
    return defaultValue
  }

  return Math.trunc(parsed)
}

function readDefaultTab(value: unknown): CalendarDefaultTabValue {
  const parsed = readPositiveInt(value, CALENDAR_DEFAULT_TAB.Month)

  if (
    parsed === CALENDAR_DEFAULT_TAB.Day ||
    parsed === CALENDAR_DEFAULT_TAB.Week ||
    parsed === CALENDAR_DEFAULT_TAB.Month
  ) {
    return parsed
  }

  return CALENDAR_DEFAULT_TAB.Month
}

function readReminderValues(raw: unknown): number[] {
  if (!Array.isArray(raw)) {
    return []
  }

  return raw
    .map((entry) => (typeof entry === 'number' ? entry : Number(entry)))
    .filter((entry) => Number.isFinite(entry) && entry > 0)
    .map((entry) => Math.trunc(entry))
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

export function parseCalendarSettings(raw: unknown): CalendarModuleSettings {
  const section = readSection(raw)

  return {
    allowTasks: readBool(section.AllowTasks, false),
    highlightWorkingDays: readBool(section.HighlightWorkingDays, true),
    highlightWorkingHours: readBool(section.HighlightWorkingHours, true),
    showWeekNumbers: readBool(section.ShowWeekNumbers, false),
    workdayStarts: readPositiveInt(section.WorkdayStarts, 9),
    workdayEnds: readPositiveInt(section.WorkdayEnds, 18),
    weekStartsOn: readPositiveInt(section.WeekStartsOn, 0),
    defaultTab: readDefaultTab(section.DefaultTab),
    defaultReminders: readReminderValues(section.DefaultReminders),
    allowDefaultReminders: readBool(section.AllowDefaultReminders, false),
    reminderValuesInMinutes: [...CALENDAR_REMINDER_VALUES_IN_MINUTES],
  }
}

export function parseCalendarSettingsFromBootstrap(): CalendarModuleSettings {
  return parseCalendarSettings(getRawSetting('Calendar'))
}
