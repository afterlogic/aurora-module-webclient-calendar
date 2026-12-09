import { computed } from 'vue'

import { parseCalendarSettingsFromBootstrap } from '../utils/parseCalendarSettings'
import { getCalendarBootstrapSettingsRevision } from '../utils/updateCalendarBootstrapSettings'

/**
 * Legacy loads calendar settings once from bootstrap appData only.
 */
export function useCalendarSettings() {
  const settingsRevision = getCalendarBootstrapSettingsRevision()

  const settings = computed(() => {
    settingsRevision.value
    return parseCalendarSettingsFromBootstrap()
  })

  return {
    settings,
  }
}
