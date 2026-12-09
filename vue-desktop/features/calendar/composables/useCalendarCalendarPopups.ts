import { useModal } from '@/commons/composables/useModal'
import { t } from '@/commons/i18n/i18n'
import { ModalDismissedError } from '@/commons/store/modal.types'
import { resolvePublicAppUrl } from '@/commons/utils/resolvePublicAppUrl'
import CalendarEditCalendarPopup, {
  type CalendarEditCalendarPopupOptions,
} from '../components/modals/CalendarEditCalendarPopup.vue'
import CalendarGetLinkPopup from '../components/modals/CalendarGetLinkPopup.vue'
import CalendarImportPopup from '../components/modals/CalendarImportPopup.vue'
import CalendarSharePopup, {
  type CalendarSharePopupOptions,
} from '../components/modals/CalendarSharePopup.vue'
import { useCreateCalendarMutation } from '../queries/createCalendar.mutation'
import { useCreateSubscribedCalendarMutation } from '../queries/createSubscribedCalendar.mutation'
import { useDeleteCalendarMutation } from '../queries/deleteCalendar.mutation'
import { useUpdateCalendarMutation } from '../queries/updateCalendar.mutation'
import { useUpdateCalendarColorMutation } from '../queries/updateCalendarColor.mutation'
import { useUpdateCalendarPublicMutation } from '../queries/updateCalendarPublic.mutation'
import { useUpdateCalendarShareMutation } from '../queries/updateCalendarShare.mutation'
import { useUpdateSubscribedCalendarMutation } from '../queries/updateSubscribedCalendar.mutation'
import type { CalendarListItem } from '../types/calendar'
import { parseCalendarModuleConfig } from '../types/calendarModuleConfig'
import { getUnusedCalendarColor } from '../utils/calendarList'

type CalendarEditSavePayload = Parameters<CalendarEditCalendarPopupOptions['onSave']>[0]
type CalendarShareSavePayload = Parameters<CalendarSharePopupOptions['onSave']>[0]

