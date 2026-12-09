import type { CalendarApi, DatesSetArg, EventInput } from '@fullcalendar/core'
import { format } from 'date-fns'
import { computed, reactive, ref, shallowRef, watch } from 'vue'
import { useQueryClient } from '@tanstack/vue-query'

import { showError } from '@/commons/composables/useReportPanel'
import { t } from '@/commons/i18n/i18n'
import { useAppHeaderStore } from '@/commons/store/appHeader.store'
import { useSettingsStore } from '@/commons/store'
import { isLoggedIn } from '@/commons/utils/auth'
import { getAppEntry, isPublicCalendarEntry } from '@/commons/utils/appEntry'
import { getDatepickerLocale } from '@/commons/utils/dateFormat'
import { is24HourTimeFormat } from '@/commons/utils/timeFormat'
import { buildModuleHash } from '@/commons/utils/appModules'

import {
  CALENDAR_DEFAULT_TAB,
  type CalendarDefaultTabValue,
} from '../types/calendarSettings'
import {
  CALENDAR_ACCESS,
  CALENDAR_LEGACY_VIEW,
  CALENDAR_VIEW,
  type CalendarEventApiEntry,
  type CalendarGridEvent,
  type CalendarLegacyViewType,
  type CalendarListItem,
  type CalendarViewType,
} from '../types/calendar'
import { parseCalendarModuleConfig } from '../types/calendarModuleConfig'
import { fetchCalendarEvents } from '../queries/getEvents.query'
import { useGetPublicCalendarQuery } from '../queries/getPublicCalendar.query'
import {
  collectBusyDates,
  eventOverlapsRange,
  getUserPublicId,
  parseCalendarGridEvent,
} from '../utils/parseCalendar'
import { useCalendarSettings } from './useCalendarSettings'
import { useCalendarEventPopup } from './useCalendarEventPopup'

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

function resolveDefaultTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || ''
  } catch {
    return ''
  }
}

function resolvePubHash(): string {
  const entry = getAppEntry()

  return entry.kind === 'public-calendar' ? entry.pubHash : ''
}

