<script setup lang="ts">
import { ref } from 'vue'

import { useModalInstance } from '@/commons/composables/useModalInstance'
import { t } from '@/commons/i18n/i18n'

import type { CalendarListItem } from '../../types/calendar'

export interface CalendarSelectCalendarPopupOptions {
  calendars: CalendarListItem[]
  defaultCalendarId: string
  onSelect: (calendarId: string) => void | Promise<void>
}

const props = defineProps<{
  options: CalendarSelectCalendarPopupOptions
}>()

const { resolve } = useModalInstance()

const selectedCalendarId = ref(
  props.options.defaultCalendarId || props.options.calendars[0]?.id || '',
)

async function onSave(): Promise<void> {
  if (selectedCalendarId.value === '') {
    return
  }

  await props.options.onSelect(selectedCalendarId.value)
  resolve(true)
}
</script>

<template>
  <div class="fields">
    <div class="fieldset">
      <div class="row">
        <span class="label">
          <span class="text">{{ t('CALENDARWEBCLIENT/HEADING_SELECT_CALENDAR') }}</span>
        </span>
      </div>
      <div v-for="calendar in options.calendars" :key="calendar.id" class="row">
        <div
          class="calendar_select_list_item"
          :class="{ checked: selectedCalendarId === calendar.id }"
          :style="{ backgroundColor: calendar.color }"
        >
          <label
            class="custom_radio"
            :class="{ checked: selectedCalendarId === calendar.id }"
          >
            <span class="icon" />
            <input
              v-model="selectedCalendarId"
              type="radio"
              :value="calendar.id"
              :id="`calendar-select-${calendar.id}`"
            />
          </label>
          <label :for="`calendar-select-${calendar.id}`">{{ calendar.name }}</label>
        </div>
      </div>
    </div>
    <div class="buttons">
      <span class="button" @click="onSave">{{ t('COREWEBCLIENT/ACTION_SAVE') }}</span>
    </div>
  </div>
</template>
