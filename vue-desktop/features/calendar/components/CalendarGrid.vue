<script setup lang="ts">
import type { CalendarApi, DateSelectArg, EventClickArg, EventContentArg, EventDropArg } from '@fullcalendar/core'
import type { EventResizeDoneArg } from '@fullcalendar/interaction'
import dayGridPlugin from '@fullcalendar/daygrid'
import interactionPlugin from '@fullcalendar/interaction'
import listPlugin from '@fullcalendar/list'
import timeGridPlugin from '@fullcalendar/timegrid'
import FullCalendar from '@fullcalendar/vue3'
import { getISOWeek } from 'date-fns'
import { computed, nextTick, onMounted, ref, shallowRef, watch } from 'vue'

import { t } from '@/commons/i18n/i18n'
import { useSettingsStore } from '@/commons/store'
import { formatClientDate } from '@/commons/utils/dateFormat'
import { is24HourTimeFormat } from '@/commons/utils/timeFormat'
import { parseCalendarModuleConfig } from '@/features/calendar/types/calendarModuleConfig'
import type { CalendarGridEvent, CalendarViewType } from '@/features/calendar/types/calendar'

import { injectCalendarScreen } from '../composables/calendarScreenContext'
import { useCalendarDayChangeRebuild } from '../composables/useCalendarDayChangeRebuild'
import { resolveCalendarGridFirstDay } from '../utils/calendarWeek'
import CalendarWeekScrollbar from './CalendarWeekScrollbar.vue'

function formatTimeGridWeekNumber(marker: Date): string {
  // Legacy FC3: weekNumberTitle = LABEL_WEEK_SHORT + ' '  →  "W 32"
  return `${t('CALENDARWEBCLIENT/LABEL_WEEK_SHORT')} ${getISOWeek(marker)}`
}

/** Legacy FC3 `columnFormat: 'dddd D'` → "Monday 3" (Intl often yields "3 Monday"). */
function formatTimeGridDayHeader(marker: Date, locale: string): string {
  const weekday = marker.toLocaleDateString(locale, { weekday: 'long' })
  return `${weekday} ${marker.getDate()}`
}

const screen = injectCalendarScreen()
const settingsStore = useSettingsStore()
const gridRoot = ref<HTMLElement | null>(null)
const fullCalendarRef = ref<InstanceType<typeof FullCalendar> | null>(null)
const remountKey = ref(0)
const pendingInitialDate = ref<Date | null>(null)
const weekScroller = shallowRef<HTMLElement | null>(null)
let monthRowHeightSyncPending = false

const showWeekendsHighlight = computed(() => screen.calendarSettings.highlightWorkingDays)
const classicWeekdayClasses = ['fc-sun', 'fc-mon', 'fc-tue', 'fc-wed', 'fc-thu', 'fc-fri', 'fc-sat']

