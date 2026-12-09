import type { Router } from 'vue-router'

import { useAppNewItemStore } from '@/commons/store/appNewItem.store'
import { isAppModuleConfigured } from '@/commons/utils/appModules'
import { t } from '@/commons/i18n/i18n'

import { navigateToNewCalendarEvent } from './utils/navigateToNewCalendarEvent'

export function registerCalendarNewItem(router: Router): void {
  if (!isAppModuleConfigured('calendar')) {
    return
  }

  const newItemStore = useAppNewItemStore()

  newItemStore.registerItem({
    id: 'calendar',
    title: t('CALENDARWEBCLIENT/ACTION_CREATE_EVENT'),
    className: 'item_calendar',
    order: 4,
    column: 1,
    handler: () => {
      navigateToNewCalendarEvent(router, router.currentRoute.value.path)
    },
  })
}
