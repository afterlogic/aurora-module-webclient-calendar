import { format } from 'date-fns'

import { formatClientDate } from '@/commons/utils/dateFormat'
import { is24HourTimeFormat } from '@/commons/utils/timeFormat'

function getTimeFormatPattern(): string {
  return is24HourTimeFormat() ? 'HH:mm' : 'hh:mm a'
}

function getDateWithoutYearIfMonthWord(formattedDate: string): string {
  const parts = formattedDate.split(' ')

  if (parts.length === 3 && parts[2] === String(new Date().getFullYear())) {
    return `${parts[0]} ${parts[1]}`
  }

  return formattedDate
}

export function formatCalendarEventVisibleDate(
  start: Date,
  end: Date,
  allDay: boolean,
  dateFormat: string,
): string {
  const momentEnd = new Date(end)

  if (allDay) {
    momentEnd.setDate(momentEnd.getDate() - 1)
  }

  const isOneDay = momentEnd.toDateString() === start.toDateString()
  const isOneTime = momentEnd.getTime() === start.getTime()
  const timePattern = getTimeFormatPattern()

  const startDate = getDateWithoutYearIfMonthWord(formatClientDate(start, dateFormat))
  const endDate = !isOneDay
    ? ` - ${getDateWithoutYearIfMonthWord(formatClientDate(momentEnd, dateFormat))}`
    : ''

  const startTime = !allDay ? `, ${format(start, timePattern)}` : ''
  const endTime =
    !allDay && !isOneTime
      ? `${isOneDay ? ' - ' : ', '}${format(momentEnd, timePattern)}`
      : ''

  return `${startDate}${startTime}${endDate}${endTime}`
}
