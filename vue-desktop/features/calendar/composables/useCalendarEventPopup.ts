import { useModal } from '@/commons/composables/useModal'
import { ModalDismissedError } from '@/commons/store/modal.types'
import { isPublicCalendarMode, isPublicMode } from '@/commons/utils/publicMode'

import CalendarEditEventPopup, {
  type OpenCalendarEventPopupOptions,
} from '../components/modals/CalendarEditEventPopup.vue'
import CalendarEditRecurrencePopup from '../components/modals/CalendarEditRecurrencePopup.vue'
import {
  CALENDAR_EDIT_RECURRENCE,
  type CalendarEditRecurrenceValue,
  type CalendarEventFormData,
} from '../types/calendarEnums'
import type { CalendarGridEvent, CalendarListItem } from '../types/calendar'
import { parseCalendarAttendees } from '../utils/parseCalendar'
import { parseCalendarRrule, isRecurringCalendarEvent } from '../utils/calendarRrule'
import { isCalendarEditable } from '../utils/calendarList'
import { parseCalendarModuleConfig } from '../types/calendarModuleConfig'
import { getCalendarTimeZone, instantToWallClockDate } from '../utils/calendarTimeZone'

export function useCalendarEventPopup() {
  const modal = useModal()

  async function askRecurrenceEdit(isTask: boolean): Promise<CalendarEditRecurrenceValue> {
    try {
      const result = await modal.openModal<CalendarEditRecurrenceValue>(
        CalendarEditRecurrencePopup,
        { isTask },
        {
          rootClass: 'popup calendar_popup calendar_recurrence',
          panelClass: 'calendar_popup_shell',
          closeOnBackdropClick: true,
          closeOnEscape: true,
        },
      ).promise

      return result ?? CALENDAR_EDIT_RECURRENCE.None
    } catch (error) {
      if (error instanceof ModalDismissedError) {
        return CALENDAR_EDIT_RECURRENCE.None
      }

      throw error
    }
  }

  async function openCreateEventPopup(options: {
    calendars: CalendarListItem[]
    selectedCalendar: CalendarListItem | null
    start?: Date
    end?: Date
    allDay?: boolean
    onSave: (data: CalendarEventFormData) => void | Promise<void>
  }): Promise<void> {
    const calendar = options.selectedCalendar ?? options.calendars.find(isCalendarEditable) ?? null

    if (!calendar) {
      return
    }

    try {
      await modal.openModal(
        CalendarEditEventPopup,
        {
          options: {
            mode: 'create',
            calendars: options.calendars,
            selectedCalendarId: calendar.id,
            start: options.start,
            end: options.end,
            allDay: options.allDay,
            onSave: options.onSave,
          } satisfies OpenCalendarEventPopupOptions,
        },
        {
          rootClass: 'popup calendar_popup calendar_event',
          rootTestId: 'calendar-event-dialog',
          panelClass: 'calendar_event_shell',
          closeOnBackdropClick: false,
          closeOnEscape: true,
        },
      ).promise
    } catch (error) {
      if (error instanceof ModalDismissedError) {
        return
      }

      throw error
    }
  }

  async function openEditEventPopup(options: {
    calendars: CalendarListItem[]
    event: CalendarGridEvent
    viewOnly?: boolean
    onSave: (data: CalendarEventFormData) => void | Promise<void>
    onDelete?: (data: CalendarEventFormData) => void | Promise<void>
    onAttendeeDecline?: () => void | Promise<void>
  }): Promise<void> {
    const extended = options.event.extendedProps
    const calendar = options.calendars.find((entry) => entry.id === extended.calendarId)
    const moduleConfig = parseCalendarModuleConfig()

    if (
      extended.isCalendarShared &&
      extended.isPrivate &&
      moduleConfig.allowPrivateEvents
    ) {
      return
    }

    const rrule = parseCalendarRrule(extended.rrule)
    const viewOnly =
      options.viewOnly === true ||
      isPublicCalendarMode() ||
      isPublicMode() ||
      (calendar != null && !isCalendarEditable(calendar))

    const openPopup = async (allEvents: CalendarEditRecurrenceValue): Promise<void> => {
      if (allEvents === CALENDAR_EDIT_RECURRENCE.None) {
        return
      }

      let start = new Date(options.event.start)
      let end = new Date(options.event.end)

      // Legacy CalendarView: AllEvents loads series base dates from rrule.startBase/endBase.
      if (
        allEvents === CALENDAR_EDIT_RECURRENCE.AllEvents &&
        rrule?.startBase != null &&
        rrule?.endBase != null
      ) {
        const timeZone = getCalendarTimeZone()
        start = instantToWallClockDate(new Date(rrule.startBase * 1000), timeZone)
        end = instantToWallClockDate(new Date(rrule.endBase * 1000), timeZone)
      }

      try {
        await modal.openModal(
          CalendarEditEventPopup,
          {
            options: {
              mode: 'edit',
              calendars: options.calendars,
              selectedCalendarId: extended.calendarId,
              start,
              end,
              allDay: options.event.allDay,
              id: extended.id,
              uid: extended.uid,
              recurrenceId:
                extended.recurrenceId == null || extended.recurrenceId === ''
                  ? null
                  : String(extended.recurrenceId),
              subject: extended.subject,
              location: extended.location,
              description: extended.description,
              alarms: extended.alarms,
              rrule,
              excluded: extended.excluded,
              attendees: parseCalendarAttendees(extended.attendees),
              owner: extended.owner,
              organizer: extended.organizer,
              appointment: extended.appointment,
              type: extended.type,
              status: extended.status,
              isPrivate: extended.isPrivate,
              allEvents,
              viewOnly,
              onAttendeeDecline: options.onAttendeeDecline,
              onSave: options.onSave,
              onDelete: options.onDelete,
            } satisfies OpenCalendarEventPopupOptions,
          },
          {
            rootClass: 'popup calendar_popup calendar_event',
            panelClass: 'calendar_event_shell',
            closeOnBackdropClick: false,
            closeOnEscape: true,
          },
        ).promise
      } catch (error) {
        if (error instanceof ModalDismissedError) {
          return
        }

        throw error
      }
    }

    if (isRecurringCalendarEvent(extended) && calendar && !calendar.subscribed && !viewOnly) {
      if (extended.excluded || viewOnly) {
        await openPopup(CALENDAR_EDIT_RECURRENCE.OnlyThisInstance)
      } else {
        const choice = await askRecurrenceEdit(extended.type === 'VTODO')
        await openPopup(choice)
      }
    } else {
      await openPopup(CALENDAR_EDIT_RECURRENCE.AllEvents)
    }
  }

  return {
    openCreateEventPopup,
    openEditEventPopup,
    askRecurrenceEdit,
  }
}
