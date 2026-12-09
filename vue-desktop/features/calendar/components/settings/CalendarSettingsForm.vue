<script setup lang="ts">
import { t } from '@/commons/i18n/i18n'

import { useCalendarSettingsForm } from '../../composables/useCalendarSettingsForm'

const {
  highlightWorkingDays,
  highlightWorkingHours,
  showWeekNumbers,
  workdayStarts,
  workdayEnds,
  weekStartsOn,
  defaultTab,
  availableTimes,
  allowDefaultReminders,
  showWeekNumbersAcceptable,
  selectedReminderOptions,
  displayReminderSelector,
  availableReminderOptions,
  selectedReminderToAdd,
  calendarDefaultTab,
  isSaving,
  removeReminder,
  onSelectedReminderChange,
  save,
} = useCalendarSettingsForm()
</script>

<template>
  <div class="panel_top">
    <h2 class="settings_heading">
      {{ t('CALENDARWEBCLIENT/HEADING_SETTINGS_TAB') }}
    </h2>
  </div>
  <div class="panel_center">
    <div class="fields">
      <div class="fieldset">
        <div class="row workday">
          <span class="label">{{ t('CALENDARWEBCLIENT/LABEL_WORKDAY_STARTS') }}</span>
          <span class="value">
            <select v-model.number="workdayStarts" class="input start">
              <option
                v-for="time in availableTimes"
                :key="time.value"
                :value="time.value"
              >
                {{ time.text }}
              </option>
            </select>{{ ' ' }}<span>{{ t('CALENDARWEBCLIENT/LABEL_WORKDAY_ENDS') }}</span>{{ ' ' }}<select v-model.number="workdayEnds" class="input end">
              <option
                v-for="time in availableTimes"
                :key="time.value"
                :value="time.value"
              >
                {{ time.text }}
              </option>
            </select>
          </span>
        </div>

        <div class="row">
          <span class="label"></span>
          <span class="value">
            <label class="custom_checkbox" :class="{ checked: highlightWorkingHours }">
              <span class="icon"></span>
              <input id="showWorkday" v-model="highlightWorkingHours" type="checkbox" />
            </label>{{ ' ' }}<label for="showWorkday">{{ t('CALENDARWEBCLIENT/LABEL_SHOW_WORKDAY') }}</label>
          </span>
        </div>

        <div class="row">
          <span class="label">{{ t('CALENDARWEBCLIENT/LABEL_WEEK_STARTS_ON') }}</span>
          <span class="value">
            <select v-model.number="weekStartsOn" class="input">
              <option :value="6">{{ t('CALENDARWEBCLIENT/LABEL_SATURDAY') }}</option>
              <option :value="0">{{ t('CALENDARWEBCLIENT/LABEL_SUNDAY') }}</option>
              <option :value="1">{{ t('CALENDARWEBCLIENT/LABEL_MONDAY') }}</option>
            </select>
          </span>
        </div>

        <div class="row">
          <span class="label"></span>
          <span class="value">
            <label class="custom_checkbox" :class="{ checked: highlightWorkingDays }">
              <span class="icon"></span>
              <input id="showWeekends" v-model="highlightWorkingDays" type="checkbox" />
            </label>{{ ' ' }}<label for="showWeekends">{{ t('CALENDARWEBCLIENT/LABEL_HIGHLIGHT_WORK_DAYS') }}</label>
          </span>
        </div>

        <div class="row" :class="{ disabled: !showWeekNumbersAcceptable }">
          <span class="label"></span>
          <span class="value">
            <label class="custom_checkbox" :class="{ checked: showWeekNumbers }">
              <span class="icon"></span>
              <input
                id="showWeekNumbers"
                v-model="showWeekNumbers"
                type="checkbox"
                :disabled="!showWeekNumbersAcceptable"
              />
            </label>{{ ' ' }}<label for="showWeekNumbers">{{ t('CALENDARWEBCLIENT/LABEL_SHOW_WEEK_NUMBERS') }}</label>
          </span>
        </div>
        <div class="hint row">
          <span class="label"></span>
          <span class="value">{{ t('CALENDARWEBCLIENT/HINT_SHOW_WEEK_NUMBERS') }}</span>
        </div>

        <div class="row">
          <span class="label">{{ t('CALENDARWEBCLIENT/LABEL_DEFAULT_TAB') }}</span>
          <span class="value">
            <label class="custom_radio" :class="{ checked: defaultTab === calendarDefaultTab.Day }">
              <span class="icon"></span>
              <input
                id="tab_day"
                v-model.number="defaultTab"
                type="radio"
                name="calendar_default_tab"
                :value="calendarDefaultTab.Day"
              />
            </label>{{ ' ' }}<label for="tab_day">{{ t('COREWEBCLIENT/LABEL_DAY') }}</label>{{ ' ' }}<label class="custom_radio" :class="{ checked: defaultTab === calendarDefaultTab.Week }">
              <span class="icon"></span>{{ ' ' }}<input
                id="tab_week"
                v-model.number="defaultTab"
                type="radio"
                name="calendar_default_tab"
                :value="calendarDefaultTab.Week"
              />
            </label>{{ ' ' }}<label for="tab_week">{{ t('CALENDARWEBCLIENT/LABEL_WEEK') }}</label>{{ ' ' }}<label class="custom_radio" :class="{ checked: defaultTab === calendarDefaultTab.Month }">
              <span class="icon"></span>{{ ' ' }}<input
                id="tab_month"
                v-model.number="defaultTab"
                type="radio"
                name="calendar_default_tab"
                :value="calendarDefaultTab.Month"
              />
            </label>{{ ' ' }}<label for="tab_month">{{ t('COREWEBCLIENT/LABEL_MONTH') }}</label>
          </span>
        </div>

        <div v-show="allowDefaultReminders" class="row default_reminders">
          <span class="label">{{ t('CALENDARWEBCLIENT/LABEL_DEFAULT_REMINDERS') }}</span>
          <span class="value">
            <span
              v-show="selectedReminderOptions.length > 0"
              class="value reminder_list items_list simple_list"
            >
              <label
                v-for="option in selectedReminderOptions"
                :key="option.value"
                class="item reminder_item"
              >
                <span class="title name">{{ option.label }}</span>
                <span class="link delete" @click="removeReminder(option.value)">
                  {{ t('COREWEBCLIENT/ACTION_REMOVE') }}
                </span>
              </label>
            </span>
            <select
              v-show="displayReminderSelector"
              v-model="selectedReminderToAdd"
              class="input"
              @change="onSelectedReminderChange(Number(selectedReminderToAdd))"
            >
              <option value="">
                {{ t('CALENDARWEBCLIENT/LABEL_DEFAULT_REMINDERS_SELECT_OPTION') }}
              </option>
              <option
                v-for="option in availableReminderOptions"
                :key="option.value"
                :value="option.value"
              >
                {{ option.label }}
              </option>
            </select>
          </span>
        </div>
      </div>

      <div class="buttons">
        <span v-if="!isSaving" class="button" @click="save()">
          <span>{{ t('COREWEBCLIENT/ACTION_SAVE') }}</span>
        </span>
        <span v-else class="button">
          <span>{{ t('COREWEBCLIENT/ACTION_SAVE_IN_PROGRESS') }}</span>
        </span>
      </div>
    </div>
  </div>
</template>