export function usePublicCalendarScreen() {
  const settingsStore = useSettingsStore()
  const queryClient = useQueryClient()
  const headerStore = useAppHeaderStore()
  const { settings: calendarSettings } = useCalendarSettings()
  const moduleConfig = computed(() => parseCalendarModuleConfig())
  const eventPopup = useCalendarEventPopup()
  const pubHash = resolvePubHash()
  const calendarsQuery = useGetPublicCalendarQuery(pubHash)

  const calendars = computed<CalendarListItem[]>(() => {
    const data = calendarsQuery.data.value

    if (!data) {
      return []
    }

    return data.calendars.map((calendar) => ({
      ...calendar,
      // Public feed is always read-only, even if the API reports Write for the owner.
      access: CALENDAR_ACCESS.Read,
      active: true,
    }))
  })

  const eventsByCalendarId = ref<Record<string, CalendarGridEvent[]>>({})
  const calendarApi = shallowRef<CalendarApi | null>(null)

  const isRefreshing = ref(false)
  const isGridReady = ref(false)
  const loaded = ref(false)
  const needsCalendarReload = ref(true)
  const notFoundReported = ref(false)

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

  const ownCalendars = computed(() => calendars.value)
  const sharedCalendars = computed(() => [] as CalendarListItem[])
  const sharedToAllCalendars = computed(() => [] as CalendarListItem[])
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

  // Legacy collectBusyDays uses all loaded calendar events, not the current view slice.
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

  function updatePublicHeader(calendarName: string): void {
    headerStore.registerItem({
      moduleId: 'calendar',
      type: 'link',
      linkText: calendarName,
      hash: isPublicCalendarEntry() ? '' : buildModuleHash('calendar'),
      className: 'calendar',
      allowChangeTitle: false,
    })

    if (calendarName !== '') {
      document.title = calendarName
    }
  }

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

      if (event.extendedProps.type !== 'VEVENT') {
        return true
      }

      return !eventOverlapsRange(event, rangeStart, rangeEnd)
    })

    eventsByCalendarId.value = {
      ...eventsByCalendarId.value,
      [calendarId]: filtered,
    }
  }

  async function requestEvents(rangeStart: number, rangeEnd: number): Promise<void> {
    if (pubHash === '' || calendars.value.length === 0) {
      return
    }

    const defaultTimeZone = !isLoggedIn() ? resolveDefaultTimeZone() : undefined
    const eventsRaw = await fetchCalendarEvents(queryClient, {
      calendarIds: [pubHash],
      start: rangeStart,
      end: rangeEnd,
      isPublic: true,
      defaultTimeZone: defaultTimeZone || undefined,
    })

    for (const calendar of calendars.value) {
      const calendarEvents = (eventsRaw as CalendarEventApiEntry[]).filter(
        (entry) => entry.calendarId === calendar.id,
      )
      mergeEventsForCalendar(calendar.id, calendarEvents, rangeStart, rangeEnd)
    }
  }

  async function reloadCalendars(): Promise<void> {
    if (pubHash === '') {
      return
    }

    isRefreshing.value = true

    try {
      await calendarsQuery.refetch()
      const response = calendarsQuery.data.value

      if (!response || response.calendars.length === 0) {
        loaded.value = true
        updatePublicHeader(t('CALENDARWEBCLIENT/INFO_NO_CALENDAR_FOUND'))

        if (!notFoundReported.value) {
          notFoundReported.value = true
          showError(t('CALENDARWEBCLIENT/INFO_NO_CALENDAR_FOUND'), true)
        }

        return
      }

      const calendar = response.calendars[0]
      updatePublicHeader(calendar?.name ?? '')
      needsCalendarReload.value = false
      loaded.value = true

      const rangeStart = loadedRangeStart.value
      const rangeEnd = loadedRangeEnd.value

      if (rangeStart > 0 && rangeEnd > 0) {
        await requestEvents(rangeStart, rangeEnd)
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
      // Same cumulative-range + needsToReload parity as useCalendarScreen.onDatesSet.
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

  function getEventById(eventId: string): CalendarGridEvent | null {
    return findGridEvent(eventId)
  }

  function findEvent(): CalendarGridEvent | null {
    return null
  }

  async function openEditEvent(event: CalendarGridEvent): Promise<void> {
    await eventPopup.openEditEventPopup({
      calendars: calendars.value,
      event,
      viewOnly: true,
      onSave: async () => undefined,
    })
  }

  async function handleEventClick(event: CalendarGridEvent): Promise<void> {
    await openEditEvent(event)
  }

  async function handleSelectRange(): Promise<void> {
    // Public calendars are read-only.
  }

  async function handleEventDrop(): Promise<void> {
    // Public calendars are read-only.
  }

  async function handleEventResize(): Promise<void> {
    // Public calendars are read-only.
  }

  async function toggleTaskStatus(): Promise<void> {
    // Public calendars do not support tasks.
  }

  function toggleCalendarActive(): void {
    // Public calendars stay active.
  }

  function setCalendarActive(): void {
    // Public calendars stay active.
  }

  async function openCreateEvent(): Promise<void> {
    // Public calendars are read-only.
  }

  function resizeGrid(): void {
    calendarApi.value?.updateSize()
  }

  const calendarPopups = {
    openCreateCalendarPopup: async () => undefined,
    openEditCalendarPopup: async () => undefined,
    openShareCalendarPopup: async () => undefined,
    openGetLinkCalendarPopup: async () => undefined,
    openImportCalendarPopup: async () => undefined,
    openColorCalendarPopup: async () => undefined,
    openSubscribeCalendarPopup: async () => undefined,
    removeCalendar: async () => undefined,
    updateColor: async () => undefined,
  }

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

  updatePublicHeader('')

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
    readOnly: true as const,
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

export type PublicCalendarScreenContext = ReturnType<typeof usePublicCalendarScreen>
