<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { format } from 'date-fns'
import { VueDatePicker } from '@vuepic/vue-datepicker'

import { useSettingsStore } from '@/commons/store'
import { getDatepickerLocale } from '@/commons/utils/dateFormat'
import { t } from '@/commons/i18n/i18n'
import { CALENDAR_VIEW, type CalendarListItem as CalendarListItemType } from '@/features/calendar/types/calendar'

import CalendarListItem from './CalendarListItem.vue'
import CalendarListItemMenu from './CalendarListItemMenu.vue'
import { injectCalendarScreen } from '../composables/calendarScreenContext'
import { isCalendarOwner } from '../utils/calendarList'
import { getUserPublicId } from '../utils/parseCalendar'
import { isDateInWeek } from '../utils/calendarWeek'

import '@vuepic/vue-datepicker/dist/main.css'

const screen = injectCalendarScreen()
const settingsStore = useSettingsStore()
const pickerDate = ref(new Date())
const openMenuCalendarId = ref<string | null>(null)
const menuTopOffset = ref(0)

const allCalendars = computed(() => [
  ...screen.ownCalendars,
  ...screen.sharedCalendars,
  ...screen.sharedToAllCalendars,
])

const datepickerLocale = computed(() =>
  getDatepickerLocale(settingsStore.getString('Core.Language', 'English')),
)

const dayNamesMin = computed((): string[] => {
  const locale = datepickerLocale.value
  const weekStart = screen.calendarSettings.weekStartsOn
  const sunday = new Date(2024, 0, 7)

  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(sunday)
    date.setDate(sunday.getDate() + ((index + weekStart) % 7))

    return format(date, 'EEEEE', { locale })
  })
})

const showWeekNumbers = computed(
  () =>
    screen.calendarSettings.showWeekNumbers && screen.calendarSettings.weekStartsOn === 1,
)

const markers = computed(() =>
  screen.busyDates.map((date) => ({
    date,
    type: 'dot' as const,
    color: '#c5ac60',
  })),
)

const userPublicId = computed(() => getUserPublicId())

/** VueDatePicker v14+: custom day classes live under `ui.dayClass`. */
const datePickerUi = computed(() => {
  // Capture reactive deps so day classes refresh when events load / view changes.
  const busyDates = screen.busyDates
  const selectedView = screen.selectedView
  const weekStartsOn = screen.calendarSettings.weekStartsOn
  const selectedDate = pickerDate.value

  return {
    menu: [
      'ui-datepicker',
      'ui-datepicker-inline',
      'ui-widget',
      'ui-widget-content',
      'ui-helper-clearfix',
      'ui-corner-all',
    ],
    navBtnPrev: ['ui-datepicker-prev', 'ui-corner-all'],
    navBtnNext: ['ui-datepicker-next', 'ui-corner-all'],
    dayClass: (date: Date): string => {
      const classes = ['ui-state-default']
      const today = new Date()

      if (date.toDateString() === today.toDateString()) {
        classes.push('ui-state-highlight', 'ui-datepicker-today')
      }

      if (date.toDateString() === selectedDate.toDateString()) {
        classes.push('ui-state-active')
      }

      if (busyDates.some((busyDate) => busyDate.toDateString() === date.toDateString())) {
        classes.push('day_with_events')
      }

      if (selectedView === CALENDAR_VIEW.Week) {
        const current = screen.calendarApi?.getDate()

        if (current && isDateInWeek(date, current, weekStartsOn)) {
          classes.push('highlight_week')
        }
      }

      if (selectedView === CALENDAR_VIEW.Day && date.toDateString() === selectedDate.toDateString()) {
        classes.push('highlight_day')
      }

      return classes.join(' ')
    },
  }
})

function onDatePickerUpdate(value: Date | null): void {
  if (!value) {
    return
  }

  pickerDate.value = value
  screen.goToDate(value)
}

function onCreateEvent(): void {
  void screen.openCreateEvent()
}

function onCreateCalendar(): void {
  void screen.calendarPopups.openCreateCalendarPopup()
}

function toggleMenu(calendarId: string, itemElement: HTMLElement): void {
  if (openMenuCalendarId.value === calendarId) {
    closeMenu()
    return
  }

  const middleBar = itemElement.closest('.middle_bar')

  if (middleBar instanceof HTMLElement) {
    const middleBarRect = middleBar.getBoundingClientRect()
    const itemRect = itemElement.getBoundingClientRect()
    menuTopOffset.value = itemRect.bottom - middleBarRect.top
  }

  openMenuCalendarId.value = calendarId
}

function closeMenu(): void {
  openMenuCalendarId.value = null
  menuTopOffset.value = 0
}

function onMenuEdit(calendar: CalendarListItemType): void {
  closeMenu()
  void screen.calendarPopups.openEditCalendarPopup(calendar)
}

function onMenuImport(calendar: CalendarListItemType): void {
  closeMenu()
  void screen.calendarPopups.openImportCalendarPopup(calendar)
}

function onMenuLink(calendar: CalendarListItemType): void {
  closeMenu()
  void screen.calendarPopups.openGetLinkCalendarPopup(calendar)
}

function onPublicIconClick(calendar: CalendarListItemType): void {
  void screen.calendarPopups.openGetLinkCalendarPopup(calendar)
}

function onMenuShare(calendar: CalendarListItemType): void {
  closeMenu()
  void screen.calendarPopups.openShareCalendarPopup(calendar)
}

