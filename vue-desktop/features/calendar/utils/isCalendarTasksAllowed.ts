import { parseCalendarSettingsFromBootstrap } from './parseCalendarSettings'

export function isCalendarTasksAllowed(): boolean {
  return parseCalendarSettingsFromBootstrap().allowTasks
}
