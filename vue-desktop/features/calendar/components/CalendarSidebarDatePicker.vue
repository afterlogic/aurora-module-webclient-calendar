<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import {
  addDays,
  addMonths,
  eachWeekOfInterval,
  endOfMonth,
  format,
  getISOWeek,
  isSameDay,
  isSameMonth,
  startOfMonth,
  startOfWeek,
  type Day,
} from 'date-fns'

import { t } from '@/commons/i18n/i18n'
import { useSettingsStore } from '@/commons/store'
import { getDatepickerLocale } from '@/commons/utils/dateFormat'
import { CALENDAR_VIEW } from '@/features/calendar/types/calendar'

import { injectCalendarScreen } from '../composables/calendarScreenContext'

const screen = injectCalendarScreen()
const settingsStore = useSettingsStore()
const selectedDate = ref(new Date(screen.currentDate))
const visibleMonth = ref(startOfMonth(selectedDate.value))

const locale = computed(() => getDatepickerLocale(settingsStore.getString('Core.Language', 'English')))
const weekStartsOn = computed(() => screen.calendarSettings.weekStartsOn as Day)
const showWeekNumbers = computed(() => weekStartsOn.value === 1 && screen.calendarSettings.showWeekNumbers)
const busyDays = computed(() => new Set(screen.busyDates.map((date) => date.toDateString())))
const weekStarts = computed(() =>
  eachWeekOfInterval(
    { start: visibleMonth.value, end: endOfMonth(visibleMonth.value) },
    {
      weekStartsOn: weekStartsOn.value,
    }
  )
)
const dayNames = computed(() =>
  Array.from({ length: 7 }, (_, index) => {
    const date = addDays(startOfWeek(visibleMonth.value, { weekStartsOn: weekStartsOn.value }), index)
    return {
      full: format(date, 'EEEE', { locale: locale.value }),
      short: format(date, 'EEEEE', { locale: locale.value }),
    }
  })
)
const monthNames = computed(() =>
  Array.from({ length: 12 }, (_, index) => format(new Date(2024, index, 1), 'LLLL', { locale: locale.value }))
)
const yearOptions = computed(() => {
  const year = visibleMonth.value.getFullYear()
  const firstYear = Math.min(1900, year)
  return Array.from({ length: Math.max(2100, year) - firstYear + 1 }, (_, index) => firstYear + index)
})
const weeks = computed(() => {
  const today = new Date()
  return weekStarts.value.map((start) => ({
    number: getISOWeek(start),
    key: start.getTime(),
    days: Array.from({ length: 7 }, (_, index) => {
      const date = addDays(start, index)
      return {
        date,
        label: format(date, 'PPPP', { locale: locale.value }),
        today: isSameDay(date, today),
        selected: isSameDay(date, selectedDate.value),
        otherMonth: !isSameMonth(date, visibleMonth.value),
        busy: busyDays.value.has(date.toDateString()),
      }
    }),
  }))
})

watch(
  () => screen.currentDate,
  (date) => {
    selectedDate.value = new Date(date)
    visibleMonth.value = startOfMonth(date)
  }
)

function shiftMonth(offset: number): void {
  visibleMonth.value = addMonths(visibleMonth.value, offset)
}

function chooseMonth(event: Event): void {
  const month = Number((event.target as HTMLSelectElement).value)
  visibleMonth.value = new Date(visibleMonth.value.getFullYear(), month, 1)
}

function chooseYear(event: Event): void {
  const year = Number((event.target as HTMLSelectElement).value)
  visibleMonth.value = new Date(year, visibleMonth.value.getMonth(), 1)
}

function selectDate(date: Date): void {
  selectedDate.value = date
  visibleMonth.value = startOfMonth(date)
  screen.goToDate(date)
}
</script>

<template>
  <div class="ui-datepicker ui-datepicker-inline ui-widget ui-widget-content ui-helper-clearfix ui-corner-all">
    <div class="ui-datepicker-header ui-widget-header ui-helper-clearfix ui-corner-all">
      <a
        class="ui-datepicker-prev ui-corner-all"
        href="#"
        :aria-label="t('COREWEBCLIENT/ACTION_SHOW_PREV_PAGE')"
        @click.prevent="shiftMonth(-1)"
      />
      <a
        class="ui-datepicker-next ui-corner-all"
        href="#"
        :aria-label="t('COREWEBCLIENT/ACTION_SHOW_NEXT_PAGE')"
        @click.prevent="shiftMonth(1)"
      />
      <div class="ui-datepicker-title">
        <select
          class="ui-datepicker-month"
          :value="visibleMonth.getMonth()"
          :aria-label="t('CALENDARWEBCLIENT/ACTION_SHOW_MONTH_VIEW')"
          @change="chooseMonth"
        >
          <option v-for="(name, month) in monthNames" :key="month" :value="month">{{ name }}</option>
        </select>
        {{ ' ' }}
        <select
          class="ui-datepicker-year"
          :value="visibleMonth.getFullYear()"
          :aria-label="format(visibleMonth, 'yyyy')"
          @change="chooseYear"
        >
          <option v-for="year in yearOptions" :key="year" :value="year">{{ year }}</option>
        </select>
      </div>
    </div>
    <table
      class="ui-datepicker-calendar"
      :class="{
        highlight_day: screen.selectedView === CALENDAR_VIEW.Day,
        highlight_week: screen.selectedView === CALENDAR_VIEW.Week,
      }"
    >
      <thead>
        <tr>
          <th v-if="showWeekNumbers" class="ui-datepicker-week-col" scope="col">
            {{ t('CALENDARWEBCLIENT/LABEL_WEEK_SHORT') }}
          </th>
          <th
            v-for="(day, index) in dayNames"
            :key="index"
            scope="col"
            :class="{ 'ui-datepicker-week-end': [0, 6].includes((index + weekStartsOn) % 7) }"
          >
            <span :title="day.full">{{ day.short }}</span>
          </th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="week in weeks" :key="week.key" :class="{ current_week: week.days.some((day) => day.selected) }">
          <td v-if="showWeekNumbers" class="ui-datepicker-week-col">{{ week.number }}</td>
          <td
            v-for="day in week.days"
            :key="day.date.getTime()"
            :class="{
              'ui-datepicker-week-end': [0, 6].includes(day.date.getDay()),
              'ui-datepicker-other-month': day.otherMonth,
              'ui-datepicker-current-day': day.selected,
              'ui-datepicker-today': day.today,
              day_with_events: day.busy,
            }"
          >
            <a
              class="ui-state-default"
              :class="{
                'ui-state-highlight': day.today,
                'ui-state-active': day.selected,
                'ui-priority-secondary': day.otherMonth,
              }"
              :aria-current="day.selected ? 'date' : undefined"
              :aria-label="day.label"
              href="#"
              @click.prevent="selectDate(day.date)"
              >{{ day.date.getDate() }}</a
            >
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
