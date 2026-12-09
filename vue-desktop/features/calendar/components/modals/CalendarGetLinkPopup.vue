<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'

import { useModalInstance } from '@/commons/composables/useModalInstance'
import { t } from '@/commons/i18n/i18n'

import type { CalendarListItem } from '../../types/calendar'
import { canShareCalendar } from '../../utils/calendarList'
import { getUserPublicId } from '../../utils/parseCalendar'

export interface CalendarGetLinkPopupOptions {
  calendar: CalendarListItem
  onTogglePublic: (isPublic: boolean) => Promise<string>
}

const props = defineProps<{
  options: CalendarGetLinkPopupOptions
}>()

const { reject } = useModalInstance()

const isPublic = ref(false)
const calendarUrl = ref('')
const exportUrl = ref('')
const icsLink = ref('')
const pubUrl = ref('')

const canShare = computed(() => canShareCalendar(props.options.calendar, getUserPublicId()))

onMounted(() => {
  const calendar = props.options.calendar
  isPublic.value = calendar.isPublic
  calendarUrl.value = `${calendar.davUrl}${calendar.url}`
  exportUrl.value = calendar.exportUrl
  icsLink.value = `${calendar.davUrl}${calendar.url}?export`
  pubUrl.value = calendar.pubUrl
})

function selectInput(event: MouseEvent): void {
  const input = event.target

  if (input instanceof HTMLInputElement) {
    input.select()
  }
}

async function updateCalendarPublic(isPublicNext: boolean): Promise<void> {
  pubUrl.value = await props.options.onTogglePublic(isPublicNext)
  isPublic.value = isPublicNext
}

function cancel(): void {
  reject()
}
</script>

<template>
  <span class="popup_heading" :style="{ backgroundColor: options.calendar.color }">
    {{ t('CALENDARWEBCLIENT/HEADING_GET_CALENDAR_LINK') }}
  </span>
  <div class="fields">
    <div class="fieldset dav_access">
      <div class="row">
        <label for="dav_url" class="label">{{ t('CALENDARWEBCLIENT/LABEL_DAV_URL') }}</label>
        <input
          id="dav_url"
          class="value input"
          spellcheck="false"
          type="text"
          maxlength="200"
          :value="calendarUrl"
          readonly
          @click="selectInput"
        />
      </div>
      <div class="row">
        <label for="ics_link" class="label">{{ t('CALENDARWEBCLIENT/LABEL_ICS_LINK') }}</label>
        <input
          id="ics_link"
          class="value input"
          spellcheck="false"
          type="text"
          maxlength="200"
          :value="icsLink"
          readonly
          @click="selectInput"
        />
        <a v-if="exportUrl" class="control download" :href="exportUrl" />
      </div>
    </div>
    <div v-if="canShare" class="fieldset web_access">
      <div v-if="isPublic" class="row">
        <label for="public_link" class="label">{{ t('CALENDARWEBCLIENT/LABEL_WEB_LINK') }}</label>
        <input
          id="public_link"
          class="value input"
          spellcheck="false"
          type="text"
          maxlength="200"
          :value="pubUrl"
          readonly
          @click="selectInput"
        />
        <a class="control delete" href="#" @click.prevent="updateCalendarPublic(false)" />
      </div>
      <div v-else class="row">
        <label class="label">{{ t('CALENDARWEBCLIENT/LABEL_WEB_LINK') }}</label>
        <div style="display: inline-block; margin: -2.5px 0">
          <span class="button" @click="updateCalendarPublic(true)">
            {{ t('CALENDARWEBCLIENT/ACTION_CREATE_LINK') }}
          </span>
        </div>
      </div>
    </div>
    <div class="buttons">
      <span class="button" @click="cancel">{{ t('COREWEBCLIENT/ACTION_CLOSE') }}</span>
    </div>
  </div>
</template>
