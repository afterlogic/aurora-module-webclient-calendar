<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, provide, ref, watch } from 'vue'

import AppDatePicker from '@/commons/components/AppDatePicker.vue'
import DropdownSelector from '@/commons/components/DropdownSelector.vue'
import { useModal } from '@/commons/composables/useModal'
import { useModalInstance } from '@/commons/composables/useModalInstance'
import { showError } from '@/commons/composables/useReportPanel'
import { useGetContactSuggestionsQuery } from '@/commons/queries/getContactSuggestions.query'
import { t } from '@/commons/i18n/i18n'
import { getEmailParts } from '@/commons/utils/addressUtils'
import type { ContactSuggestionItem } from '@/commons/utils/contactSuggestions'
import { is24HourTimeFormat } from '@/commons/utils/timeFormat'

import CalendarLinkPopupEditable from '../CalendarLinkPopupEditable.vue'
import CalendarSimpleEditableField from '../CalendarSimpleEditableField.vue'
import {
  CALENDAR_ALWAYS,
  CALENDAR_EDIT_RECURRENCE,
  CALENDAR_REPEAT_PERIOD,
  ICAL_CONFIG,
  ICAL_CONFIG_INT,
  type CalendarEventFormData,
} from '../../types/calendarEnums'
import {
  useCalendarEditEventForm,
  type CalendarEditEventOpenParams,
  type DisplayedAlarm,
} from '../../composables/useCalendarEditEventForm'
import { useCalendarLinkPopupEditable } from '../../composables/useCalendarLinkPopupEditable'
import { getCalendarEditEventAdditionalButtons } from '../../utils/calendarEditEventPlugins'
import { calendarEditEventInsertKey } from '../../utils/calendarEditEventInsert'
import { getReminderFriendlyTitle } from '../../utils/calendarReminder'

export type CalendarEventPopupMode = 'create' | 'edit'

export interface OpenCalendarEventPopupOptions extends CalendarEditEventOpenParams {
  mode: CalendarEventPopupMode
  onSave: (data: CalendarEventFormData) => void | Promise<void>
  onDelete?: (data: CalendarEventFormData) => void | Promise<void>
}

const props = defineProps<{
  options: OpenCalendarEventPopupOptions
}>()

const { reject, resolve, useModalFocusTrap, registerEscapeHandler } = useModalInstance()
const modal = useModal()
const panelRef = ref<HTMLElement | null>(null)
const subjectFocus = ref(false)
const guestEmailFocus = ref(false)
const guestEmailInputRef = ref<HTMLInputElement | null>(null)
const calendarHeadingExpanded = ref(false)
const subjectTextareaRef = ref<HTMLTextAreaElement | null>(null)
const descriptionFieldRef = ref<InstanceType<typeof CalendarSimpleEditableField> | null>(null)
const locationFieldRef = ref<InstanceType<typeof CalendarSimpleEditableField> | null>(null)
const linkPopup = useCalendarLinkPopupEditable()
/** Legacy typo preserved for CSS class parity (`recivedAnim`). */
const recivedAnim = ref(false)
const whomAnimate = ref('')
let recivedAnimTimeout = 0

useModalFocusTrap(panelRef)

const form = useCalendarEditEventForm()

registerEscapeHandler(() => {
  if (form.dateEdit.value) {
    form.dateEdit.value = false
    return true
  }

  return false
})

const repeatPeriodOptions = [
  { value: CALENDAR_REPEAT_PERIOD.None, labelKey: 'CALENDARWEBCLIENT/LABEL_REPEAT_NEVER' },
  { value: CALENDAR_REPEAT_PERIOD.Daily, labelKey: 'CALENDARWEBCLIENT/LABEL_REPEAT_DAILY' },
  { value: CALENDAR_REPEAT_PERIOD.Weekly, labelKey: 'CALENDARWEBCLIENT/LABEL_REPEAT_WEEKLY' },
  { value: CALENDAR_REPEAT_PERIOD.Monthly, labelKey: 'CALENDARWEBCLIENT/LABEL_REPEAT_MONTHLY' },
  { value: CALENDAR_REPEAT_PERIOD.Yearly, labelKey: 'CALENDARWEBCLIENT/LABEL_REPEAT_YEARLY' },
]

