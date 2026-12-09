<script setup lang="ts">
import { computed, ref } from 'vue'

import { useModalInstance } from '@/commons/composables/useModalInstance'
import { showError } from '@/commons/composables/useReportPanel'
import { t } from '@/commons/i18n/i18n'

import type { CalendarListItem } from '../../types/calendar'
import { useUploadCalendarMutation } from '../../queries/uploadCalendar.mutation'

const INCORRECT_FILE_EXTENSION_ERROR_CODE = 811

export interface CalendarImportPopupOptions {
  calendar: CalendarListItem
  onImported: () => void | Promise<void>
}

const props = defineProps<{
  options: CalendarImportPopupOptions
}>()

const { reject, resolve } = useModalInstance()
const uploadCalendarMutation = useUploadCalendarMutation()

const importing = ref(false)
const fileInputRef = ref<HTMLInputElement | null>(null)

const allowDragNDrop = computed(
  () => typeof window !== 'undefined' && 'draggable' in document.createElement('div'),
)

function openFilePicker(): void {
  if (importing.value) {
    return
  }

  fileInputRef.value?.click()
}

async function onFileSelected(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]

  if (!file) {
    return
  }

  importing.value = true

  try {
    await uploadCalendarMutation.mutateAsync({
      calendarId: props.options.calendar.id,
      file,
    })

    await props.options.onImported()
    resolve(true)
  } catch (error) {
    const errorCode = (error as { errorCode?: number }).errorCode

    if (errorCode === INCORRECT_FILE_EXTENSION_ERROR_CODE) {
      showError(t('CALENDARWEBCLIENT/ERROR_FILE_NOT_ICS'))
    } else if (errorCode == null) {
      showError(t('COREWEBCLIENT/ERROR_UPLOAD_FILE'))
    }
  } finally {
    importing.value = false
    input.value = ''
  }
}
</script>

<template>
  <span class="popup_heading" :style="{ backgroundColor: options.calendar.color }">
    <span class="text fadeout">
      <span>{{ t('CALENDARWEBCLIENT/HEADING_IMPORT_ICALENDAR') }}</span>
    </span>
  </span>
  <div class="fields">
    <div class="fieldset">
      <div v-if="allowDragNDrop" class="hint">
        <span>{{ t('CALENDARWEBCLIENT/INFO_SELECT_OR_DRAGNDROP') }}</span>
      </div>
      <div class="hint">
        <span>{{ t('CALENDARWEBCLIENT/INFO_EXISTING_EVENTS') }}</span>
      </div>
      <div class="row">
        <input
          ref="fileInputRef"
          type="file"
          accept=".ics,.ical"
          hidden
          @change="onFileSelected"
        />
        <div v-if="importing" class="buttons without_border_top">
          <span class="button import">{{ t('COREWEBCLIENT/ACTION_IMPORT_IN_PROGRESS') }}</span>
        </div>
        <div v-else class="buttons without_border_top">
          <span class="button import" @click="openFilePicker">
            {{ t('COREWEBCLIENT/ACTION_IMPORT') }}
          </span>
        </div>
      </div>
    </div>
  </div>
</template>