const calendarOptions = computed(() => {
  const { weekStartsOn, showWeekNumbers, workdayStarts, workdayEnds, highlightWorkingHours } =
    screen.calendarSettings
  const gridFirstDay = resolveCalendarGridFirstDay(weekStartsOn)
  const { addDescriptionToTitle } = parseCalendarModuleConfig()
  // Legacy FC3 `listDayFormat: Utils.getDateFormatForMoment(UserSettings.dateFormat())`
  // DateFormat lives on Core module appData (see CoreWebclient Settings.js), not CoreWebclient.
  const listDayDateFormat = settingsStore.getString('Core.DateFormat', 'DD/MM/YYYY')

  return {
    plugins: [dayGridPlugin, timeGridPlugin, listPlugin, interactionPlugin],
    initialView: screen.selectedView,
    ...(pendingInitialDate.value ? { initialDate: pendingInitialDate.value } : {}),
    headerToolbar: false as const,
    editable: screen.readOnly !== true,
    selectable: screen.readOnly !== true,
    selectMirror: screen.readOnly !== true,
    // Legacy FC3 `eventLimit: 10` counts the "+more" row toward the cap (9 events +
    // more link). FC6 `dayMaxEvents` does not — use `dayMaxEventRows` for parity.
    dayMaxEventRows: 10,
    firstDay: gridFirstDay,
    weekNumbers: showWeekNumbers && gridFirstDay === 1,
    weekNumberCalculation: 'ISO' as const,
    // Month cells: bare number — the "W" gutter is drawn in CSS (::before).
    // Day/week axis uses view-local weekNumberFormat (legacy weekNumberTitle).
    weekNumberFormat: { week: 'numeric' as const },
    // Legacy options set scrollTime to 08:00, but the custom scrollbar wraps the
    // time grid with `top: 0`, so day/week views actually open at midnight.
    scrollTime: '00:00:00',
    forceEventDuration: true,
    defaultTimedEventDuration: '00:00:01',
    nowIndicator: true,
    allDayText: screen.allDayText,
    locale: screen.localeCode,
    direction: settingsStore.getBool('CoreWebclient.IsRTL', false) ? ('rtl' as const) : ('ltr' as const),
    height: '100%',
    // Month: legacy FC3 keeps content weeks natural and expands empty weeks only.
    // FC6 expandRows stretches all weeks — we redistribute in syncMonthEmptyWeekHeights.
    expandRows: screen.selectedView !== 'dayGridMonth',
    stickyHeaderDates: true,
    events: screen.gridEvents,
    slotLabelFormat: {
      hour: 'numeric' as const,
      minute: '2-digit' as const,
      hour12: !is24HourTimeFormat(),
    },
    // Legacy FC3 `timeFormat: 'HH:mm'` — keep 2-digit hours so list time
    // column shrink-wrap matches (e.g. "08:00 - 09:00", not "8:00 - 9:00").
    eventTimeFormat: {
      hour: '2-digit' as const,
      minute: '2-digit' as const,
      hour12: !is24HourTimeFormat(),
    },
    views: {
      dayGridMonth: {
        viewClassNames: ['fc-month-view', 'fc-basic-view', 'fc-day-grid'],
        dayHeaderFormat: { weekday: 'long' as const },
        dayPopoverFormat: { weekday: 'long' as const, month: 'long' as const, day: 'numeric' as const },
        expandRows: false,
      },
      timeGridWeek: {
        viewClassNames: ['fc-agenda-view', 'fc-agendaWeek-view'],
        dayHeaderFormat: (arg: { date: { marker: Date } }) =>
          formatTimeGridDayHeader(arg.date.marker, screen.localeCode),
        weekNumberFormat: (arg: { date: { marker: Date } }) =>
          formatTimeGridWeekNumber(arg.date.marker),
      },
      timeGridDay: {
        viewClassNames: ['fc-agenda-view', 'fc-agendaDay-view'],
        dayHeaderFormat: (arg: { date: { marker: Date } }) =>
          formatTimeGridDayHeader(arg.date.marker, screen.localeCode),
        weekNumberFormat: (arg: { date: { marker: Date } }) =>
          formatTimeGridWeekNumber(arg.date.marker),
      },
      listMonth: {
        listDayFormat: (arg: { date: { marker: Date } }) =>
          formatClientDate(arg.date.marker, listDayDateFormat),
      },
    },
    displayEventEnd: true,
    eventDisplay: 'block' as const,
    dayHeaderClassNames: ({ date }: { date: Date }) => [
      'fc-day-header',
      'fc-widget-header',
      classicWeekdayClasses[date.getDay()] ?? '',
    ],
    dayCellClassNames: ({ date, isToday, isOther }: { date: Date; isToday: boolean; isOther: boolean }) => [
      'fc-day',
      'fc-widget-content',
      classicWeekdayClasses[date.getDay()] ?? '',
      ...(isToday ? ['fc-today'] : []),
      ...(isOther ? ['fc-other-month'] : []),
    ],
    dayCellDidMount: ({ el }: { el: HTMLElement }) => {
      // FullCalendar 6 combines the background and content cells into one table.
      // Keep the classic background selectors on the section containing those cells.
      el.closest('tbody')?.classList.add('fc-bg')
      el.querySelector('.fc-daygrid-day-number')?.classList.add('fc-day-number')
    },
    slotLabelClassNames: ['fc-axis', 'fc-widget-content'],
    slotLaneClassNames(arg: { date?: Date }) {
      if (!highlightWorkingHours || !arg.date) {
        return []
      }

      const hour = arg.date.getHours()

      if (hour < workdayStarts || hour >= workdayEnds) {
        return ['fc-non-working-time']
      }

      return []
    },
    datesSet: onDatesSet,
    eventsSet: onEventsSet,
    eventClick: onEventClick,
    eventDidMount: onEventDidMount,
    select: onSelectRange,
    eventDrop: onEventDrop,
    eventResize: onEventResize,
    eventContent: (arg: EventContentArg) => renderEventContent(arg, addDescriptionToTitle),
  }
})

