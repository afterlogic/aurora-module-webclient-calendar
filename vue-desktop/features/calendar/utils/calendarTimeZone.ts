import { getStringSetting } from '@/commons/utils/settings'

interface WallClockParts {
  year: number
  month: number
  day: number
  hour: number
  minute: number
  second: number
}

/**
 * Legacy CalendarUtils.getCalendarTimeZone: saved account zone, otherwise the browser zone.
 * Event wall-clock times are interpreted in this zone (CalendarView.getParamsFromEventData).
 */
export function getCalendarTimeZone(): string {
  const serverTimezone = getStringSetting('Core.Timezone', '')

  if (serverTimezone !== '') {
    return serverTimezone
  }

  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
  } catch {
    return 'UTC'
  }
}

function partsToUtcMillis(parts: WallClockParts): number {
  return Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second)
}

function readZonedParts(instant: Date, timeZone: string): WallClockParts {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
  const parts = formatter.formatToParts(instant)
  const pick = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((part) => part.type === type)?.value ?? '0')

  let hour = pick('hour')

  // Some engines emit 24:00 as hour 24.
  if (hour === 24) {
    hour = 0
  }

  return {
    year: pick('year'),
    month: pick('month'),
    day: pick('day'),
    hour,
    minute: pick('minute'),
    second: pick('second'),
  }
}

/**
 * Local date fields are the wall clock the user sees. Legacy sends
 * `moment.tz(wallClock, accountTimezone).unix()`, not the browser offset.
 */
export function wallClockDateToUnixSeconds(date: Date, timeZone: string): number {
  const browserUnix = Math.floor(date.getTime() / 1000)

  if (!timeZone) {
    return browserUnix
  }

  const desired: WallClockParts = {
    year: date.getFullYear(),
    month: date.getMonth() + 1,
    day: date.getDate(),
    hour: date.getHours(),
    minute: date.getMinutes(),
    second: date.getSeconds(),
  }

  try {
    let utc = partsToUtcMillis(desired)

    for (let attempt = 0; attempt < 4; attempt += 1) {
      const actual = readZonedParts(new Date(utc), timeZone)
      const delta = partsToUtcMillis(desired) - partsToUtcMillis(actual)

      if (delta === 0) {
        return Math.floor(utc / 1000)
      }

      utc += delta
    }

    return Math.floor(utc / 1000)
  } catch {
    return browserUnix
  }
}

/** Date whose local fields equal `instant` shown in `timeZone` (series startBase/endBase). */
export function instantToWallClockDate(instant: Date, timeZone: string): Date {
  if (!timeZone) {
    return new Date(instant)
  }

  try {
    const parts = readZonedParts(instant, timeZone)

    return new Date(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second)
  } catch {
    return new Date(instant)
  }
}
