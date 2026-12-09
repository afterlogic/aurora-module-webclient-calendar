<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'

import { useModalInstance } from '@/commons/composables/useModalInstance'
import { showError } from '@/commons/composables/useReportPanel'
import { t } from '@/commons/i18n/i18n'
import ComposeRecipientInput from '@/features/mail-compose/components/ComposeRecipientInput.vue'
import type { ComposeRecipient } from '@/features/mail-compose/types/recipient'

import {
  CALENDAR_ACCESS,
  type CalendarAccessValue,
  type CalendarListItem,
  type CalendarShareEntry,
} from '../../types/calendar'
import {
  getShareConflictEmails,
  mergeShareRecipients,
  splitSharesByAccess,
} from '../../utils/calendarShare'

export interface CalendarSharePopupOptions {
  calendar: CalendarListItem
  onSave: (payload: {
    shares: CalendarShareEntry[]
    shareToAll: boolean
    shareToAllAccess: CalendarAccessValue
  }) => void | Promise<void>
}

const props = defineProps<{
  options: CalendarSharePopupOptions
}>()

const { reject, resolve } = useModalInstance()

const guestRecipients = ref<ComposeRecipient[]>([])
const ownerRecipients = ref<ComposeRecipient[]>([])
const shareToAll = ref(false)
const shareToAllAccess = ref<CalendarAccessValue>(CALENDAR_ACCESS.Read)

const exceptEmails = computed(() =>
  props.options.calendar.owner ? [props.options.calendar.owner] : [],
)

onMounted(() => {
  const calendar = props.options.calendar
  const { guests, owners } = splitSharesByAccess(calendar.shares)

  guestRecipients.value = guests
  ownerRecipients.value = owners
  shareToAll.value = calendar.isSharedToAll
  shareToAllAccess.value = calendar.sharedToAllAccess
})

async function save(): Promise<void> {
  const conflicts = getShareConflictEmails(guestRecipients.value, ownerRecipients.value)

  if (conflicts.length > 0) {
    showError(
      t(
        'CALENDARWEBCLIENT/ERROR_SHARE_CONFLICT_EMAILS',
        { CONFLICT_EMAILS: conflicts.join(', ') },
        undefined,
        conflicts.length,
      ),
    )
    return
  }

  await props.options.onSave({
    shares: mergeShareRecipients(guestRecipients.value, ownerRecipients.value),
    shareToAll: shareToAll.value,
    shareToAllAccess: shareToAllAccess.value,
  })

  resolve(true)
}
</script>

<template>
  <span class="popup_heading" :style="{ backgroundColor: options.calendar.color }">
    {{ t('CALENDARWEBCLIENT/TITLE_SHARE_CALENDAR') }}
  </span>
  <div class="fields" data-test-id="calendar-share-dialog">
    <div class="fieldset shares_personal">
      <div class="row">
        <label class="label">{{ t('CALENDARWEBCLIENT/LABEL_CAN_SEE') }}</label>
        <ComposeRecipientInput
          v-model="guestRecipients"
          :except-emails="exceptEmails"
          suggestions-storage="team"
          :add-contact-groups="false"
          :add-user-groups="false"
          :tabindex="3"
        />
      </div>
      <div class="row">
        <label class="label">{{ t('CALENDARWEBCLIENT/LABEL_CAN_EDIT') }}</label>
        <ComposeRecipientInput
          v-model="ownerRecipients"
          :except-emails="exceptEmails"
          suggestions-storage="team"
          :add-contact-groups="false"
          :add-user-groups="false"
          :tabindex="3"
        />
      </div>
    </div>

    <div class="fieldset shares_all">
      <div class="row">
        <div class="label">
          <label class="custom_checkbox" :class="{ checked: shareToAll }">
            <span class="icon" />
            <input id="share_to_all_item_input" v-model="shareToAll" type="checkbox" />
          </label>
          <span>
            <label for="share_to_all_item_input">
              {{ t('CALENDARWEBCLIENT/LABEL_SHARE_WITH_ALL') }}
            </label>
          </span>
        </div>
        <select
          v-if="shareToAll"
          v-model.number="shareToAllAccess"
          class="value input"
        >
          <option :value="CALENDAR_ACCESS.Read">
            {{ t('CALENDARWEBCLIENT/LABEL_READ_ACCESS') }}
          </option>
          <option :value="CALENDAR_ACCESS.Write">
            {{ t('CALENDARWEBCLIENT/LABEL_WRITE_ACCESS') }}
          </option>
        </select>
      </div>
      <div class="row">
        <span v-if="shareToAll" class="hint">
          {{ t('CALENDARWEBCLIENT/INFO_SHARED_WITH_ALL') }}
        </span>
      </div>
    </div>

    <div class="buttons">
      <span class="button" data-test-id="calendar-share-save" @click="save">{{ t('COREWEBCLIENT/ACTION_SAVE') }}</span>
    </div>
  </div>
</template>
