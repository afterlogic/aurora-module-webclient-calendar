import { t } from '@/commons/i18n/i18n'
import { is24HourTimeFormat } from '@/commons/utils/timeFormat'

import type { CalendarTimeOption } from '../types/calendarSettings'

function formatHourLabel(hour: number, use24HourFormat: boolean): string {
  if (use24HourFormat) {
    return `${hour.toString().padStart(2, '0')}:00`
  }

  const period = hour >= 12 ? 'PM' : 'AM'
  const hour12 = hour % 12 === 0 ? 12 : hour % 12

  return `${hour12.toString().padStart(2, '0')}:00 ${period}`
}

export function getCalendarTimeListStepHour(use24HourFormat?: boolean): CalendarTimeOption[] {
  const is24Hour = use24HourFormat ?? is24HourTimeFormat()

  return Array.from({ length: 24 }, (_, hour) => ({
    text: formatHourLabel(hour, is24Hour),
    value: hour === 0 ? 24 : hour,
  }))
}

function formatHalfHourLabel(hour: number, minute: number, use24HourFormat: boolean): string {
  if (use24HourFormat) {
    return `${hour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}`
  }

  const period = hour >= 12 ? 'PM' : 'AM'
  const hour12 = hour % 12 === 0 ? 12 : hour % 12

  return `${hour12.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')} ${period}`
}

/** Matches legacy CalendarUtils.getTimeListStepHalfHour for create/edit event popup. */
export function getCalendarTimeListStepHalfHour(
  use24HourFormat?: boolean,
): Array<{ text: string; value: string }> {
  const is24Hour = use24HourFormat ?? is24HourTimeFormat()
  const options: Array<{ text: string; value: string }> = []

  for (let hour = 0; hour < 24; hour += 1) {
    for (const minute of [0, 30]) {
      const text = formatHalfHourLabel(hour, minute, is24Hour)
      options.push({ text, value: text })
    }
  }

  return options
}

export function getClosestCalendarTimeValue(
  availableTimes: CalendarTimeOption[],
  savedValue: number,
): number {
  const matched = availableTimes.find((entry) => entry.value === savedValue)

  return matched?.value ?? availableTimes[0]?.value ?? savedValue
}

export function getCalendarReminderFriendlyTitle(minutes: number): string {
  if (minutes > 0 && minutes < 60) {
    return t(
      'COREWEBCLIENT/LABEL_MINUTES_PLURAL',
      { COUNT: String(minutes) },
      undefined,
      minutes,
    )
  }

  if (minutes >= 60 && minutes < 1440) {
    const hours = minutes / 60

    return t(
      'CALENDARWEBCLIENT/LABEL_HOURS_PLURAL',
      { COUNT: String(hours) },
      undefined,
      hours,
    )
  }

  if (minutes >= 1440 && minutes < 10080) {
    const days = minutes / 1440

    return t(
      'CALENDARWEBCLIENT/LABEL_DAYS_PLURAL',
      { COUNT: String(days) },
      undefined,
      days,
    )
  }

  const weeks = minutes / 10080

  return t(
    'CALENDARWEBCLIENT/LABEL_WEEKS_PLURAL',
    { COUNT: String(weeks) },
    undefined,
    weeks,
  )
}

export function buildCalendarReminderLabel(minutes: number): string {
  return t('CALENDARWEBCLIENT/INFO_REMINDER', {
    REMINDERS: getCalendarReminderFriendlyTitle(minutes),
  })
}
