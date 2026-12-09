import type { RouteRecordRaw } from 'vue-router'

import { CALENDAR_ROUTE_NAME, getCalendarPath } from '../config/hashModuleNames'

export function createCalendarRoutes(): RouteRecordRaw[] {
  return [
    {
      path: `${getCalendarPath()}/:pathMatch(.*)*`,
      name: CALENDAR_ROUTE_NAME,
      component: () => import('../views/CalendarView.vue'),
    },
  ]
}
