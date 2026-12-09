export const CALENDAR_DEFAULT_TAB = {
  Day: 1,
  Week: 2,
  Month: 3,
} as const

export type CalendarDefaultTabValue =
  (typeof CALENDAR_DEFAULT_TAB)[keyof typeof CALENDAR_DEFAULT_TAB]

export const CALENDAR_REMINDER_VALUES_IN_MINUTES = [
  5, 10, 15, 30, 60, 120, 180, 240, 300, 360, 420, 480, 540, 600, 660, 720, 1080, 1440, 2880,
  4320, 5760, 10080, 20160,
] as const

export interface CalendarModuleSettings {
  allowTasks: boolean
  highlightWorkingDays: boolean
  highlightWorkingHours: boolean
  showWeekNumbers: boolean
  workdayStarts: number
  workdayEnds: number
  weekStartsOn: number
  defaultTab: CalendarDefaultTabValue
  defaultReminders: number[]
  allowDefaultReminders: boolean
  reminderValuesInMinutes: number[]
}

export interface CalendarTimeOption {
  text: string
  value: number
}

export interface CalendarReminderOption {
  value: number
  label: string
  selected: boolean
}
