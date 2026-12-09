import { registerCalendarWebclientApi } from './utils/calendarPublicApi'

let calendarPluginsRegistered = false

export function registerCalendarPlugins(): void {
  if (calendarPluginsRegistered) {
    return
  }

  registerCalendarWebclientApi()

  calendarPluginsRegistered = true
}
