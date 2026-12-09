import type { Router } from 'vue-router'

import { getCalendarPath } from '../config/hashModuleNames'
import { buildCalendarRoutePath } from './buildCalendarRoutePath'

function isCalendarPath(path: string): boolean {
  return path === getCalendarPath() || path.startsWith(`${getCalendarPath()}/`)
}

export function navigateToNewCalendarEvent(router: Router, currentPath: string): void {
  const createEventPath = buildCalendarRoutePath('create-event')

  if (isCalendarPath(currentPath)) {
    void router.push(createEventPath)
    return
  }

  void router.push(createEventPath)
}
