import {
  CALENDAR_ALWAYS,
  CALENDAR_REPEAT_PERIOD,
  type CalendarAlwaysValue,
  type CalendarRrule,
  type CalendarRepeatPeriodValue,
} from '../types/calendarEnums'

const WEEKDAY_KEYS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'] as const

export type WeekdayFlags = Record<(typeof WEEKDAY_KEYS)[number], boolean>

export function createEmptyWeekdayFlags(): WeekdayFlags {
  return {
    SU: false,
    MO: false,
    TU: false,
    WE: false,
    TH: false,
    FR: false,
    SA: false,
  }
}

export function parseCalendarRrule(raw: unknown): CalendarRrule | null {
  if (!raw || typeof raw !== 'object') {
    return null
  }

  const rrule = raw as CalendarRrule

  if (!rrule.period) {
    return null
  }

  return rrule
}

export function applyRruleToWeekdayFlags(rrule: CalendarRrule | null): WeekdayFlags {
  const flags = createEmptyWeekdayFlags()

  if (!rrule?.byDays) {
    return flags
  }

  for (const day of rrule.byDays) {
    if (day in flags) {
      flags[day as keyof WeekdayFlags] = true
    }
  }

  return flags
}

export function getSelectedWeekdays(flags: WeekdayFlags): string[] {
  return WEEKDAY_KEYS.filter((day) => flags[day])
}

export function buildCalendarRrule(options: {
  period: CalendarRepeatPeriodValue
  always: CalendarAlwaysValue
  untilUnix: number | null
  interval: number
  weekdays: WeekdayFlags
}): CalendarRrule | null {
  const { period, always, untilUnix, interval, weekdays } = options

  if (period === CALENDAR_REPEAT_PERIOD.None) {
    return null
  }

  const rrule: CalendarRrule = {
    byDays: [],
    count: null,
    end: 0,
    interval: 1,
    period,
    until: null,
    weekNum: null,
  }

  switch (period) {
    case CALENDAR_REPEAT_PERIOD.Daily:
      if (always === CALENDAR_ALWAYS.Disable && untilUnix != null) {
        rrule.end = 2
        rrule.until = untilUnix
      } else if (always === CALENDAR_ALWAYS.Enable) {
        rrule.end = 3
      }
      break
    case CALENDAR_REPEAT_PERIOD.Weekly:
      rrule.byDays = getSelectedWeekdays(weekdays)
      rrule.interval = interval
      if (always === CALENDAR_ALWAYS.Disable && untilUnix != null) {
        rrule.end = 2
        rrule.until = untilUnix
      } else if (always === CALENDAR_ALWAYS.Enable) {
        rrule.end = 3
      }
      break
    case CALENDAR_REPEAT_PERIOD.Monthly:
    case CALENDAR_REPEAT_PERIOD.Yearly:
      break
    default:
      return null
  }

  return rrule
}

export function isRepeatingEvent(rrule: CalendarRrule | null | undefined): boolean {
  return Boolean(rrule?.period && rrule.period !== CALENDAR_REPEAT_PERIOD.None)
}

export function isRecurringCalendarEvent(event: { rrule?: unknown }): boolean {
  // Legacy checks oEventData.rrule only. recurrenceId is always set (DTSTART timestamp)
  // for every event in the API response, including non-recurring ones.
  return isRepeatingEvent(parseCalendarRrule(event.rrule))
}