function renderEventContent(arg: EventContentArg, addDescriptionToTitle: boolean) {
  if (!addDescriptionToTitle) {
    return true
  }

  const extended = arg.event.extendedProps as CalendarGridEvent['extendedProps']
  const subject = (extended.subject ?? '').replace(/[\n\r]/g, ' ').trim()
  const description = (extended.description ?? '').replace(/[\n\r]/g, ' ').trim()
  const location = (extended.location ?? '').replace(/[\n\r]/g, ' ').trim()

  return {
    html: `<span class="subject-title">${subject}</span> <span class="desc-title">${description}</span> <span class="loc-title">${location}</span>`,
  }
}

function findTaskTitleContainer(el: HTMLElement): HTMLElement | null {
  // Default FC6 rendering: .fc-event-title inside .fc-event-main-frame
  const defaultTitle =
    el.querySelector<HTMLElement>('.fc-event-title') ??
    el.querySelector<HTMLElement>('.fc-list-event-title')
  if (defaultTitle) {
    return defaultTitle
  }

  // Custom eventContent HTML (renderEventContent with addDescriptionToTitle=true):
  // the first span.subject-title inside .fc-event-main-frame
  const subjectTitle =
    el.querySelector<HTMLElement>('.fc-event-main-frame .subject-title')
  if (subjectTitle) {
    return subjectTitle
  }

  // Fallback: apply to the entire main-frame so text-decoration propagates
  const mainFrame = el.querySelector<HTMLElement>('.fc-event-main-frame')
  if (mainFrame && !mainFrame.querySelector('.custom_checkbox')) {
    return mainFrame
  }

  return null
}

function updateTaskCheckbox(label: HTMLLabelElement, completed: boolean): void {
  label.classList.toggle('checked', completed)
  if (label.control instanceof HTMLInputElement) {
    label.control.checked = completed
  }
  if (label.parentElement) {
    label.parentElement.style.textDecorationLine = completed ? 'line-through' : 'unset'
  }
}

function onEventsSet(): void {
  scheduleMonthRowHeightSync()

  // FullCalendar keeps existing event elements when its events option changes.
  void nextTick(() => {
    for (const label of gridRoot.value?.querySelectorAll<HTMLLabelElement>('[data-task-toggle]') ?? []) {
      const event = screen.getEventById(label.dataset.taskToggle ?? '')
      if (event) {
        updateTaskCheckbox(label, Boolean(event.extendedProps.status))
      }
    }
  })
}

function onEventDidMount(arg: {
  event: EventContentArg['event']
  el: HTMLElement
  view: { type: string }
}): void {
  // FC6 list dots paint via border-color; FC3 uses background-color. The CSS
  // variable on list rows is often the theme default, so copy the inline color.
  const listDot = arg.el.querySelector('.fc-list-event-dot')
  if (listDot instanceof HTMLElement) {
    const color = listDot.style.borderColor
    if (color) {
      listDot.style.setProperty('--fc-list-event-dot-color', color)
    }
  }

  const extended = arg.event.extendedProps as CalendarGridEvent['extendedProps']

  /**
   * Legacy FC3 `eventRender` searches for `.fc-content .fc-title`, which
   * does not exist in FC3 list views — checkboxes are silently absent there.
   * We mirror that: skip task checkboxes in list views for parity.
   */
  if (arg.view?.type?.startsWith('list') || screen.readOnly === true || extended.type !== 'VTODO') {
    return
  }

  const title = findTaskTitleContainer(arg.el)

  if (!title || title.querySelector('.custom_checkbox')) {
    return
  }

  // Legacy parity: status uses truthy check (not strict === true)
  const checkboxId = `task-${arg.event.id}`
  const label = document.createElement('label')
  label.className = 'custom_checkbox round'
  label.setAttribute('data-task-toggle', arg.event.id)
  label.innerHTML = `<span class="icon"></span><input type="checkbox" id="${checkboxId}">`

  title.prepend(label)
  updateTaskCheckbox(label, Boolean(extended.status))

  /*
   * Legacy parity: FC3 VTODO events with defaultTimedEventDuration:'00:00:01'
   * effectively show only the start time ("12:30"). FC6 shows the full range
   * ("12:30 - 13:00") — trim to start-only for task events in timegrid views.
   */
  const isTimegrid = arg.view?.type?.startsWith('timeGrid')
  if (isTimegrid) {
    const timeEl = arg.el.querySelector<HTMLElement>('.fc-event-time')
    if (timeEl) {
      const text = timeEl.textContent ?? ''
      const dashIndex = text.indexOf(' - ')
      if (dashIndex > 0) {
        timeEl.textContent = text.substring(0, dashIndex)
      }
    }
  }
}

