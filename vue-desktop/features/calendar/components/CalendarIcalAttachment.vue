<script setup lang="ts">
import { computed } from 'vue'

import { t } from '@/commons/i18n/i18n'
import { isAppModuleConfigured } from '@/commons/utils/appModules'
import type { MailAddress } from '@/features/mail/utils/mailMessage'

import { useCalendarIcalModel } from '../composables/useCalendarIcalModel'
import type { CalendarIcalRaw } from '../types/calendarIcal'

const props = defineProps<{
  ical: CalendarIcalRaw | null
  toAddresses: MailAddress[]
  fromEmail: string
}>()

const isCalendarEnabled = isAppModuleConfigured('calendar')

const icalRef = computed(() => props.ical)
const toAddressesRef = computed(() => props.toAddresses)

const model = useCalendarIcalModel(
  () => (isCalendarEnabled ? icalRef.value : null),
  () => toAddressesRef.value,
  () => props.fromEmail,
)
</script>

<template>
  <div
    v-if="isCalendarEnabled && model.ical.value"
    class="appointment"
    data-test-id="mail-ical-appointment"
  >
    <div class="fields">
      <div
        v-if="model.visibleRequestButtons.value && model.lastModification.value"
        class="row"
      >
        <div
          class="buttons"
          :class="{
            touched: model.isAccepted.value || model.isTentative.value || model.isDeclined.value,
            animation: model.animation.value,
          }"
        >
          <span
            class="button"
            data-test-id="mail-ical-accept"
            :class="{
              selected_button: model.isAccepted.value,
              disabled: model.isAppointmentActionInProgress.value && !model.isAccepted.value,
            }"
            @click="model.acceptAppointment()"
          >
            {{ t('CALENDARWEBCLIENT/ACTION_ACCEPT_APPOINTMENT') }}
          </span>
          <span
            class="button"
            :class="{
              selected_button: model.isTentative.value,
              disabled: model.isAppointmentActionInProgress.value && !model.isTentative.value,
            }"
            @click="model.tentativeAppointment()"
          >
            {{ t('CALENDARWEBCLIENT/ACTION_TENTATIVE_APPOINTMENT') }}
          </span>
          <span
            class="button"
            :class="{
              selected_button: model.isDeclined.value,
              disabled: model.isAppointmentActionInProgress.value && !model.isDeclined.value,
            }"
            @click="model.declineAppointment()"
          >
            {{ t('CALENDARWEBCLIENT/ACTION_DECLINE_APPOINTMENT') }}
          </span>
        </div>
      </div>

      <div
        v-if="model.visibleRequestButtons.value && !model.lastModification.value"
        class="row row_info"
      >
        <span>{{ t('CALENDARWEBCLIENT/INFO_OLD_VERSION_INVITATION') }}</span>
      </div>

      <div
        v-if="model.isCancelType.value && model.cancelDecision.value !== ''"
        class="row row_info"
      >
        <span>{{ model.cancelDecision.value }}</span>
      </div>

      <div
        v-if="model.isReplyType.value && model.replyDecision.value !== ''"
        class="row row_info"
      >
        <span>{{ model.replyDecision.value }}</span>
      </div>

      <div v-if="model.isSaveType.value && !model.calendarIsChosen.value" class="row">
        <div class="buttons">
          <span class="button" @click="model.addEvents()">
            {{ t('CALENDARWEBCLIENT/ACTION_ADD_ICAL') }}
          </span>
        </div>
      </div>

      <div v-if="model.isSaveType.value && model.calendarIsChosen.value" class="row row_info">
        <span v-if="model.isJustSaved.value">{{ t('CALENDARWEBCLIENT/REPORT_EVENT_SAVED') }}</span>
        <span v-else>{{ t('CALENDARWEBCLIENT/REPORT_EVENT_EXISTS') }}</span>
      </div>

      <div v-if="model.visibleCalendarRow.value" class="row fluid calendar">
        <span class="label">{{ t('CALENDARWEBCLIENT/LABEL_CALENDAR') }}:</span>
        <span class="value">
          <select
            v-if="model.visibleCalendarDropdown.value"
            v-model="model.selectedCalendarId.value"
            class="value input"
          >
            <option
              v-for="calendar in model.calendars.value"
              :key="calendar.id"
              :value="calendar.id"
            >
              {{ calendar.name }} &lt;{{ calendar.owner }}&gt;
            </option>
          </select>
          <span v-else-if="model.visibleCalendarName.value">{{ model.chosenCalendarName.value }}</span>
          <span v-else-if="model.visibleFirstCalendarName.value">{{ model.firstCalendarName.value }}</span>
        </span>
      </div>

      <div v-if="model.location.value !== ''" class="row fluid location">
        <span class="label">{{ t('CALENDARWEBCLIENT/LABEL_LOCATION') }}:</span>
        <span class="value" v-html="model.location.value" />
      </div>

      <div class="row fluid when">
        <span class="label">{{ t('CALENDARWEBCLIENT/LABEL_WHEN') }}:</span>
        <span class="value">{{ model.when.value }}</span>
      </div>

      <div
        v-if="!model.isSaveType.value && model.ical.value?.organizer.email"
        class="row fluid organizer"
      >
        <span class="label">{{ t('CALENDARWEBCLIENT/LABEL_ORGANIZER') }}:</span>
        <span class="value">{{ model.organizerText.value }}</span>
      </div>

      <div
        v-if="!model.isSaveType.value && model.attendeeText.value !== ''"
        class="row fluid attendee"
      >
        <span class="label">{{ t('CALENDARWEBCLIENT/LABEL_ATTENDEE') }}:</span>
        <span class="value">{{ model.attendeeText.value }}</span>
      </div>

      <div
        v-if="!model.isSaveType.value && model.attendeeListText.value !== ''"
        class="row fluid attendee"
      >
        <span class="label">{{ t('CALENDARWEBCLIENT/LABEL_ATTENDEES') }}:</span>
        <div class="value" style="max-height: 71px; overflow: hidden">
          <div class="scroll-inner">{{ model.attendeeListText.value }}</div>
        </div>
      </div>

      <div v-if="model.summary.value !== ''" class="row fluid summary">
        <span class="label">{{ t('CALENDARWEBCLIENT/LABEL_TITLE') }}:</span>
        <span class="value">{{ model.summary.value }}</span>
      </div>

      <div v-if="model.description.value !== ''" class="row fluid description">
        <span class="label">{{ t('CALENDARWEBCLIENT/LABEL_DESCRIPTION') }}:</span>
        <span class="value" v-html="model.description.value" />
      </div>
    </div>
  </div>
</template>
