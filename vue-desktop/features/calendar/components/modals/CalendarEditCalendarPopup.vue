<script setup lang="ts">
import { onMounted, ref } from 'vue'

import { useModal } from '@/commons/composables/useModal'
import { useModalInstance } from '@/commons/composables/useModalInstance'
import { t } from '@/commons/i18n/i18n'

import type { CalendarListItem } from '../../types/calendar'

export interface CalendarEditCalendarPopupOptions {
  calendar: CalendarListItem | null
  colors: string[]
  allowSubscribedCalendars: boolean
  onSave: (payload: {
    id: string | null
    name: string
    description: string
    color: string
    subscribed: boolean
    source: string
  }) => void | Promise<void>
}

const props = defineProps<{
  options: CalendarEditCalendarPopupOptions
}>()

const { reject, resolve } = useModalInstance()
const modal = useModal()

const calendarId = ref<string | null>(null)
const name = ref('')
const description = ref('')
const selectedColor = ref('#f09650')
const subscribed = ref(false)
const source = ref('')
const isSaving = ref(false)

const heading = ref(t('CALENDARWEBCLIENT/HEADING_CREATE_CALENDAR'))

onMounted(() => {
  const calendar = props.options.calendar

  if (calendar) {
    calendarId.value = calendar.id || null
    name.value = calendar.name
    description.value = calendar.description
    selectedColor.value = calendar.color
    subscribed.value = calendar.subscribed
    source.value = calendar.source
    heading.value = calendar.name
      ? t('CALENDARWEBCLIENT/HEADING_EDIT_CALENDAR')
      : t('CALENDARWEBCLIENT/HEADING_CREATE_CALENDAR')
  } else {
    selectedColor.value = props.options.colors[0] ?? '#f09650'
  }
})

async function save(): Promise<void> {
  if (isSaving.value) {
    return
  }

  if (name.value.trim() === '') {
    await modal.alert({ message: t('CALENDARWEBCLIENT/ERROR_CALENDAR_NAME_BLANK') })
    return
  }

  isSaving.value = true

  const payload = {
    id: calendarId.value,
    name: name.value.trim(),
    description: description.value.trim(),
    color: selectedColor.value,
    subscribed: subscribed.value,
    source: source.value.trim(),
  }

  if (calendarId.value == null) {
    props.options.onSave(payload)
    resolve(true)
    return
  }

  await props.options.onSave(payload)
  resolve(true)
}

function cancel(): void {
  reject()
}
</script>

<template>
  <div class="popup_panel">
    <span class="close" @click="cancel" />
    <span class="popup_heading" :style="{ backgroundColor: selectedColor }">
      {{ heading }}
    </span>
    <div class="fields">
      <div class="fieldset">
        <div class="row name" :class="{ filled: name.length > 0 }">
          <label class="label placeholder" for="calendar_name">
            {{ t('CALENDARWEBCLIENT/LABEL_CALENDAR_NAME') }}
          </label>
          <input
            id="calendar_name"
            v-model="name"
            class="value input"
            data-test-id="calendar-create-name"
            type="text"
            maxlength="200"
          />
        </div>
        <div class="row description" :class="{ filled: description.length > 0 }">
          <label class="label placeholder" for="calendar_description">
            {{ t('CALENDARWEBCLIENT/LABEL_CALENDAR_DESCRIPTION') }}
          </label>
          <input
            id="calendar_description"
            v-model="description"
            class="value input"
            type="text"
            maxlength="200"
            :disabled="subscribed"
          />
        </div>
        <div
          v-if="calendarId == null && options.allowSubscribedCalendars"
          class="row checkbox"
        >
          <label class="custom_checkbox" :class="{ checked: subscribed }">
            <span class="icon" />
            <input v-model="subscribed" type="checkbox" />
          </label>
          <span>{{ t('CALENDARWEBCLIENT/LABEL_SUBSCRIBED') }}</span>
        </div>
        <div v-if="subscribed" class="row source" :class="{ filled: source.length > 0 }">
          <label class="label placeholder" for="calendar_source">
            {{ t('CALENDARWEBCLIENT/LABEL_CALENDAR_SOURCE') }}
          </label>
          <input id="calendar_source" v-model="source" class="value input" type="text" maxlength="200" />
        </div>
      </div>
      <div class="buttons">
        <span class="button save" data-test-id="calendar-create-save" @click="save">{{ t('COREWEBCLIENT/ACTION_SAVE') }}</span>
        <span class="colors">
          <span
            v-for="color in options.colors"
            :key="color"
            class="item color_pick"
            :class="{ selected: selectedColor === color }"
            :style="{ backgroundColor: color }"
            @click="selectedColor = color"
          />
        </span>
      </div>
    </div>
  </div>
</template>