const weekdayOptions = [
  { key: 'MO' as const, labelKey: 'CALENDARWEBCLIENT/LABEL_MON' },
  { key: 'TU' as const, labelKey: 'CALENDARWEBCLIENT/LABEL_TUE' },
  { key: 'WE' as const, labelKey: 'CALENDARWEBCLIENT/LABEL_WED' },
  { key: 'TH' as const, labelKey: 'CALENDARWEBCLIENT/LABEL_THU' },
  { key: 'FR' as const, labelKey: 'CALENDARWEBCLIENT/LABEL_FRI' },
  { key: 'SA' as const, labelKey: 'CALENDARWEBCLIENT/LABEL_SAT' },
  { key: 'SU' as const, labelKey: 'CALENDARWEBCLIENT/LABEL_SUN' },
]

const showSidePanel = computed(
  () =>
    !form.isTask.value &&
    form.moduleConfig.value.allowAppointments &&
    (form.guestsEdit.value || form.attendees.value.length > 0),
)

const timeDropdownItems = computed(() =>
  form.timeOptions.value.map((time) => ({
    value: time.text,
    label: time.text,
  })),
)

const guestSuggestionParams = computed(() => ({
  storage: 'all',
  withoutEmptyEmails: true,
  exceptEmails: [
    ...form.attendees.value.map((attendee) => attendee.email),
    form.owner.value,
  ].filter(Boolean),
}))

const guestSuggestionsEnabled = computed(
  () => guestEmailFocus.value && form.guestEmail.value.trim() !== '',
)

const { suggestions: guestSuggestions } = useGetContactSuggestionsQuery(
  computed(() => form.guestEmail.value),
  guestSuggestionParams,
  guestSuggestionsEnabled,
)

const showAlarmForm = computed(
  () =>
    form.showReminders.value &&
    form.displayedAlarms.value.length > 0 &&
    (form.withDate.value || !form.isTask.value),
)

const selectedCalendarIsSubscribed = computed(
  () => form.selectedCalendar.value?.subscribed === true,
)

const additionalButtons = getCalendarEditEventAdditionalButtons()

provide(calendarEditEventInsertKey, {
  insertHtml(html: string) {
    const descriptionField = descriptionFieldRef.value
    const locationField = locationFieldRef.value

    if (descriptionField?.dataFocus) {
      descriptionField.insertHtml(html)
      return
    }

    if (locationField?.dataFocus) {
      locationField.insertHtml(html)
      return
    }

    locationField?.setCursorAtEnd()
    locationField?.insertHtml(html)
  },
  isEditable: form.isEditable,
})

const ampmTimeFormat = computed(() => !is24HourTimeFormat())

let focusSubjectTimer = 0

function focusNewEventSubject(): void {
  const popup = subjectTextareaRef.value?.closest('.popup')

  if (!popup?.classList.contains('visible')) {
    focusSubjectTimer = window.setTimeout(focusNewEventSubject, 30)
    return
  }

  focusSubjectTimer = window.setTimeout(() => {
    subjectTextareaRef.value?.focus()
  }, 0)
}

onMounted(() => {
  form.initialize(props.options)
  window.setTimeout(resizeSubjectTextarea, 100)
  document.addEventListener('click', closeDateEditFromOutsideClick)

  if (props.options.mode === 'create') {
    focusSubjectTimer = window.setTimeout(focusNewEventSubject, 30)
  }
})

onBeforeUnmount(() => {
  window.clearTimeout(focusSubjectTimer)
  document.removeEventListener('click', closeDateEditFromOutsideClick)
})

watch(
  () => form.subject.value,
  () => {
    void nextTick(resizeSubjectTextarea)
  },
)

const SUBJECT_TEXTAREA_MIN_HEIGHT = 28

function resizeSubjectTextarea(): void {
  const textarea = subjectTextareaRef.value

  if (!textarea) {
    return
  }

  if (textarea.scrollHeight >= 110) {
    return
  }

  textarea.style.height = `${SUBJECT_TEXTAREA_MIN_HEIGHT}px`
  textarea.style.height = `${Math.max(textarea.scrollHeight, SUBJECT_TEXTAREA_MIN_HEIGHT)}px`
}

