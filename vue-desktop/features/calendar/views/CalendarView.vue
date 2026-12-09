<script setup lang="ts">
import { computed, onMounted, onUnmounted, provide, ref } from 'vue'

import AppLayout from '@/commons/components/AppLayout.vue'
import AppSplitPanels from '@/commons/components/AppSplitPanels.vue'

import CalendarCalendarsPanel from '../components/CalendarCalendarsPanel.vue'
import CalendarGrid from '../components/CalendarGrid.vue'
import CalendarToolbar from '../components/CalendarToolbar.vue'
import { calendarScreenKey } from '../composables/calendarScreenContext'
import { useCalendarIcsUpload } from '../composables/useCalendarIcsUpload'
import { useCalendarRoute } from '../composables/useCalendarRoute'
import { useCalendarScreen } from '../composables/useCalendarScreen'
import {
  registerCalendarAutoRefresh,
  unregisterCalendarAutoRefresh,
} from '../utils/calendarAutoRefresh'

const screen = useCalendarScreen()
provide(calendarScreenKey, screen)
useCalendarRoute(screen)

const {
  dragActiveVisible,
  onDragEnter,
  onDragLeave,
  onDragOver,
  onDrop,
} = useCalendarIcsUpload({
  calendars: computed(() => screen.calendars),
  onUploaded: () => screen.reloadCalendars(),
})

const gridRef = ref<InstanceType<typeof CalendarGrid> | null>(null)

const screenClass = computed(() => ['CalendarLayout'])

function resizeGrid(): void {
  gridRef.value?.resize()
  screen.resizeGrid()
}

let resizeObserver: ResizeObserver | null = null

onMounted(() => {
  registerCalendarAutoRefresh(() => screen.reloadCalendars())

  const centerPanel = document.querySelector('.panel.center_panel.calendar')

  if (centerPanel) {
    resizeObserver = new ResizeObserver(() => {
      resizeGrid()
    })
    resizeObserver.observe(centerPanel)
  }

  window.addEventListener('resize', resizeGrid)
  resizeGrid()
})

onUnmounted(() => {
  unregisterCalendarAutoRefresh()
  resizeObserver?.disconnect()
  window.removeEventListener('resize', resizeGrid)
})
</script>

<template>
  <AppLayout :screen-class="screenClass" screen-test-id="calendar-screen">
    <AppSplitPanels storage-prefix="aurora_calendar_" :sizes="[20, 80]">
      <template #panel-1>
        <CalendarCalendarsPanel />
      </template>

      <template #panel-2>
        <div class="panel center_panel calendar">
          <div class="panel_content">
            <CalendarToolbar />
            <div class="middle_bar" :class="{ view_month: screen.showWeekdayHeader }">
              <div
                class="panel_center"
                @dragenter="onDragEnter"
                @dragleave="onDragLeave"
                @dragover="onDragOver"
                @drop="onDrop"
              >
                <CalendarGrid ref="gridRef" />
                <div class="uploader_mask" :class="{ active: dragActiveVisible }">
                  <div class="inner" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </template>
    </AppSplitPanels>
  </AppLayout>
</template>