export function useCalendarCalendarPopups(options: {
  calendars: () => CalendarListItem[]
  reloadCalendars: () => Promise<void>
}) {
  const modal = useModal()
  const moduleConfig = parseCalendarModuleConfig()
  const createCalendarMutation = useCreateCalendarMutation()
  const createSubscribedCalendarMutation = useCreateSubscribedCalendarMutation()
  const updateCalendarMutation = useUpdateCalendarMutation()
  const updateSubscribedCalendarMutation = useUpdateSubscribedCalendarMutation()
  const updateCalendarShareMutation = useUpdateCalendarShareMutation()
  const updateCalendarPublicMutation = useUpdateCalendarPublicMutation()
  const updateCalendarColorMutation = useUpdateCalendarColorMutation()
  const deleteCalendarMutation = useDeleteCalendarMutation()

  async function openCreateCalendarPopup(): Promise<void> {
    const colors = moduleConfig.calendarColors
    const unusedColor = getUnusedCalendarColor(options.calendars(), colors)

    try {
      await modal.openModal(
        CalendarEditCalendarPopup,
        {
          options: {
            calendar: {
              id: '',
              syncToken: '',
              name: '',
              description: '',
              owner: '',
              isDefault: false,
              isShared: false,
              isSharedToAll: false,
              sharedToAllAccess: 2,
              isPublic: false,
              access: 1,
              color: unusedColor,
              url: '',
              exportUrl: '',
              pubHash: '',
              pubUrl: '',
              shares: [],
              subscribed: false,
              source: '',
              active: true,
              davUrl: '',
            },
            colors,
            allowSubscribedCalendars: moduleConfig.allowSubscribedCalendars,
            onSave: (payload: CalendarEditSavePayload) => {
              if (payload.subscribed) {
                createSubscribedCalendarMutation.mutate({
                  Name: payload.name,
                  Description: payload.description,
                  Color: payload.color,
                  Source: payload.source,
                })
                return
              }

              createCalendarMutation.mutate({
                Name: payload.name,
                Description: payload.description,
                Color: payload.color,
              })
            },
          },
        },
        { rootClass: 'popup calendar_popup calendar_create', panelClass: 'calendar_popup_shell', closeOnEscape: true },
      ).promise
    } catch (error) {
      if (error instanceof ModalDismissedError) {
        return
      }

      throw error
    }
  }

  async function openEditCalendarPopup(calendar: CalendarListItem): Promise<void> {
    try {
      await modal.openModal(
        CalendarEditCalendarPopup,
        {
          options: {
            calendar,
            colors: moduleConfig.calendarColors,
            allowSubscribedCalendars: moduleConfig.allowSubscribedCalendars,
            onSave: async (payload: CalendarEditSavePayload) => {
              if (calendar.subscribed) {
                await updateSubscribedCalendarMutation.mutateAsync({
                  Id: calendar.id,
                  Name: payload.name,
                  Description: payload.description,
                  Color: payload.color,
                  Source: payload.source,
                })
              } else {
                await updateCalendarMutation.mutateAsync({
                  Id: calendar.id,
                  Name: payload.name,
                  Description: payload.description,
                  Color: payload.color,
                })
              }

              await options.reloadCalendars()
            },
          },
        },
        { rootClass: 'popup calendar_popup calendar_create', panelClass: 'calendar_popup_shell', closeOnEscape: true },
      ).promise
    } catch (error) {
      if (error instanceof ModalDismissedError) {
        return
      }

      throw error
    }
  }

  async function openShareCalendarPopup(calendar: CalendarListItem): Promise<void> {
    try {
      await modal.openModal(
        CalendarSharePopup,
        {
          options: {
            calendar,
            onSave: async (payload: CalendarShareSavePayload) => {
              await updateCalendarShareMutation.mutateAsync({
                Id: calendar.id,
                IsPublic: calendar.isPublic ? 1 : 0,
                Shares: JSON.stringify(payload.shares),
                ShareToAll: payload.shareToAll ? 1 : 0,
                ShareToAllAccess: payload.shareToAllAccess,
              })

              await options.reloadCalendars()
            },
          },
        },
        { rootClass: 'calendar_popup create_calendar', closeOnEscape: true },
      ).promise
    } catch (error) {
      if (error instanceof ModalDismissedError) {
        return
      }

      throw error
    }
  }

  async function openImportCalendarPopup(calendar: CalendarListItem): Promise<void> {
    try {
      await modal.openModal(
        CalendarImportPopup,
        {
          options: {
            calendar,
            onImported: options.reloadCalendars,
          },
        },
        { rootClass: 'calendar_popup calendar_create', closeOnEscape: true },
      ).promise
    } catch (error) {
      if (error instanceof ModalDismissedError) {
        return
      }

      throw error
    }
  }

  async function openGetLinkCalendarPopup(calendar: CalendarListItem): Promise<void> {
    try {
      await modal.openModal(
        CalendarGetLinkPopup,
        {
          options: {
            calendar,
            onTogglePublic: async (isPublic: boolean) => {
              const result = await updateCalendarPublicMutation.mutateAsync({
                Id: calendar.id,
                IsPublic: isPublic ? 1 : 0,
              })
              await options.reloadCalendars()

              if (!isPublic) {
                return ''
              }

              // Use pubUrl from parseCalendar (shared chunk / SPA base). Avoid importing
              // resolvePublicAppUrl here — CalendarView inlining can shadow that binding.
              const updated = options.calendars().find((item) => item.id === calendar.id)
              if (updated?.pubUrl) {
                return updated.pubUrl
              }

              const pubHash =
                typeof result === 'string' && result !== '' ? result : (updated?.pubHash ?? '')
              if (pubHash === '') {
                return ''
              }

              return resolvePublicAppUrl(`?calendar-pub=${pubHash}`)
            },
          },
        },
        { rootClass: 'calendar_popup calendar_getlink', closeOnEscape: true },
      ).promise
    } catch (error) {
      if (error instanceof ModalDismissedError) {
        return
      }

      throw error
    }
  }

  async function updateColor(calendarId: string, color: string): Promise<void> {
    await updateCalendarColorMutation.mutateAsync({ Id: calendarId, Color: color })
    await options.reloadCalendars()
  }

  async function removeCalendar(calendarId: string, isUnsubscribe = false): Promise<void> {
    const calendar = options.calendars().find((item) => item.id === calendarId)

    if (!calendar) {
      return
    }

    const message = isUnsubscribe
      ? t('CALENDARWEBCLIENT/CONFIRM_UNSUBSCRIBE_CALENDAR', { CALENDARNAME: calendar.name })
      : t('CALENDARWEBCLIENT/CONFIRM_REMOVE_CALENDAR', { CALENDARNAME: calendar.name })

    try {
      await modal.confirm({ message })
    } catch (error) {
      if (error instanceof ModalDismissedError) {
        return
      }

      throw error
    }

    await deleteCalendarMutation.mutateAsync({ Id: calendarId })
    await options.reloadCalendars()
  }

  return {
    openCreateCalendarPopup,
    openEditCalendarPopup,
    openShareCalendarPopup,
    openImportCalendarPopup,
    openGetLinkCalendarPopup,
    updateColor,
    removeCalendar,
  }
}
