import type { CalendarApi, DateSelectArg, DatesSetArg, EventClickArg, EventDropArg, EventInput } from '@fullcalendar/core'
import type { EventResizeDoneArg } from '@fullcalendar/interaction'
import { format } from 'date-fns'
import { computed, reactive, ref, shallowRef, watch } from 'vue'
import { useQueryClient } from '@tanstack/vue-query'

import { useSettingsStore } from '@/commons/store'
import { getDatepickerLocale } from '@/commons/utils/dateFormat'
import { is24HourTimeFormat } from '@/commons/utils/timeFormat'
import { t } from '@/commons/i18n/i18n'

import {
  CALENDAR_DEFAULT_TAB,
  type CalendarDefaultTabValue,
} from '../types/calendarSettings'
import {
  CALENDAR_LEGACY_VIEW,
  CALENDAR_VIEW,
  type CalendarEventApiEntry,
  type CalendarGridEvent,
  type CalendarLegacyViewType,
  type CalendarListItem,
  type CalendarViewType,
} from '../types/calendar'
import {
  CALENDAR_EDIT_RECURRENCE,
  type CalendarEditRecurrenceValue,
  type CalendarEventFormData,
} from '../types/calendarEnums'
import { parseCalendarModuleConfig } from '../types/calendarModuleConfig'
import { useCreateCalendarEventMutation } from '../queries/createEvent.mutation'
import { useDeleteCalendarEventMutation } from '../queries/deleteEvent.mutation'
import { fetchCalendarEvents } from '../queries/getEvents.query'
import { useGetCalendarsQuery } from '../queries/getCalendars.query'
import { fetchCalendarTasks } from '../queries/getTasks.query'
import { useUpdateCalendarEventMutation } from '../queries/updateEvent.mutation'
import {
  collectBusyDates,
  eventOverlapsRange,
  getUserPublicId,
  parseCalendarAttendees,
  parseCalendarGridEvent,
} from '../utils/parseCalendar'
import { buildCalendarEventApiParams } from '../utils/calendarEventParams'
import {
  addEventToEventsMap,
  applyServerEventsToEventsMap,
  buildOptimisticGridEvent,
  cloneEventsMap,
  type CreateEventResult,
  type UpdateEventResult,
  removeEventForUpdateFromEventsMap,
  removeEventFromEventsMap,
  replaceOptimisticEventInEventsMap,
} from '../utils/calendarEventsOptimistic'
import { updateCalendarSyncTokenInCalendarsQuery } from '../utils/calendarCalendarsCache'
import { setCalendarActiveInStorage } from '../utils/calendarStorage'
import { pickCurrentCalendar } from '../utils/calendarList'
import { parseCalendarRrule, isRecurringCalendarEvent } from '../utils/calendarRrule'
import { useCalendarSettings } from './useCalendarSettings'
import { useCalendarEventPopup } from './useCalendarEventPopup'
import { useCalendarCalendarPopups } from './useCalendarCalendarPopups'

function resolveDefaultView(defaultTab: CalendarDefaultTabValue): CalendarViewType {
  switch (defaultTab) {
    case CALENDAR_DEFAULT_TAB.Day:
      return CALENDAR_VIEW.Day
    case CALENDAR_DEFAULT_TAB.Week:
      return CALENDAR_VIEW.Week
    case CALENDAR_DEFAULT_TAB.Month:
    default:
      return CALENDAR_VIEW.Month
  }
}

function toUnixSeconds(date: Date): number {
  return Math.floor(date.getTime() / 1000)
}

