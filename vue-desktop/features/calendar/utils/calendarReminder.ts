import { t } from '@/commons/i18n/i18n'

export function getReminderFriendlyTitle(minutes: number): string {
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

export function formatReminderLabel(minutes: number): string {
  return t('CALENDARWEBCLIENT/INFO_REMINDER', {
    REMINDERS: getReminderFriendlyTitle(minutes),
  })
}

export function splitReminderPhrase(): string[] {
  return t('CALENDARWEBCLIENT/INFO_REMINDER').split('%')
}