function onEventClick(arg: EventClickArg): void {
  arg.jsEvent.preventDefault()

  const target = arg.jsEvent.target as HTMLElement

  if (target.closest('[data-task-toggle]')) {
    const gridEvent = screen.getEventById(arg.event.id)

    if (gridEvent) {
      void screen.toggleTaskStatus(gridEvent)
    }

    return
  }

  const gridEvent = screen.getEventById(arg.event.id)

  if (gridEvent) {
    void screen.handleEventClick(gridEvent)
  }
}

function onSelectRange(arg: DateSelectArg): void {
  arg.view.calendar.unselect()
  void screen.handleSelectRange(arg)
}

function onEventDrop(arg: EventDropArg): void {
  void screen.handleEventDrop(arg)
}

function onEventResize(arg: EventResizeDoneArg): void {
  void screen.handleEventResize(arg)
}

function getCalendarApi(): CalendarApi | null {
  return fullCalendarRef.value?.getApi() ?? null
}

function onDatesSet(...args: Parameters<typeof screen.onDatesSet>): void {
  screen.onDatesSet(...args)
  scheduleMonthRowHeightSync()
  void nextTick(() => {
    // FullCalendar can reuse the time grid when switching between Day and Week.
    const timeGrid = gridRoot.value?.querySelector('.fc-timegrid')
    timeGrid?.querySelectorAll('.fc-timegrid-axis').forEach((axis) => axis.classList.add('fc-axis'))
    timeGrid?.querySelector('.fc-timegrid-divider')?.classList.add('fc-divider')
    weekScroller.value = gridRoot.value?.querySelector(
      '.fc-timeGridWeek-view .fc-scrollgrid-section-liquid .fc-scroller',
    ) ?? null
  })
}

/**
 * FC3 month weeks use one content-skeleton <tr> per event level. Row height is
 * max(heights of events with rowspan===1); last-in-column events get rowspan>1
 * into empty levels below and do NOT inflate the row (they paint over that space).
 *
 * FC6 packs each day independently, so we (1) size each stack index from events
 * that are not last-in-column on a non-final level, then (2) give every harness
 * that level's height and let taller last-in-column chips overflow visibly —
 * the FC3 rowspan equivalent.
 */
