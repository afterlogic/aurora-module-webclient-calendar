<script setup lang="ts">
import { onMounted, onUnmounted, provide, ref } from 'vue'

import AppLayout from '@/commons/components/AppLayout.vue'
import AppSplitPanels from '@/commons/components/AppSplitPanels.vue'

import CalendarCalendarsPanel from '../components/CalendarCalendarsPanel.vue'
import CalendarGrid from '../components/CalendarGrid.vue'
import CalendarToolbar from '../components/CalendarToolbar.vue'
import { calendarScreenKey } from '../composables/calendarScreenContext'
import { usePublicCalendarScreen } from '../composables/usePublicCalendarScreen'
import type { CalendarScreenContext } from '../composables/useCalendarScreen'

const screen = usePublicCalendarScreen()
provide(calendarScreenKey, screen as unknown as CalendarScreenContext)

const gridRef = ref<InstanceType<typeof CalendarGrid> | null>(null)

const screenClass = ['CalendarLayout']

function resizeGrid(): void {
  gridRef.value?.resize()
  screen.resizeGrid()
}

let resizeObserver: ResizeObserver | null = null

onMounted(() => {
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
  resizeObserver?.disconnect()
  window.removeEventListener('resize', resizeGrid)
})
</script>

<template>
  <AppLayout :screen-class="screenClass">
    <AppSplitPanels storage-prefix="aurora_calendar_" :sizes="[20, 80]">
      <template #panel-1>
        <CalendarCalendarsPanel />
      </template>

      <template #panel-2>
        <div class="panel center_panel calendar">
          <div class="panel_content">
            <CalendarToolbar />
            <div class="middle_bar" :class="{ view_month: screen.showWeekdayHeader }">
              <div class="panel_center">
                <CalendarGrid ref="gridRef" />
              </div>
            </div>
          </div>
        </div>
      </template>
    </AppSplitPanels>
  </AppLayout>
</template>
