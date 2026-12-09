import { markRaw } from 'vue'

import { isAppModuleConfigured } from '@/commons/utils/appModules'

import { registerSettingsTab } from '@/features/settings/utils/settingsTabsRegistry'

import CalendarSettingsForm from './components/settings/CalendarSettingsForm.vue'

export function registerCalendarSettingsTabs(): void {
  if (!isAppModuleConfigured('calendar')) {
    return
  }

  registerSettingsTab({
    name: 'calendar',
    titleKey: 'CALENDARWEBCLIENT/LABEL_SETTINGS_TAB',
    component: markRaw(CalendarSettingsForm),
  })
}
