<script setup lang="ts">
import { computed } from 'vue'

import { CALENDAR_VIEW } from '@/features/calendar/types/calendar'
import { t } from '@/commons/i18n/i18n'

import { injectCalendarScreen } from '../composables/calendarScreenContext'

const screen = injectCalendarScreen()

const viewOptions = [
  { id: CALENDAR_VIEW.Day, labelKey: 'CALENDARWEBCLIENT/ACTION_SHOW_DAY_VIEW' },
  {
    id: CALENDAR_VIEW.Week,
    labelKey: 'CALENDARWEBCLIENT/ACTION_SHOW_WEEK_VIEW',
    testId: 'calendar-view-week',
  },
  {
    id: CALENDAR_VIEW.Month,
    labelKey: 'CALENDARWEBCLIENT/ACTION_SHOW_MONTH_VIEW',
    testId: 'calendar-view-month',
  },
  { id: CALENDAR_VIEW.List, labelKey: 'CALENDARWEBCLIENT/ACTION_SHOW_LIST_VIEW' },
] as const

/** Legacy `aMonthNames` width helper — sizes `.item.current` to the widest month. */
const monthNames = computed(() =>
  t('COREWEBCLIENT/LIST_MONTH_NAMES').split(' ').filter(Boolean),
)
</script>

<template>
  <div class="toolbar unselectable">
    <span class="content">
      <span
        class="item checkstate command"
        :class="{ process: screen.isRefreshing }"
        @click="screen.reloadCalendars()"
      >
        <span class="icon" />
      </span>

      <span class="group range_select">
        <span
          v-for="view in viewOptions"
          :key="view.id"
          class="item"
          :data-test-id="'testId' in view ? view.testId : undefined"
          :class="{
            selected: screen.selectedView === view.id,
            passive: screen.selectedView === view.id,
          }"
          @click="screen.changeView(view.id)"
        >
          <span class="text">{{ t(view.labelKey) }}</span>
        </span>
      </span>

      <span class="group date_select">
        <span class="item" data-test-id="calendar-today" @click="screen.displayToday()">
          <span class="text">{{ t('CALENDARWEBCLIENT/ACTION_SHOW_TODAY') }}</span>
        </span>
        <span class="item prev" @click="screen.displayPrev()">
          <span class="icon" />
        </span>
        <span class="item current passive">
          <span
            class="helper"
            :class="{
              week: screen.selectedView === CALENDAR_VIEW.Week,
              day: screen.selectedView === CALENDAR_VIEW.Day,
            }"
          >
            <template v-for="(name, index) in monthNames" :key="index">
              <span class="text">{{
                screen.selectedView === CALENDAR_VIEW.Week ? `${name}${name}` : name
              }}</span>
              <br />
            </template>
          </span>
          <span class="text">{{ screen.dateTitle }}</span>
        </span>
        <span class="item next" @click="screen.displayNext()">
          <span class="icon" />
        </span>
      </span>
    </span>
  </div>
</template>