function expandLoadedRange(
  loadedStart: number,
  loadedEnd: number,
  viewStart: number,
  viewEnd: number,
): { start: number; end: number; needsReload: boolean } {
  if (loadedStart === 0 && loadedEnd === 0) {
    return { start: viewStart, end: viewEnd, needsReload: true }
  }

  if (viewStart < loadedStart && viewEnd > loadedEnd) {
    return { start: viewStart, end: viewEnd, needsReload: true }
  }

  if (viewStart < loadedStart) {
    return { start: viewStart, end: loadedStart, needsReload: true }
  }

  if (viewEnd > loadedEnd) {
    return { start: loadedEnd, end: viewEnd, needsReload: true }
  }

  return { start: loadedStart, end: loadedEnd, needsReload: false }
}

export function useCalendarScreen() {
  const settingsStore = useSettingsStore()
  const queryClient = useQueryClient()
  const { settings: calendarSettings } = useCalendarSettings()
  const moduleConfig = computed(() => parseCalendarModuleConfig())
  const eventPopup = useCalendarEventPopup()
  const calendarsQuery = useGetCalendarsQuery()
  const createCalendarEventMutation = useCreateCalendarEventMutation()
  const updateCalendarEventMutation = useUpdateCalendarEventMutation()
  const deleteCalendarEventMutation = useDeleteCalendarEventMutation()

  const activeOverrides = ref<Record<string, boolean>>({})
  const currentCalendarId = ref<string | null>(null)
  const calendars = computed(() => {
    const data = calendarsQuery.data.value

    if (!data) {
      return []
    }

    return data.calendars.map((calendar) => ({
      ...calendar,
      active: activeOverrides.value[calendar.id] ?? calendar.active,
    }))
  })
  const eventsByCalendarId = ref<Record<string, CalendarGridEvent[]>>({})
  const calendarApi = shallowRef<CalendarApi | null>(null)

  function resolveCurrentCalendar(pickedCalendarId: string | null = null): CalendarListItem | null {
    const resolved = pickCurrentCalendar(
      calendars.value,
      currentCalendarId.value,
      pickedCalendarId,
    )
    currentCalendarId.value = resolved?.id ?? null
    return resolved
  }

  const isRefreshing = ref(false)
  const isGridReady = ref(false)
  const loaded = ref(false)
  const needsCalendarReload = ref(true)

  const loadedRangeStart = ref(0)
  const loadedRangeEnd = ref(0)
  const viewRangeStart = ref(0)
  const viewRangeEnd = ref(0)

  const selectedView = ref<CalendarViewType>(
    resolveDefaultView(calendarSettings.value.defaultTab),
  )
  const legacyView = computed<CalendarLegacyViewType>(
    () => CALENDAR_LEGACY_VIEW[selectedView.value],
  )
  const dateTitle = ref('')
  const currentDate = ref<Date>(new Date())
  const showWeekdayHeader = computed(() => selectedView.value === CALENDAR_VIEW.Month)

  const ownCalendars = computed(() => calendars.value.filter((calendar) => !calendar.isShared))
  const sharedCalendars = computed(
    () => calendars.value.filter((calendar) => calendar.isShared && !calendar.isSharedToAll),
  )
  const sharedToAllCalendars = computed(
    () => calendars.value.filter((calendar) => calendar.isShared && calendar.isSharedToAll),
  )

  const activeCalendars = computed(() => calendars.value.filter((calendar) => calendar.active))

  const gridEvents = computed<EventInput[]>(() => {
    const rangeStart = viewRangeStart.value
    const rangeEnd = viewRangeEnd.value
    const merged: CalendarGridEvent[] = []

    for (const calendar of activeCalendars.value) {
      const calendarEvents = eventsByCalendarId.value[calendar.id] ?? []

      for (const event of calendarEvents) {
        if (rangeStart === 0 || rangeEnd === 0 || eventOverlapsRange(event, rangeStart, rangeEnd)) {
          merged.push(event)
        }
      }
    }

    return merged
  })

  // Legacy collectBusyDays uses calendars.getEvents() (all loaded events), not the
  // current view slice — otherwise other-month datepicker cells never get day_with_events.
  const busyDates = computed(() => {
    const events: CalendarGridEvent[] = []

    for (const calendar of activeCalendars.value) {
      events.push(...(eventsByCalendarId.value[calendar.id] ?? []))
    }

    return collectBusyDates(events)
  })

  const localeCode = computed(() => {
    const language = settingsStore.getString('Core.Language', 'English')
    const localeMap: Record<string, string> = {
      English: 'en',
      Russian: 'ru',
      German: 'de',
      French: 'fr',
      Spanish: 'es',
      Italian: 'it',
      Ukrainian: 'uk',
      Polish: 'pl',
      Dutch: 'nl',
      Portuguese: 'pt',
      'Portuguese-Brazil': 'pt-br',
      Japanese: 'ja',
      Chinese: 'zh-cn',
      'Chinese-Simplified': 'zh-cn',
      'Chinese-Traditional': 'zh-tw',
      Arabic: 'ar',
      Hebrew: 'he',
      Turkish: 'tr',
      Korean: 'ko',
    }

    return localeMap[language] ?? 'en'
  })

  function updateDateTitle(
    start: Date,
    end: Date,
    viewType: CalendarViewType,
    anchorDate: Date,
  ): void {
    const locale = getDatepickerLocale(settingsStore.getString('Core.Language', 'English'))

    switch (viewType) {
      case CALENDAR_VIEW.Day:
        dateTitle.value = format(start, 'MMMM d, yyyy', { locale })
        break
      case CALENDAR_VIEW.Week: {
        const weekEnd = new Date(end)
        weekEnd.setDate(weekEnd.getDate() - 1)
        dateTitle.value = `${format(start, 'MMMM d, yyyy', { locale })} - ${format(weekEnd, 'MMMM d, yyyy', { locale })}`
        break
      }
      case CALENDAR_VIEW.Month:
      case CALENDAR_VIEW.List:
      default:
        dateTitle.value = format(anchorDate, 'MMMM yyyy', { locale })
        break
    }
  }

  function mergeEventsForCalendar(
    calendarId: string,
    incoming: CalendarEventApiEntry[],
    rangeStart: number,
    rangeEnd: number,
    eventType: string,
  ): void {
    const calendar = calendars.value.find((entry) => entry.id === calendarId)

    if (!calendar) {
      return
    }

    const userPublicId = getUserPublicId()
    const existing = eventsByCalendarId.value[calendarId] ?? []
    const incomingIds = new Set<string>()

    const updated = [...existing]

    for (const rawEvent of incoming) {
      if (rawEvent.calendarId !== calendarId) {
        continue
      }

      incomingIds.add(rawEvent.id)
      const parsed = parseCalendarGridEvent(rawEvent, calendar, userPublicId)
      const existingIndex = updated.findIndex((entry) => entry.id === parsed.id)

      if (existingIndex >= 0) {
        updated[existingIndex] = parsed
      } else {
        updated.push(parsed)
      }
    }

    const filtered = updated.filter((event) => {
      if (incomingIds.has(event.id)) {
        return true
      }

      if (event.extendedProps.type !== eventType) {
        return true
      }

      return !eventOverlapsRange(event, rangeStart, rangeEnd)
    })

    eventsByCalendarId.value = {
      ...eventsByCalendarId.value,
      [calendarId]: filtered,
    }
  }

  async function requestEvents(calendarIds: string[], rangeStart: number, rangeEnd: number): Promise<void> {
    if (calendarIds.length === 0) {
      return
    }

    const eventsRaw = await fetchCalendarEvents(queryClient, {
      calendarIds,
      start: rangeStart,
      end: rangeEnd,
    })

    for (const calendarId of calendarIds) {
      const calendarEvents = (eventsRaw as CalendarEventApiEntry[]).filter(
        (entry) => entry.calendarId === calendarId,
      )
      mergeEventsForCalendar(calendarId, calendarEvents, rangeStart, rangeEnd, 'VEVENT')
    }

    if (moduleConfig.value.showTasksInCalendars && moduleConfig.value.allowTasks) {
      const tasksRaw = await fetchCalendarTasks(queryClient, {
        calendarIds,
        start: rangeStart,
        end: rangeEnd,
      })

      for (const calendarId of calendarIds) {
        const calendarTasks = (tasksRaw as CalendarEventApiEntry[]).filter(
          (entry) => entry.calendarId === calendarId,
        )
        mergeEventsForCalendar(calendarId, calendarTasks, rangeStart, rangeEnd, 'VTODO')
      }
    }
  }

  async function reloadCalendars(): Promise<void> {
    isRefreshing.value = true

    try {
      const previousById = new Map(calendars.value.map((calendar) => [calendar.id, calendar]))
      await calendarsQuery.refetch()
      const response = calendarsQuery.data.value

      if (!response) {
        return
      }

      const nextOverrides = { ...activeOverrides.value }
      const calendarsToFetch: string[] = []

      for (const calendar of response.calendars) {
        const previous = previousById.get(calendar.id)
        nextOverrides[calendar.id] = previous?.active ?? calendar.active

        const shouldFetch =
          needsCalendarReload.value ||
          !previous ||
          previous.syncToken !== calendar.syncToken ||
          calendar.isSharedToAll

        if (shouldFetch) {
          calendarsToFetch.push(calendar.id)
        }
      }

      activeOverrides.value = nextOverrides
      needsCalendarReload.value = false
      loaded.value = true

      const rangeStart = loadedRangeStart.value
      const rangeEnd = loadedRangeEnd.value

      if (rangeStart > 0 && rangeEnd > 0) {
        await requestEvents(calendarsToFetch, rangeStart, rangeEnd)
      }
    } finally {
      isRefreshing.value = false
    }
  }

  function registerCalendarApi(api: CalendarApi | null): void {
    calendarApi.value = api
    isGridReady.value = api != null
  }

  function onDatesSet(arg: DatesSetArg): void {
    const viewStart = toUnixSeconds(arg.start)
    let viewEnd = toUnixSeconds(arg.end)

    if (selectedView.value === CALENDAR_VIEW.Day) {
      viewEnd += 24 * 60 * 60
    }

    viewRangeStart.value = viewStart
    viewRangeEnd.value = viewEnd
    selectedView.value = arg.view.type as CalendarViewType
    currentDate.value = arg.view.calendar.getDate()
    updateDateTitle(arg.start, arg.end, selectedView.value, currentDate.value)

    const expanded = expandLoadedRange(
      loadedRangeStart.value,
      loadedRangeEnd.value,
      viewStart,
      viewEnd,
    )

    if (expanded.needsReload) {
      // Legacy getTimeLimits keeps a cumulative [startDateTime, endDateTime] and sets
      // needsToReload so GetEvents runs for every calendar over that full window.
      // expandLoadedRange().start/end is only the *new slice* — must not replace the
      // cumulative bounds, or month/week navigation fetches a day-sized hole and skips
      // calendars whose syncToken did not change.
      if (loadedRangeStart.value === 0 && loadedRangeEnd.value === 0) {
        loadedRangeStart.value = viewStart
        loadedRangeEnd.value = viewEnd
      } else {
        loadedRangeStart.value = Math.min(loadedRangeStart.value, viewStart)
        loadedRangeEnd.value = Math.max(loadedRangeEnd.value, viewEnd)
      }

      needsCalendarReload.value = true
      void reloadCalendars()
    }
  }

  function changeView(view: CalendarViewType): void {
    selectedView.value = view
    calendarApi.value?.changeView(view)
  }

  function displayToday(): void {
    calendarApi.value?.today()
  }

  function displayPrev(): void {
    calendarApi.value?.prev()
  }

  function displayNext(): void {
    calendarApi.value?.next()
  }

  function goToDate(date: Date): void {
    calendarApi.value?.gotoDate(date)
  }

  function toggleCalendarActive(calendar: CalendarListItem): void {
    const current = calendars.value.find((entry) => entry.id === calendar.id)
    const nextActive = !(current?.active ?? calendar.active)
    activeOverrides.value = {
      ...activeOverrides.value,
      [calendar.id]: nextActive,
    }
    setCalendarActiveInStorage(calendar.id, nextActive)

    // Legacy: on active change, pickCurrentCalendar(activated ? calendar : defaultCal)
    const defaultCalendar = calendars.value.find((entry) => entry.isDefault)
    resolveCurrentCalendar(nextActive ? calendar.id : (defaultCalendar?.id ?? null))
  }

  function setCalendarActive(calendarId: string, active: boolean): void {
    const calendar = calendars.value.find((entry) => entry.id === calendarId)

    if (!calendar || calendar.active === active) {
      return
    }

    activeOverrides.value = {
      ...activeOverrides.value,
      [calendarId]: active,
    }
    setCalendarActiveInStorage(calendar.id, active)

    const defaultCalendar = calendars.value.find((entry) => entry.isDefault)
    resolveCurrentCalendar(active ? calendarId : (defaultCalendar?.id ?? null))
  }

  function getViewRangeUnix(): { start: number; end: number } {
    return {
      start: viewRangeStart.value,
      end: viewRangeEnd.value,
    }
  }

  function persistEventCreate(data: CalendarEventFormData): void {
    const calendarId = data.newCalendarId || data.calendarId
    const calendar = calendars.value.find((entry) => entry.id === calendarId)

    if (!calendar) {
      return
    }

    const optimisticId = `optimistic-${crypto.randomUUID()}`
    const userPublicId = getUserPublicId()
    const optimisticEvent = buildOptimisticGridEvent(optimisticId, data, calendar, userPublicId)

    eventsByCalendarId.value = addEventToEventsMap(
      eventsByCalendarId.value,
      calendarId,
      optimisticEvent,
    )

    const range = getViewRangeUnix()
    const params = buildCalendarEventApiParams(data, {
      selectStart: range.start,
      selectEnd: range.end,
    })

    createCalendarEventMutation.mutate(params, {
      onError: () => {
        eventsByCalendarId.value = removeEventFromEventsMap(
          eventsByCalendarId.value,
          calendarId,
          optimisticId,
        )
      },
      onSuccess: (result) => {
        const created = result as CreateEventResult
        const createdEvents = Array.isArray(created.Events) ? created.Events : []

        eventsByCalendarId.value = replaceOptimisticEventInEventsMap(
          eventsByCalendarId.value,
          calendarId,
          optimisticId,
          createdEvents,
          calendar,
          userPublicId,
        )

        if (created.SyncToken) {
          updateCalendarSyncTokenInCalendarsQuery(queryClient, calendarId, created.SyncToken)
        }
      },
    })
  }

  async function persistEventUpdate(data: CalendarEventFormData): Promise<void> {
    const targetCalendarId = data.newCalendarId || data.calendarId
    const targetCalendar = calendars.value.find((entry) => entry.id === targetCalendarId)
    const eventId = data.id

    if (!targetCalendar || eventId == null || eventId === '') {
      return
    }

    const previousEvents = cloneEventsMap(eventsByCalendarId.value)
    const userPublicId = getUserPublicId()
    const optimisticEvent = buildOptimisticGridEvent(eventId, data, targetCalendar, userPublicId)

    let nextEvents = removeEventForUpdateFromEventsMap(eventsByCalendarId.value, data)
    nextEvents = addEventToEventsMap(nextEvents, targetCalendarId, optimisticEvent)
    eventsByCalendarId.value = nextEvents

    if (!targetCalendar.active) {
      setCalendarActive(targetCalendarId, true)
    }

    const range = getViewRangeUnix()
    const params = buildCalendarEventApiParams(data, {
      selectStart: range.start,
      selectEnd: range.end,
    })

    await updateCalendarEventMutation.mutateAsync(params, {
      onError: () => {
        eventsByCalendarId.value = previousEvents
      },
      onSuccess: (result) => {
        const updated = result as UpdateEventResult
        const updatedEvents = Array.isArray(updated.Events) ? updated.Events : []

        let map = removeEventForUpdateFromEventsMap(eventsByCalendarId.value, data)
        map = removeEventFromEventsMap(map, targetCalendarId, eventId)
        map = applyServerEventsToEventsMap(
          map,
          targetCalendarId,
          updatedEvents,
          targetCalendar,
          userPublicId,
        )
        eventsByCalendarId.value = map

        if (updated.SyncToken) {
          updateCalendarSyncTokenInCalendarsQuery(queryClient, targetCalendarId, updated.SyncToken)
        }
      },
    })
  }

  async function persistEvent(
    method: 'create' | 'update' | 'delete',
    data: CalendarEventFormData,
  ): Promise<void> {
    if (method === 'create') {
      persistEventCreate(data)
      return
    }

    if (method === 'update') {
      void persistEventUpdate(data).catch(() => {})
      return
    }

    const range = getViewRangeUnix()
    const params = buildCalendarEventApiParams(data, {
      selectStart: range.start,
      selectEnd: range.end,
    })

    await deleteCalendarEventMutation.mutateAsync(params)

    needsCalendarReload.value = true
    await reloadCalendars()
  }

  function gridEventToFormData(event: CalendarGridEvent): CalendarEventFormData {
    const extended = event.extendedProps

    return {
      calendarId: extended.calendarId,
      newCalendarId: extended.calendarId,
      id: extended.id,
      uid: extended.uid,
      recurrenceId:
        extended.recurrenceId == null || extended.recurrenceId === ''
          ? null
          : String(extended.recurrenceId),
      allEvents: CALENDAR_EDIT_RECURRENCE.AllEvents,
      subject: extended.subject ?? event.title,
      allDay: event.allDay,
      location: extended.location ?? '',
      description: extended.description ?? '',
      alarms: Array.isArray(extended.alarms) ? [...extended.alarms] : [],
      attendees: parseCalendarAttendees(extended.attendees),
      owner: extended.owner ?? '',
      organizer: extended.organizer ?? '',
      modified: true,
      type: extended.type ?? 'VEVENT',
      status: extended.status === true,
      withDate: true,
      isPrivate: extended.isPrivate === true,
      excluded: extended.excluded === true,
      appointment: extended.appointment === true,
      start: new Date(event.start),
      end: new Date(event.end),
      rrule: parseCalendarRrule(extended.rrule),
    }
  }

  function roundToNextHalfHour(date: Date): Date {
    const next = new Date(date)
    const minutes = next.getMinutes()

    if (minutes > 30) {
      next.setHours(next.getHours() + 1)
      next.setMinutes(0)
    } else {
      next.setMinutes(30)
    }

    next.setSeconds(0)
    next.setMilliseconds(0)
    return next
  }

  async function openCreateEvent(options?: {
    start?: Date
    end?: Date
    allDay?: boolean
    calendar?: CalendarListItem | null
  }): Promise<void> {
    const selected =
      options?.calendar ?? resolveCurrentCalendar(options?.calendar?.id ?? null)
    const start = options?.start ?? roundToNextHalfHour(new Date())
    const end = options?.end ?? new Date(start.getTime() + 30 * 60 * 1000)

    await eventPopup.openCreateEventPopup({
      calendars: calendars.value,
      selectedCalendar: selected,
      start,
      end,
      allDay: options?.allDay,
      onSave: (data) => persistEvent('create', data),
    })
  }

  async function openEditEvent(event: CalendarGridEvent): Promise<void> {
    await eventPopup.openEditEventPopup({
      calendars: calendars.value,
      event,
      onSave: (data) => persistEvent('update', data),
      onDelete: (data) => persistEvent('delete', data),
      onAttendeeDecline: async () => {
        needsCalendarReload.value = true
        await reloadCalendars()
      },
    })
  }

  async function handleEventClick(event: CalendarGridEvent): Promise<void> {
    await openEditEvent(event)
  }

  async function handleSelectRange(arg: DateSelectArg): Promise<void> {
    const allDay = arg.allDay
    const start = arg.start
    const end = arg.end

    await openCreateEvent({
      start,
      end,
      allDay,
      calendar: resolveCurrentCalendar(),
    })
  }

  function findGridEvent(eventId: string): CalendarGridEvent | null {
    for (const calendar of activeCalendars.value) {
      const events = eventsByCalendarId.value[calendar.id] ?? []
      const found = events.find((event) => event.id === eventId)

      if (found) {
        return found
      }
    }

    return null
  }

  function findEvent(calendarId: string, eventId: string): CalendarGridEvent | null {
    const events = eventsByCalendarId.value[calendarId] ?? []

    return events.find((event) => event.id === eventId) ?? null
  }

  async function resolveRecurrenceEditChoice(
    data: CalendarEventFormData,
    gridEvent: CalendarGridEvent,
  ): Promise<CalendarEditRecurrenceValue> {
    const extended = gridEvent.extendedProps

    if (!isRecurringCalendarEvent(extended)) {
      return CALENDAR_EDIT_RECURRENCE.AllEvents
    }

    const calendar = calendars.value.find((entry) => entry.id === extended.calendarId)

    if (!calendar || calendar.subscribed) {
      return CALENDAR_EDIT_RECURRENCE.AllEvents
    }

    if (extended.excluded) {
      return CALENDAR_EDIT_RECURRENCE.OnlyThisInstance
    }

    return eventPopup.askRecurrenceEdit(data.type === 'VTODO')
  }

  async function applyEventMoveOrResize(
    arg: EventDropArg | EventResizeDoneArg,
    gridEvent: CalendarGridEvent,
  ): Promise<void> {
    const data = gridEventToFormData({
      ...gridEvent,
      start: arg.event.startStr,
      end: arg.event.endStr ?? arg.event.startStr,
      allDay: arg.event.allDay,
    })

    const recurrenceChoice = await resolveRecurrenceEditChoice(data, gridEvent)

    if (recurrenceChoice === CALENDAR_EDIT_RECURRENCE.None) {
      arg.revert()
      return
    }

    data.allEvents = recurrenceChoice

    try {
      await persistEventUpdate(data)
    } catch {
      arg.revert()
    }
  }

  async function handleEventDrop(arg: EventDropArg): Promise<void> {
    const gridEvent = findGridEvent(arg.event.id)

    if (!gridEvent) {
      arg.revert()
      return
    }

    await applyEventMoveOrResize(arg, gridEvent)
  }

  async function handleEventResize(arg: EventResizeDoneArg): Promise<void> {
    const gridEvent = findGridEvent(arg.event.id)

    if (!gridEvent) {
      arg.revert()
      return
    }

    await applyEventMoveOrResize(arg, gridEvent)
  }

  async function toggleTaskStatus(event: CalendarGridEvent): Promise<void> {
    const data = gridEventToFormData(event)
    data.status = !data.status
    data.modified = true

    const recurrenceChoice = await resolveRecurrenceEditChoice(data, event)

    if (recurrenceChoice === CALENDAR_EDIT_RECURRENCE.None) {
      return
    }

    data.allEvents = recurrenceChoice

    await persistEvent('update', data)
  }

  function getEventById(eventId: string): CalendarGridEvent | null {
    return findGridEvent(eventId)
  }

  watch(
    calendars,
    (nextCalendars) => {
      const nextOverrides = { ...activeOverrides.value }
      let changed = false

      for (const calendar of nextCalendars) {
        if (calendar.id.startsWith('optimistic-') && nextOverrides[calendar.id] !== true) {
          nextOverrides[calendar.id] = true
          changed = true
        }
      }

      if (changed) {
        activeOverrides.value = nextOverrides
      }

      resolveCurrentCalendar()
    },
    { deep: true },
  )

  const calendarPopups = useCalendarCalendarPopups({
    calendars: () => calendars.value,
    reloadCalendars,
  })

  function resizeGrid(): void {
    calendarApi.value?.updateSize()
  }

  watch(
    () =>
      calendars.value
        .filter((calendar) => !calendar.id.startsWith('optimistic-'))
        .map((calendar) => calendar.id),
    (calendarIds, previousCalendarIds) => {
      if (!previousCalendarIds || loadedRangeStart.value <= 0 || loadedRangeEnd.value <= 0) {
        return
      }

      const previousIds = new Set(previousCalendarIds)
      const newCalendarIds = calendarIds.filter((calendarId) => !previousIds.has(calendarId))

      if (newCalendarIds.length > 0) {
        void requestEvents(newCalendarIds, loadedRangeStart.value, loadedRangeEnd.value)
      }
    },
  )

  watch(
    () => [
      calendarSettings.value.weekStartsOn,
      calendarSettings.value.showWeekNumbers,
      calendarSettings.value.highlightWorkingDays,
      calendarSettings.value.highlightWorkingHours,
      calendarSettings.value.workdayStarts,
      calendarSettings.value.workdayEnds,
      settingsStore.getString('Core.Language', 'English'),
      is24HourTimeFormat(),
    ],
    () => {
      needsCalendarReload.value = true
      void reloadCalendars()
    },
  )

  // Legacy CalendarView: UserSettings.timezone.subscribe → clear range, needsToReload, getCalendars()
  watch(
    () => settingsStore.getString('Core.Timezone', ''),
    () => {
      loadedRangeStart.value = 0
      loadedRangeEnd.value = 0
      needsCalendarReload.value = true
      // Legacy bTimezoneChanged forces every event update; drop local cache so merge starts clean.
      eventsByCalendarId.value = {}

      // GetEvents/GetTasks keys omit timezone; default 10m staleTime would reuse pre-TZ payloads.
      queryClient.removeQueries({ queryKey: ['Calendar', 'GetEvents'] })
      queryClient.removeQueries({ queryKey: ['Calendar', 'GetTasks'] })

      // Re-seed from the current view (legacy getTimeLimits when start/end are both 0).
      if (viewRangeStart.value > 0 && viewRangeEnd.value > 0) {
        loadedRangeStart.value = viewRangeStart.value
        loadedRangeEnd.value = viewRangeEnd.value
      }

      void reloadCalendars()
    },
  )

  return reactive({
    calendars,
    ownCalendars,
    sharedCalendars,
    sharedToAllCalendars,
    activeCalendars,
    gridEvents,
    busyDates,
    calendarSettings,
    moduleConfig,
    calendarApi,
    isRefreshing,
    isGridReady,
    loaded,
    selectedView,
    legacyView,
    dateTitle,
    currentDate,
    showWeekdayHeader,
    localeCode,
    readOnly: false,
    registerCalendarApi,
    onDatesSet,
    changeView,
    displayToday,
    displayPrev,
    displayNext,
    goToDate,
    toggleCalendarActive,
    setCalendarActive,
    reloadCalendars,
    resizeGrid,
    openCreateEvent,
    openEditEvent,
    handleEventClick,
    handleSelectRange,
    handleEventDrop,
    handleEventResize,
    toggleTaskStatus,
    getEventById,
    findEvent,
    calendarPopups,
    allDayText: computed(() => t('CALENDARWEBCLIENT/LABEL_ALL_DAY')),
  })
}

export type CalendarScreenContext = ReturnType<typeof useCalendarScreen>
