import { ref } from 'vue'

import { patchAppDataSection } from '@/commons/utils/storages/storages'

import type { CalendarModuleSettings } from '../types/calendarSettings'

const calendarSettingsRevision = ref(0)

export function notifyCalendarBootstrapSettingsChanged(): void {
  calendarSettingsRevision.value += 1
}

export function getCalendarBootstrapSettingsRevision(): typeof calendarSettingsRevision {
  return calendarSettingsRevision
}

export function updateCalendarSettingsInBootstrap(settings: Partial<CalendarModuleSettings>): void {
  const patch: Record<string, unknown> = {}

  if (settings.highlightWorkingDays !== undefined) {
    patch.HighlightWorkingDays = settings.highlightWorkingDays
  }

  if (settings.highlightWorkingHours !== undefined) {
    patch.HighlightWorkingHours = settings.highlightWorkingHours
  }

  if (settings.showWeekNumbers !== undefined) {
    patch.ShowWeekNumbers = settings.showWeekNumbers
  }

  if (settings.workdayStarts !== undefined) {
    patch.WorkdayStarts = String(settings.workdayStarts)
  }

  if (settings.workdayEnds !== undefined) {
    patch.WorkdayEnds = String(settings.workdayEnds)
  }

  if (settings.weekStartsOn !== undefined) {
    patch.WeekStartsOn = String(settings.weekStartsOn)
  }

  if (settings.defaultTab !== undefined) {
    patch.DefaultTab = String(settings.defaultTab)
  }

  if (settings.defaultReminders !== undefined) {
    patch.DefaultReminders = settings.defaultReminders
  }

  patchAppDataSection('Calendar', patch)
  notifyCalendarBootstrapSettingsChanged()
}
