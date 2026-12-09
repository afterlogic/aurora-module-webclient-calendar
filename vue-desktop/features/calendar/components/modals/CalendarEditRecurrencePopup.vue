<script setup lang="ts">
import { useModalInstance } from '@/commons/composables/useModalInstance'
import { t } from '@/commons/i18n/i18n'

import { CALENDAR_EDIT_RECURRENCE, type CalendarEditRecurrenceValue } from '../../types/calendarEnums'

defineProps<{
  isTask?: boolean
}>()

const { resolve, reject } = useModalInstance()

function choose(value: CalendarEditRecurrenceValue): void {
  resolve(value)
}

function cancel(): void {
  reject()
}
</script>

<template>
  <div class="popup_panel">
    <span class="close" @click="cancel" />
    <span class="text">
      {{
        isTask
          ? t('CALENDARWEBCLIENT/CONFIRM_EDIT_RECURRENCE_TASKS')
          : t('CALENDARWEBCLIENT/CONFIRM_EDIT_RECURRENCE')
      }}
    </span>
    <div class="buttons">
      <span
        class="button success"
        @click="choose(CALENDAR_EDIT_RECURRENCE.OnlyThisInstance)"
      >
        {{ t('CALENDARWEBCLIENT/ACTION_CHANGE_ONLY_THIS_INSTANCE') }}
      </span>
      <span class="button success" @click="choose(CALENDAR_EDIT_RECURRENCE.AllEvents)">
        {{
          isTask
            ? t('CALENDARWEBCLIENT/ACTION_CHANGE_ALL_TASKS')
            : t('CALENDARWEBCLIENT/ACTION_CHANGE_ALL_EVENTS')
        }}
      </span>
      <span class="button secondary_button" @click="cancel">
        {{ t('COREWEBCLIENT/ACTION_CANCEL') }}
      </span>
    </div>
  </div>
</template>
