import type { DesktopModule } from '@/commons/desktopModules'
import { registerCalendarSettingsTabs } from '@/features/calendar/registerSettingsTabs'
import { createCalendarRoutes } from '@/features/calendar/router'
import { registerCalendarHeaderItem } from '@/features/calendar/registerHeader'
import { registerCalendarPlugins } from '@/features/calendar/registerCalendarPlugins'
import { registerCalendarNewItem } from '@/features/calendar/registerNewItem'

import PublicCalendarView from '@/features/calendar/views/PublicCalendarView.vue'

export default {
  settingsTabs: { order: 40, register: registerCalendarSettingsTabs },
  routes: createCalendarRoutes,
  registerMain() {
    registerCalendarHeaderItem()
    registerCalendarPlugins()
  },
  registerNewItems: registerCalendarNewItem,
  publicViews: { 'public-calendar': PublicCalendarView },
} satisfies DesktopModule
