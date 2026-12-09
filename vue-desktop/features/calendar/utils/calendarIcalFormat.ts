import { formatClientDate } from '@/commons/utils/dateFormat'
import { is24HourTimeFormat } from '@/commons/utils/timeFormat'
import { getStringSetting } from '@/commons/utils/settings'

import type { CalendarIcalRaw } from '../types/calendarIcal'
import { parseDescriptionLocation } from './calendarText'

const TIME_PATTERN = /\d{2}:\d{2}(:\d{2})?/gm

function formatTimeValue(date: Date): string {
  const hours = date.getHours()
  const minutes = date.getMinutes()

  if (is24HourTimeFormat()) {
    return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`
  }

  const period = hours >= 12 ? 'PM' : 'AM'
  const hour12 = hours % 12 || 12
  return `${String(hour12).padStart(2, '0')}:${String(minutes).padStart(2, '0')} ${period}`
}

function parseServerDateTime(value: string): Date | null {
  if (value === '') {
    return null
  }

  const parsed = Date.parse(value)

  if (Number.isNaN(parsed)) {
    return null
  }

  return new Date(parsed)
}

export function formatCalendarIcalWhen(raw: Pick<CalendarIcalRaw, 'start' | 'end' | 'when'>): string {
  const dateFormat = getStringSetting('CoreWebclient.DateFormat', 'MM/DD/YYYY')

  if (raw.start !== '' && raw.end !== '') {
    const startDate = parseServerDateTime(raw.start)
    const endDate = parseServerDateTime(raw.end)

    if (!startDate || !endDate) {
      return ''
    }

    const hasTime = TIME_PATTERN.test(raw.start)
    TIME_PATTERN.lastIndex = 0

    if (!hasTime) {
      return formatClientDate(startDate, dateFormat)
    }

    const startDateText = formatClientDate(startDate, dateFormat)
    const endDateText = formatClientDate(endDate, dateFormat)
    const startTimeText = formatTimeValue(startDate)
    const endTimeText = formatTimeValue(endDate)

    if (startDateText === endDateText) {
      return `${startDateText} ${startTimeText} - ${endTimeText}`
    }

    return `${startDateText} ${startTimeText} - ${endDateText} ${endTimeText}`
  }

  if (raw.when !== '') {
    const whenDate = parseServerDateTime(raw.when)

    if (!whenDate) {
      return ''
    }

    const hasTime = TIME_PATTERN.test(raw.when)
    TIME_PATTERN.lastIndex = 0

    if (hasTime) {
      return `${formatClientDate(whenDate, dateFormat)} ${formatTimeValue(whenDate)}`
    }

    return formatClientDate(whenDate, dateFormat)
  }

  return ''
}

export function formatCalendarIcalOrganizer(
  organizer: CalendarIcalRaw['organizer'],
): string {
  if (organizer.displayName !== '') {
    return `${organizer.displayName} <${organizer.email}>`
  }

  return organizer.email
}

export function formatCalendarIcalAttendeeList(
  attendeeList: CalendarIcalRaw['attendeeList'],
  attendeeEmail: string,
): { attendeeText: string; attendeeListText: string } {
  if (attendeeList.length === 1 && attendeeList[0]?.email === attendeeEmail) {
    const entry = attendeeList[0]

    return {
      attendeeText:
        entry.displayName !== '' ? `${entry.displayName} <${entry.email}>` : entry.email,
      attendeeListText: '',
    }
  }

  return {
    attendeeText: '',
    attendeeListText: attendeeList
      .map((entry) =>
        entry.displayName !== '' ? `${entry.displayName} <${entry.email}>` : entry.email,
      )
      .join(', '),
  }
}

export function formatCalendarIcalLocation(location: string): string {
  return parseDescriptionLocation(location)
}

export function formatCalendarIcalDescription(description: string): string {
  return parseDescriptionLocation(description)
}