/** Ports legacy KO extender `disableLinebreaks` on event/task subject. */
function sanitizeSubjectLinebreaks(value: string): string {
  return value.replace(/[\r\n\t]+/gm, ' ')
}

function onSubjectInput(event: Event): void {
  const textarea = event.target as HTMLTextAreaElement
  const sanitized = sanitizeSubjectLinebreaks(textarea.value)

  form.subject.value = sanitized

  if (textarea.value !== sanitized) {
    textarea.value = sanitized
  }

  resizeSubjectTextarea()
}

async function onSave(): Promise<void> {
  if (form.subject.value.trim() === '') {
    await modal.alert({ message: t('CALENDARWEBCLIENT/ERROR_SUBJECT_BLANK') })
    subjectFocus.value = true
    await nextTick()
    subjectTextareaRef.value?.focus()
    return
  }

  const data = form.buildFormData(true)

  if (!data) {
    return
  }

  if (props.options.mode === 'create') {
    await props.options.onSave(data)
    resolve(true)
    return
  }

  await props.options.onSave(data)
  resolve(true)
}

async function onDelete(): Promise<void> {
  const data = form.buildFormData(false)

  if (!data || !props.options.onDelete) {
    return
  }

  await props.options.onDelete(data)
  resolve(true)
}

function cancel(): void {
  linkPopup.closeAllPopups()
  reject()
}

const isDailyOrWeeklyRepeat = computed(
  () =>
    form.repeatPeriod.value === CALENDAR_REPEAT_PERIOD.Daily ||
    form.repeatPeriod.value === CALENDAR_REPEAT_PERIOD.Weekly,
)

function onDatesClick(event: MouseEvent): void {
  if (!form.isEditable.value) {
    return
  }

  event.stopPropagation()
  form.dateEdit.value = !form.dateEdit.value
}

function onSubformClick(event: MouseEvent): void {
  event.stopPropagation()
}

function closeDateEditFromOutsideClick(event: MouseEvent): void {
  if (!form.dateEdit.value) {
    return
  }

  const target = event.target

  if (!(target instanceof Element)) {
    return
  }

  if (target.closest('.dates_form, .row.dates, .dp--menu-wrapper, .dp--menu')) {
    return
  }

  form.dateEdit.value = false
}

function onMainPanelClick(): void {
  if (form.dateEdit.value) {
    form.dateEdit.value = false
  }
}

function onAddTaskDate(): void {
  form.withDate.value = true
}

function onRemoveTaskDate(): void {
  form.withDate.value = false
}

function alarmDropdownItems(alarm: DisplayedAlarm) {
  return form.alarmOptions.value
    .filter((option) => !option.isDisabled || option.value === alarm.value)
    .map((option) => ({
      value: String(option.value),
      label: option.label,
    }))
}

function triggerRecivedAnim(): void {
  recivedAnim.value = true
  window.clearTimeout(recivedAnimTimeout)
  recivedAnimTimeout = window.setTimeout(() => {
    recivedAnimTimeout = 0
    recivedAnim.value = false
  }, 500)
}

function focusGuestEmail(): void {
  guestEmailFocus.value = true
  void nextTick(() => {
    guestEmailInputRef.value?.focus()
  })
}

/** Ports legacy CEditEventPopup.onAddGuestClick */
function addGuestFromInput(): void {
  const raw = form.guestEmail.value
  const parsed = getEmailParts(raw)
  const item = {
    name: parsed.name || '',
    email: parsed.email || raw,
  }
  const isInvited = form.attendees.value.some((attendee) => attendee.email === item.email)

  if (item.email.includes('@') === false) {
    showError(t('CALENDARWEBCLIENT/ERROR_EMAIL_INVALID'))
  } else if (item.email === '') {
    showError(t('CALENDARWEBCLIENT/ERROR_EMAIL_BLANK'))
  } else if (item.email === form.owner.value) {
    triggerRecivedAnim()
  } else if (isInvited) {
    triggerRecivedAnim()
  } else {
    form.attendees.value.push({
      email: item.email,
      name: item.name,
      status: 0,
    })
  }

  whomAnimate.value = item.email
  form.guestEmail.value = ''
  focusGuestEmail()
}

function selectGuestSuggestion(item: ContactSuggestionItem): void {
  form.guestEmail.value = item.email || item.value
  addGuestFromInput()
}