function syncMonthWeekLevelHeights(): void {
  const api = getCalendarApi()

  if (!api || api.view.type !== 'dayGridMonth') {
    return
  }

  const rows = document.querySelectorAll(
    '.calendar-grid-root .fc-dayGridMonth-view .fc-scrollgrid-sync-table tbody tr',
  )

  for (const row of rows) {
    const stacks = [...row.querySelectorAll(':scope > td.fc-daygrid-day')].map((day) => {
      return [...day.querySelectorAll(':scope .fc-daygrid-day-events > .fc-daygrid-event-harness')].filter(
        (harness) => {
          const el = harness as HTMLElement

          if (el.classList.contains('fc-daygrid-event-harness-abs')) {
            return false
          }

          if (!el.querySelector('.fc-event')) {
            return false
          }

          const style = getComputedStyle(el)

          return style.display !== 'none' && style.visibility !== 'hidden'
        },
      ) as HTMLElement[]
    })

    for (const stack of stacks) {
      for (const harness of stack) {
        harness.style.minHeight = ''
        harness.style.height = ''
        harness.style.overflow = ''
      }
    }

    const levelCount = stacks.reduce((max, stack) => Math.max(max, stack.length), 0)
    const naturalHeights = stacks.map((stack) =>
      stack.map((harness) => harness.getBoundingClientRect().height),
    )

    for (let level = 0; level < levelCount; level += 1) {
      let levelHeight = 0
      const levelHarnesses: HTMLElement[] = []

      for (let dayIndex = 0; dayIndex < stacks.length; dayIndex += 1) {
        const stack = stacks[dayIndex]
        const harness = stack?.[level]

        if (!harness) {
          continue
        }

        levelHarnesses.push(harness)

        const natural = naturalHeights[dayIndex]?.[level] ?? 0
        const isLastInDay = level === (stack?.length ?? 0) - 1
        // FC3 rowspan>1: last event with empty levels below — ignore for row height.
        const spansEmptyLevelsBelow = isLastInDay && level < levelCount - 1

        if (!spansEmptyLevelsBelow) {
          levelHeight = Math.max(levelHeight, natural)
        }
      }

      if (levelHeight <= 0) {
        // Every chip at this level is a rowspan-style filler; still need a floor
        // so short peers align (use natural max).
        for (let dayIndex = 0; dayIndex < stacks.length; dayIndex += 1) {
          levelHeight = Math.max(levelHeight, naturalHeights[dayIndex]?.[level] ?? 0)
        }
      }

      if (levelHeight <= 0) {
        continue
      }

      for (const harness of levelHarnesses) {
        // Fixed harness box (= FC3 level row); taller events overflow like rowspan.
        harness.style.height = `${levelHeight}px`
        harness.style.minHeight = `${levelHeight}px`
        harness.style.overflow = 'visible'
      }
    }
  }
}

/**
 * Port of FullCalendar v3 `distributeHeight(els, available, shouldRedistribute=true)`.
 * Short weeks (natural < equal share) are flex; leftover is floored across them
 * (last gets remainder) → empty weeks become ≈70/70/71 while taller content weeks
 * stay natural even if they were classified as flex.
 */
function syncMonthEmptyWeekHeights(): void {
  const api = getCalendarApi()

  if (!api || api.view.type !== 'dayGridMonth') {
    return
  }

  const table = document.querySelector(
    '.calendar-grid-root .fc-dayGridMonth-view .fc-scrollgrid-sync-table',
  ) as HTMLElement | null
  const scroller = table?.closest('.fc-scroller') as HTMLElement | null

  if (!table || !scroller) {
    return
  }

  const rows = [...table.querySelectorAll(':scope > tbody > tr')] as HTMLElement[]
  // The month table starts below the scroller's top edge by a fractional pixel.
  // Round down the space below that offset so stretched rows don't create overflow.
  const available = Math.floor(
    scroller.getBoundingClientRect().bottom - table.getBoundingClientRect().top - scroller.scrollTop,
  )
  const rowCount = rows.length

  if (rowCount === 0 || available <= 0) {
    return
  }

  for (const row of rows) {
    row.style.height = ''
  }

  table.style.setProperty('height', 'auto', 'important')

  const naturals = rows.map((row) => row.getBoundingClientRect().height)
  const equalFloor = Math.floor(available / rowCount)
  const equalLast = Math.floor(available - equalFloor * (rowCount - 1))
  const flexIndexes: number[] = []
  let nonFlexHeight = 0

  naturals.forEach((natural, index) => {
    const minOuter = index === rowCount - 1 ? equalLast : equalFloor

    if (natural < minOuter) {
      flexIndexes.push(index)
    } else {
      nonFlexHeight += natural
    }
  })

  if (flexIndexes.length === 0) {
    return
  }

  const remaining = available - nonFlexHeight
  const flexFloor = Math.floor(remaining / flexIndexes.length)
  const flexLast = Math.floor(remaining - flexFloor * (flexIndexes.length - 1))

  flexIndexes.forEach((rowIndex, flexOffset) => {
    const minHeight = flexOffset === flexIndexes.length - 1 ? flexLast : flexFloor
    const natural = naturals[rowIndex] ?? 0
    const row = rows[rowIndex]

    if (row && natural < minHeight) {
      row.style.height = `${minHeight}px`
    }
  })
}

