import { useAppHeaderStore } from '@/commons/store/appHeader.store'
import { buildModuleHash, isAppModuleConfigured } from '@/commons/utils/appModules'

export function registerCalendarHeaderItem(): void {
  if (!isAppModuleConfigured('calendar')) {
    return
  }

  const headerStore = useAppHeaderStore()

  headerStore.registerItem({
    moduleId: 'calendar',
    type: 'link',
    linkTextKey: 'CALENDARWEBCLIENT/ACTION_SHOW_CALENDAR',
    hash: buildModuleHash('calendar'),
    className: 'calendar',
  })
}