function selectCalendar(calendarId: string): void {
  form.selectedCalendarId.value = calendarId
  calendarHeadingExpanded.value = false
}

function toggleCalendarHeading(): void {
  if (form.calendarsList.value.length > 1 && form.isEditable.value) {
    calendarHeadingExpanded.value = !calendarHeadingExpanded.value
  }
}

function removeGuest(email: string): void {
  form.attendees.value = form.attendees.value.filter((attendee) => attendee.email !== email)
}

async function onAppointmentAction(decision: string): Promise<void> {
  const shouldClose = await form.applyAppointmentAction(decision)

  if (shouldClose) {
    resolve(true)
  }
}

async function onToggleGuests(): Promise<void> {
  if (form.attendees.value.length > 0) {
    try {
      await modal.confirm({
        message: t('CALENDARWEBCLIENT/CONFIRM_REMOVE_ALL_ATTENDEES'),
      })
      form.attendees.value = []
      form.guestsEdit.value = false
      guestEmailFocus.value = false
    } catch {
      return
    }

    return
  }

  form.toggleGuestsPanel()

  if (form.guestsEdit.value) {
    focusGuestEmail()
  } else {
    guestEmailFocus.value = false
  }
}

async function onToggleFirstAlarm(): Promise<void> {
  if (form.displayedAlarms.value.length === 0) {
    form.addFirstAlarm()
    return
  }

  try {
    await modal.confirm({
      message: t('CALENDARWEBCLIENT/CONFIRM_REMOVE_ALL_ALARMS'),
    })
    form.displayedAlarms.value = []
  } catch {
    return
  }
}

function onAlarmValueChange(alarm: DisplayedAlarm, value: number): void {
  alarm.value = value
  form.displayedAlarms.value = [...form.displayedAlarms.value].sort(
    (left, right) => left.value - right.value,
  )
}
</script>