/**
 * Week-number mode sizes the header table as `calc(100% - gutter)` of its
 * scroller. Hiding the header scrollbar makes that scroller wider than the
 * body whenever the body has a classic scrollbar. Pad the header by that
 * width so both 100% boxes stay equal. Overlay scrollbars measure as 0.
 */
function syncMonthHeaderScrollbarGap(): void {
  const headerScroller = document.querySelector(
    '.calendar-grid-root .fc-dayGridMonth-view .fc-scrollgrid-section-header .fc-scroller',
  ) as HTMLElement | null
  const bodyScroller = document.querySelector(
    '.calendar-grid-root .fc-dayGridMonth-view .fc-scrollgrid-section-body .fc-scroller',
  ) as HTMLElement | null

  if (!headerScroller || !bodyScroller) {
    return
  }

  const hasWeekGutter = Boolean(
    bodyScroller.querySelector('.fc-daygrid-week-number'),
  )
  const gap = hasWeekGutter ? bodyScroller.offsetWidth - bodyScroller.clientWidth : 0

  headerScroller.style.paddingRight = gap > 0 ? `${gap}px` : ''
}

function scheduleMonthRowHeightSync(): void {
  if (monthRowHeightSyncPending) {
    return
  }

  // Measure the updated FullCalendar DOM before the browser paints the new event stack.
  monthRowHeightSyncPending = true
  void nextTick(() => {
    monthRowHeightSyncPending = false
    syncMonthWeekLevelHeights()
    syncMonthEmptyWeekHeights()
    syncMonthHeaderScrollbarGap()
  })
}

/**
 * Legacy parity: CalendarView.recreateFullCalendar + gotoDate after day change.
 * Remounts FullCalendar (destroy/create) and restores view + date.
 */
async function recreateFullCalendar(viewName: string, gotoDate: Date): Promise<void> {
  pendingInitialDate.value = gotoDate
  screen.selectedView = viewName as CalendarViewType
  remountKey.value += 1
  await nextTick()
  const api = getCalendarApi()
  screen.registerCalendarApi(api)

  if (!api) {
    return
  }

  if (api.view.type !== viewName) {
    api.changeView(viewName)
  }

  api.gotoDate(gotoDate)
  pendingInitialDate.value = null
}

useCalendarDayChangeRebuild({
  getCalendarApi,
  recreateFullCalendar: (viewName, gotoDate) => {
    void recreateFullCalendar(viewName, gotoDate)
  },
})

onMounted(() => {
  screen.registerCalendarApi(getCalendarApi())
  void screen.reloadCalendars()
})

watch(
  () => screen.selectedView,
  (view) => {
    const api = getCalendarApi()

    if (!api) {
      return
    }

    api.setOption('expandRows', view !== 'dayGridMonth')

    if (api.view.type !== view) {
      api.changeView(view)
    }

    scheduleMonthRowHeightSync()
  },
)

watch(
  () => [
    screen.calendarSettings.weekStartsOn,
    screen.calendarSettings.showWeekNumbers,
  ],
  ([weekStartsOn, showWeekNumbers]) => {
    const api = getCalendarApi()

    if (!api) {
      return
    }

    const gridFirstDay = resolveCalendarGridFirstDay(Number(weekStartsOn))
    api.setOption('firstDay', gridFirstDay)
    api.setOption('weekNumbers', Boolean(showWeekNumbers) && gridFirstDay === 1)
  },
)

defineExpose({
  resize: () => {
    getCalendarApi()?.updateSize()
    scheduleMonthRowHeightSync()
  },
})
</script>

<template>
  <div
    ref="gridRoot"
    class="calendar-grid-root"
    data-test-id="calendar-grid"
    :class="{
      'fc-show-weekends': showWeekendsHighlight,
      [`view_${screen.legacyView}`]: true,
    }"
  >
    <FullCalendar
      ref="fullCalendarRef"
      :key="remountKey"
      class="fc-unthemed"
      :options="calendarOptions"
    />
    <CalendarWeekScrollbar v-if="weekScroller" :key="remountKey" :scroller="weekScroller" />
  </div>
</template>