function onMenuRemove(calendarId: string): void {
  closeMenu()
  void screen.calendarPopups.removeCalendar(calendarId, false)
}

function onMenuUnsubscribe(calendarId: string): void {
  closeMenu()
  void screen.calendarPopups.removeCalendar(calendarId, true)
}

function onMenuColor(calendarId: string, color: string): void {
  closeMenu()
  void screen.calendarPopups.updateColor(calendarId, color)
}

watch(
  () => screen.currentDate,
  (currentDate) => {
    const next = new Date(currentDate)

    if (pickerDate.value.toDateString() !== next.toDateString()) {
      pickerDate.value = next
    }
  },
)
</script>

<template>
  <div class="panel left_panel calendars_panel">
    <div class="panel_content">
      <div v-if="screen.readOnly !== true" class="buttons big_single_button">
        <span class="button" data-test-id="calendar-create-event" @click="onCreateEvent">
          <span>{{ t('CALENDARWEBCLIENT/ACTION_CREATE_EVENT') }}</span>
        </span>
      </div>

      <div class="middle_bar">
        <div v-if="screen.readOnly !== true" class="panel_center" @scroll="closeMenu">
          <div class="scroll-inner">
            <div v-if="screen.ownCalendars.length > 0" class="items_list calendars">
              <span class="section_title">
                <span
                  class="control"
                  data-test-id="calendar-create-calendar"
                  :title="t('CALENDARWEBCLIENT/ACTION_CREATE_CALENDAR')"
                  @click="onCreateCalendar"
                />
                <span class="title personal">
                  <span class="icon"></span>{{ ' ' }}<span class="text">{{ t('CALENDARWEBCLIENT/HEADING_MY_CALENDARS') }}</span>
                </span>
              </span>
              <CalendarListItem
                v-for="calendar in screen.ownCalendars"
                :key="calendar.id"
                :calendar="calendar"
                :menu-open="openMenuCalendarId === calendar.id"
                @toggle-active="(item) => screen.toggleCalendarActive(item)"
                @toggle-menu="toggleMenu(calendar.id, $event)"
                @open-link="onPublicIconClick"
              />
            </div>

            <div
              v-if="screen.sharedCalendars.length > 0 && screen.moduleConfig.allowShare"
              class="items_list calendars"
            >
              <span class="section_title">
                <span class="title shared">
                  <span class="icon"></span>{{ ' ' }}<span class="text">{{ t('CALENDARWEBCLIENT/HEADING_SHARED_WITH_ME') }}</span>
                </span>
              </span>
              <CalendarListItem
                v-for="calendar in screen.sharedCalendars"
                :key="calendar.id"
                :calendar="calendar"
                :menu-open="openMenuCalendarId === calendar.id"
                @toggle-active="(item) => screen.toggleCalendarActive(item)"
                @toggle-menu="toggleMenu(calendar.id, $event)"
                @open-link="onPublicIconClick"
              />
            </div>

            <div
              v-if="screen.sharedToAllCalendars.length > 0 && screen.moduleConfig.allowShare"
              class="items_list calendars"
            >
              <span class="section_title">
                <span class="title shared-all">
                  <span class="icon"></span>{{ ' ' }}<span class="text">{{ t('CALENDARWEBCLIENT/HEADING_SHARED_WITH_ALL') }}</span>
                </span>
              </span>
              <CalendarListItem
                v-for="calendar in screen.sharedToAllCalendars"
                :key="calendar.id"
                :calendar="calendar"
                :menu-open="openMenuCalendarId === calendar.id"
                @toggle-active="(item) => screen.toggleCalendarActive(item)"
                @toggle-menu="toggleMenu(calendar.id, $event)"
                @open-link="onPublicIconClick"
              />
            </div>
          </div>
        </div>

        <div v-if="screen.readOnly !== true" class="dropdowns" :style="{ top: `${menuTopOffset}px` }">
          <CalendarListItemMenu
            v-for="calendar in allCalendars"
            :key="calendar.id"
            :calendar="calendar"
            :open="openMenuCalendarId === calendar.id"
            :colors="screen.moduleConfig.calendarColors"
            :allow-share="screen.moduleConfig.allowShare"
            :is-owner="isCalendarOwner(calendar, userPublicId)"
            @edit="onMenuEdit(calendar)"
            @import="onMenuImport(calendar)"
            @link="onMenuLink(calendar)"
            @share="onMenuShare(calendar)"
            @remove="onMenuRemove(calendar.id)"
            @unsubscribe="onMenuUnsubscribe(calendar.id)"
            @color="onMenuColor(calendar.id, $event)"
          />
        </div>

        <div class="panel_bottom hasDatepicker calendar-sidebar-datepicker">
          <VueDatePicker
            v-model="pickerDate"
            inline
            auto-apply
            :enable-time-picker="false"
            :week-start="screen.calendarSettings.weekStartsOn"
            :week-numbers="showWeekNumbers ? ({ type: 'iso' } as const) : undefined"
            :markers="markers"
            :locale="datepickerLocale"
            :day-names="dayNamesMin"
            :formats="{ month: 'LLLL', year: 'yyyy' }"
            :ui="datePickerUi"
            @update:model-value="onDatePickerUpdate"
          />
        </div>
      </div>
    </div>
  </div>
</template>