<template>
  <div
    ref="panelRef"
    class="popup_panel"
    :class="{
      show_side_panel: showSidePanel,
      show_left_side_panel: form.isTask.value,
      editable: form.isEditable.value,
      offset: form.dateEdit.value,
    }"
  >
    <div
      v-if="form.dateEdit.value"
      class="mask clear"
      @click="onMainPanelClick"
    />
    <div class="panel_wrap clearfix">
      <div class="left_side_panel fields">
        <div class="fieldset">
          <div class="row name">
            <label
              class="custom_checkbox round"
              :class="{ checked: form.status.value }"
              @click.prevent="form.status.value = !form.status.value"
            >
              <span class="icon" />
              <input v-model="form.status.value" type="checkbox" />
            </label>
          </div>
        </div>
      </div>

      <div class="side_panel fields">
        <div class="fieldset">
          <div v-if="form.organizer.value || form.owner.value" class="row owner">
            <span class="label">{{ t('CALENDARWEBCLIENT/LABEL_HOST') }}:</span>
            <span
              v-if="form.organizer.value !== ''"
              class="value"
              :class="{ recivedAnim: recivedAnim && form.organizer.value === whomAnimate }"
              :title="form.organizer.value"
            >{{ form.organizer.value }}</span>
            <span
              v-else
              class="value"
              :class="{ recivedAnim: recivedAnim && form.owner.value === whomAnimate }"
            >{{ form.owner.value }}</span>
          </div>
          <div v-for="attendee in form.attendees.value" :key="attendee.email" class="row attendees">
            <div class="attender" :class="form.getAttendeeStatusClass(attendee.status)">
              <span
                v-if="form.canEditAttendees.value"
                class="control remove"
                :title="t('COREWEBCLIENT/ACTION_REMOVE')"
                @click="removeGuest(attendee.email)"
              />
              <span
                class="name"
                :class="{ recivedAnim: recivedAnim && attendee.email === whomAnimate }"
              >
                <span
                  class="icon status"
                  :title="form.getAttenderTextStatus(attendee.status)"
                />
                <span v-if="attendee.name !== ''" class="text" :title="attendee.email">{{
                  attendee.name
                }}</span>
                <span v-else class="text">{{ attendee.email }}</span>
              </span>
            </div>
          </div>
          <div
            v-if="form.canEditAttendees.value"
            class="row add_attender"
            :class="{ focused: guestEmailFocus }"
          >
            <span
              class="control add"
              :title="t('CALENDARWEBCLIENT/ACTION_ADD_GUESTS')"
              @click="addGuestFromInput"
            />
            <label
              v-show="form.guestEmail.value === ''"
              class="label placeholder"
              for="add_attender_input"
            >
              {{ t('CALENDARWEBCLIENT/LABEL_EMAIL_OR_NAME') }}
            </label>
            <input
              id="add_attender_input"
              ref="guestEmailInputRef"
              v-model="form.guestEmail.value"
              class="value input"
              type="text"
              spellcheck="false"
              autocomplete="on"
              @focus="guestEmailFocus = true"
              @blur="guestEmailFocus = false"
              @keydown.enter.prevent="addGuestFromInput"
            />
            <ul
              v-if="guestSuggestionsEnabled && guestSuggestions.length > 0"
              class="ui-autocomplete ui-menu ui-widget ui-widget-content ui-front autocomplete-simple"
            >
              <li
                v-for="item in guestSuggestions"
                :key="item.id || item.value"
                class="ui-menu-item"
              >
                <a href="#" @mousedown.prevent="selectGuestSuggestion(item)">
                  <span class="menu-item-label">{{ item.label }}</span>
                </a>
              </li>
            </ul>
          </div>
          <div v-if="form.isAppointmentButtonsVisible.value" class="row appointment">
            <div class="buttons">
              <span
                class="button button_decision"
                :class="{ selected_button: form.attenderStatus.value === ICAL_CONFIG_INT.Accepted }"
                @click="onAppointmentAction(ICAL_CONFIG.Accepted)"
              >
                {{ t('CALENDARWEBCLIENT/ACTION_ACCEPT_APPOINTMENT') }}
              </span>
              <span
                class="button button_decision"
                :class="{ selected_button: form.attenderStatus.value === ICAL_CONFIG_INT.Tentative }"
                @click="onAppointmentAction(ICAL_CONFIG.Tentative)"
              >
                {{ t('CALENDARWEBCLIENT/ACTION_TENTATIVE_APPOINTMENT') }}
              </span>
              <span
                class="button button_decision"
                :class="{ selected_button: form.attenderStatus.value === ICAL_CONFIG_INT.Declined }"
                @click="onAppointmentAction(ICAL_CONFIG.Declined)"
              >
                {{ t('CALENDARWEBCLIENT/ACTION_DECLINE_APPOINTMENT') }}
              </span>
            </div>
          </div>
        </div>
      </div>

      <div class="main_panel">
        <span v-if="form.attendees.value.length > 0" class="icon appointment" />
        <span class="close" @click="cancel" />
        <span
          class="popup_heading"
          :style="{ backgroundColor: form.calendarColor.value }"
          :class="{
            calendar_selector: form.calendarsList.value.length > 1 && form.isEditable.value,
            expand: calendarHeadingExpanded,
          }"
          @click="toggleCalendarHeading"
        >
          <span class="current">
            <span v-fade-color="form.calendarColor.value">
              {{
                form.calendarsList.value.find((calendar) => calendar.id === form.selectedCalendarId.value)
                  ?.name
              }}
            </span>
          </span>
          <span
            v-if="form.calendarsList.value.length > 1 && form.isEditable.value"
            class="dropdown calendar_dropdown"
          >
            <span class="dropdown_helper">
              <span class="dropdown_arrow"><span /></span>
              <span class="dropdown_content">
                <span
                  v-for="calendar in form.calendarsList.value"
                  v-show="calendar.id !== form.selectedCalendarId.value"
                  :key="calendar.id"
                  class="item"
                  :style="{ backgroundColor: calendar.color }"
                  @click.stop="selectCalendar(calendar.id)"
                >
                  {{ calendar.name }}
                </span>
              </span>
            </span>
          </span>
        </span>

        <div class="fields">
          <div class="fieldset">
            <div
              v-if="form.withDate.value || !form.isTask.value"
              class="row dates"
              data-test-id="calendar-event-dates"
              :class="{ editable: form.isEditable.value }"
              @click="onDatesClick"
            >
              <span class="value">{{ form.datesRowLabel.value }}</span>
            </div>
            <span
              v-if="form.withDate.value && form.isTask.value && form.repeatPeriod.value === CALENDAR_REPEAT_PERIOD.None"
              class="dates close"
              style="float: none"
              :title="t('CALENDARWEBCLIENT/ACTION_REMOVE_DATE')"
              @click="onRemoveTaskDate"
            />
            <div
              v-if="!form.withDate.value && form.isTask.value"
              class="row dates"
              @click="onAddTaskDate"
            >
              <a>{{ t('CALENDARWEBCLIENT/ACTION_ADD_DATE') }}</a>
            </div>

            <span
              :class="{ repeat: form.repeatPeriod.value !== CALENDAR_REPEAT_PERIOD.None }"
              v-tooltip="'CALENDARWEBCLIENT/INFO_RECURRING_EVENT'"
            />

            <div v-if="form.dateEdit.value" class="subforms" @click="onSubformClick">
              <div class="dates_form">
                <div class="form_content">
                  <div class="row" :class="{ ampm_time: ampmTimeFormat }">
                    <AppDatePicker
                      v-model="form.startDate.value"
                      input-variant="plain"
                      :teleport="false"
                    />
                    <DropdownSelector
                      v-if="!form.allDay.value"
                      v-model="form.startTime.value"
                      :items="timeDropdownItems"
                    >
                      <template #selected>
                        <input
                          class="value time input"
                          data-test-id="calendar-event-start-time"
                          type="text"
                          spellcheck="false"
                          readonly
                          :value="form.startTime.value"
                        />
                      </template>
                    </DropdownSelector>
                    <AppDatePicker
                      v-model="form.endDate.value"
                      input-variant="plain"
                      :teleport="false"
                    />
                    <DropdownSelector
                      v-if="!form.allDay.value"
                      v-model="form.endTime.value"
                      :items="timeDropdownItems"
                    >
                      <template #selected>
                        <input
                          class="value time input"
                          type="text"
                          spellcheck="false"
                          readonly
                          :value="form.endTime.value"
                        />
                      </template>
                    </DropdownSelector>
                  </div>
                  <div class="row allday">
                    <label class="custom_checkbox" :class="{ checked: form.allDay.value }">
                      <span class="icon" />
                      <input
                        v-model="form.allDay.value"
                        type="checkbox"
                        data-test-id="calendar-event-allday"
                      />
                    </label>
                    <label>{{ t('CALENDARWEBCLIENT/LABEL_ALL_DAY') }}</label>
                  </div>
                  <div
                    v-if="form.allEvents.value === CALENDAR_EDIT_RECURRENCE.AllEvents"
                    class="repeat_panel"
                  >
                    <div class="row">
                      <span class="label">{{ t('CALENDARWEBCLIENT/LABEL_REPEATS') }}</span>
                      <select v-model.number="form.repeatPeriod.value" class="value input">
                        <option
                          v-for="option in repeatPeriodOptions"
                          :key="option.value"
                          :value="option.value"
                        >
                          {{ t(option.labelKey) }}
                        </option>
                      </select>

                      <span v-show="form.repeatPeriod.value === CALENDAR_REPEAT_PERIOD.Weekly">
                        <span class="label">{{ t('CALENDARWEBCLIENT/LABEL_REPEAT_WEEKLY_ON_DAYS') }}</span>
                        <span class="custom_switcher">
                          <label
                            v-for="day in weekdayOptions"
                            :key="day.key"
                            :class="{ checked: form.weekdayFlags.value[day.key] }"
                          >
                            <span class="text">{{ t(day.labelKey) }}</span>
                            <input v-model="form.weekdayFlags.value[day.key]" type="checkbox" />
                          </label>
                        </span>
                      </span>

                      <span
                        v-show="
                          form.repeatPeriod.value === CALENDAR_REPEAT_PERIOD.Monthly &&
                          !form.allDay.value
                        "
                      >
                        <span class="value">{{ form.monthlyDayText.value }}</span>
                      </span>

                      <span
                        v-show="
                          form.repeatPeriod.value === CALENDAR_REPEAT_PERIOD.Yearly &&
                          !form.allDay.value
                        "
                      >
                        <span class="value">{{ form.yearlyDayText.value }}</span>
                      </span>

                      <span
                        :class="{
                          row_weeks: form.repeatPeriod.value === CALENDAR_REPEAT_PERIOD.Weekly,
                        }"
                      >
                        <label
                          v-show="isDailyOrWeeklyRepeat"
                          class="custom_radio"
                          :class="{ checked: form.repeatAlways.value === CALENDAR_ALWAYS.Enable }"
                        >
                          <input
                            id="always_repeat"
                            type="radio"
                            name="always"
                            :checked="form.repeatAlways.value === CALENDAR_ALWAYS.Enable"
                            @change="form.repeatAlways.value = CALENDAR_ALWAYS.Enable"
                          />
                          <span class="icon" />
                        </label>
                        <label
                          v-show="isDailyOrWeeklyRepeat"
                          for="always_repeat"
                          class="label"
                        >
                          {{ t('CALENDARWEBCLIENT/LABEL_REPEAT_ALWAYS') }}
                        </label>

                        <label
                          v-show="isDailyOrWeeklyRepeat"
                          class="custom_radio"
                          :class="{ checked: form.repeatAlways.value === CALENDAR_ALWAYS.Disable }"
                        >
                          <input
                            id="repeat_until"
                            type="radio"
                            name="always"
                            :checked="form.repeatAlways.value === CALENDAR_ALWAYS.Disable"
                            @change="form.repeatAlways.value = CALENDAR_ALWAYS.Disable"
                          />
                          <span class="icon" />
                        </label>
                        <label
                          v-show="isDailyOrWeeklyRepeat"
                          for="repeat_until"
                          class="label"
                        >
                          {{ t('CALENDARWEBCLIENT/LABEL_REPEAT_UNTIL') }}
                        </label>

                        <span v-show="isDailyOrWeeklyRepeat">
                          <AppDatePicker
                            v-model="form.repeatEndDate.value"
                            input-variant="plain"
                            :teleport="false"
                          />
                        </span>
                      </span>
                    </div>
                  </div>
                </div>
                <span class="form_arrow" />
              </div>
            </div>
          </div>

          <div class="fieldset main">
            <div
              class="row name"
              :class="{
                focused: subjectFocus,
                filled: form.subject.value.length > 0,
              }"
            >
              <label class="label placeholder" for="calendar_event_subject">
                {{ t('CALENDARWEBCLIENT/LABEL_SUBJECT') }}
              </label>
              <div class="value scrollable_field">
                <div class="scroll-inner">
                  <textarea
                    id="calendar_event_subject"
                    ref="subjectTextareaRef"
                    class="input autosize"
                    data-test-id="calendar-event-subject"
                    rows="1"
                    spellcheck="false"
                    :value="form.subject.value"
                    :readonly="!form.isEditable.value"
                    :style="{
                      textDecoration:
                        form.status.value && form.isTask.value ? 'line-through' : 'none',
                    }"
                    @focus="subjectFocus = true"
                    @blur="subjectFocus = false"
                    @keydown.enter.prevent
                    @input="onSubjectInput"
                  />
                </div>
              </div>
            </div>

            <CalendarSimpleEditableField
              ref="descriptionFieldRef"
              v-model="form.description.value"
              row-class="description"
              :is-editable="form.isEditable.value"
              :placeholder="t('CALENDARWEBCLIENT/LABEL_DESCRIPTION')"
              :link-popup="linkPopup"
              :allow-edit-links="true"
            />

            <CalendarSimpleEditableField
              ref="locationFieldRef"
              v-model="form.location.value"
              row-class="location"
              :is-editable="form.isEditable.value"
              :placeholder="t('CALENDARWEBCLIENT/LABEL_LOCATION')"
              :link-popup="linkPopup"
              :allow-edit-links="true"
            />

            <CalendarLinkPopupEditable :api="linkPopup" />

            <div v-if="form.allowSetPrivateEvent.value" class="row private_event">
              <label class="custom_checkbox" :class="{ checked: form.isPrivateEvent.value }">
                <span class="icon" />
                <input v-model="form.isPrivateEvent.value" type="checkbox" />
              </label>
              <label>{{ t('CALENDARWEBCLIENT/LABEL_PRIVATE_EVENT') }}</label>
            </div>
          </div>

          <div class="alarms_helper">
            <div v-for="alarm in form.displayedAlarms.value" :key="alarm.value" />
          </div>

          <div class="buttons clearfix">
            <div class="subforms" @click="onSubformClick">
              <div v-if="showAlarmForm" class="alarm_form">
                <div class="form_content">
                  <div class="alarms">
                    <span
                      v-for="alarm in form.displayedAlarms.value"
                      :key="alarm.value"
                      class="item alarm"
                    >
                      <span
                        v-if="form.isEditableReminders.value"
                        class="link remove"
                        @click="form.removeAlarm(alarm)"
                      >
                        {{ t('CALENDARWEBCLIENT/ACTION_REMOVE_ALARM') }}
                      </span>
                      <template
                        v-for="(part, index) in form.reminderPhraseParts.value"
                        :key="index"
                      >
                        <span v-if="part !== 'REMINDERS'" class="part">{{ part }}</span>
                        <template v-else>
                          <span v-if="!form.isEditableReminders.value" class="value">
                            {{ getReminderFriendlyTitle(alarm.value) }}
                          </span>
                          <DropdownSelector
                            v-else
                            :model-value="String(alarm.value)"
                            :items="alarmDropdownItems(alarm)"
                            @update:model-value="
                              onAlarmValueChange(alarm, Number($event))
                            "
                          >
                            <template #selected>
                              <span class="link value">
                                {{ getReminderFriendlyTitle(alarm.value) }}
                              </span>
                            </template>
                          </DropdownSelector>
                        </template>
                      </template>
                    </span>
                  </div>
                  <span
                    v-if="form.isEditableReminders.value && form.displayedAlarms.value.length < 5"
                    class="link"
                    @click="form.addAlarm()"
                  >
                    {{ t('CALENDARWEBCLIENT/ACTION_NEW_ALARM') }}
                  </span>
                </div>
                <span
                  class="form_arrow"
                  :class="{ arrorw_with_appointmens: form.moduleConfig.value.allowAppointments }"
                />
              </div>
            </div>

            <div v-if="!selectedCalendarIsSubscribed" class="additional_buttons">
              <component
                :is="button.component"
                v-for="button in additionalButtons"
                :key="button.id"
              />
              <span
                v-if="form.moduleConfig.value.allowTasks && form.allowConvertEventToTask.value"
                class="item task"
                :class="{ selected: form.isTask.value }"
                :title="t('CALENDARWEBCLIENT/LABEL_THIS_IS_A_TASK')"
                @click="form.switchTask(!form.isTask.value)"
              >
                <span class="icon" />
                <span class="text">{{ t('CALENDARWEBCLIENT/LABEL_THIS_IS_A_TASK') }}</span>
              </span>
              <span
                v-if="form.isEditableReminders.value && (form.withDate.value || !form.isTask.value)"
                class="item alarm"
                :class="{
                  selected: form.displayedAlarms.value.length > 0,
                  readonly: !form.isEditableReminders.value,
                }"
                :title="t('CALENDARWEBCLIENT/ACTION_ADD_FIRST_ALARM')"
                @click="form.isEditableReminders.value ? onToggleFirstAlarm() : undefined"
              >
                <span class="icon" />
                <span class="text">{{ t('CALENDARWEBCLIENT/ACTION_ADD_FIRST_ALARM') }}</span>
              </span>
              <span
                v-if="form.isEditable.value && form.moduleConfig.value.allowAppointments && !form.isTask.value"
                class="item guests"
                :class="{
                  selected: form.guestsEdit.value || form.attendees.value.length > 0,
                }"
                :title="t('CALENDARWEBCLIENT/ACTION_EDIT_GUESTS')"
                @click="onToggleGuests"
              >
                <span class="icon" />
                <span class="arrow" />
                <span class="text">{{ t('CALENDARWEBCLIENT/ACTION_EDIT_GUESTS') }}</span>
              </span>
            </div>

            <span
              v-if="form.isEditable.value || form.isEditableReminders.value"
              class="button"
              data-test-id="calendar-event-save"
              @click="onSave"
            >
              {{ t('COREWEBCLIENT/ACTION_SAVE') }}
            </span>
            <span
              v-if="form.isEditForm.value && form.canDeleteEvent.value"
              class="link remove"
              data-test-id="calendar-event-delete"
              @click="onDelete"
            >
              {{ t('COREWEBCLIENT/ACTION_REMOVE') }}
            </span>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
