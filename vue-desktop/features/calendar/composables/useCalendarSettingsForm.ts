import { computed, ref } from 'vue'

import { useReportPanel } from '@/commons/composables/useReportPanel'
import { t } from '@/commons/i18n/i18n'

import { useSettingsTabLifecycle } from '@/features/settings/composables/useSettingsTabLifecycle'

import { useCalendarSettings } from './useCalendarSettings'
import { useUpdateCalendarSettingsMutation } from '../queries/updateCalendarSettings.mutation'
import { CALENDAR_DEFAULT_TAB, type CalendarReminderOption } from '../types/calendarSettings'
import {
  buildCalendarReminderLabel,
  getCalendarTimeListStepHour,
  getClosestCalendarTimeValue,
} from '../utils/calendarTimeList'
import { updateCalendarSettingsInBootstrap } from '../utils/updateCalendarBootstrapSettings'

const CALENDAR_SETTINGS_TAB_NAME = 'calendar'

export function useCalendarSettingsForm() {
  const { settings: savedSettings } = useCalendarSettings()
  const updateSettingsMutation = useUpdateCalendarSettingsMutation()
  const { showReport } = useReportPanel()

  const highlightWorkingDays = ref(savedSettings.value.highlightWorkingDays)
  const highlightWorkingHours = ref(savedSettings.value.highlightWorkingHours)
  const showWeekNumbers = ref(savedSettings.value.showWeekNumbers)
  const workdayStarts = ref(
    getClosestCalendarTimeValue(
      getCalendarTimeListStepHour(),
      savedSettings.value.workdayStarts === 0 ? 24 : savedSettings.value.workdayStarts,
    ),
  )
  const workdayEnds = ref(
    getClosestCalendarTimeValue(
      getCalendarTimeListStepHour(),
      savedSettings.value.workdayEnds === 0 ? 24 : savedSettings.value.workdayEnds,
    ),
  )
  const weekStartsOn = ref(savedSettings.value.weekStartsOn)
  const defaultTab = ref(savedSettings.value.defaultTab)
  const selectedReminders = ref<number[]>([...savedSettings.value.defaultReminders])
  const selectedReminderToAdd = ref<number | ''>('')

  const availableTimes = computed(() => getCalendarTimeListStepHour())
  const allowDefaultReminders = computed(() => savedSettings.value.allowDefaultReminders)
  const showWeekNumbersAcceptable = computed(() => weekStartsOn.value === 1)

  const reminderOptions = computed((): CalendarReminderOption[] => {
    const saved = savedSettings.value
    const values = new Set([...saved.defaultReminders, ...saved.reminderValuesInMinutes])

    return [...values]
      .sort((left, right) => left - right)
      .map((value) => ({
        value,
        label: buildCalendarReminderLabel(value),
        selected: selectedReminders.value.includes(value),
      }))
  })

  const selectedReminderOptions = computed(() =>
    reminderOptions.value.filter((option) => option.selected),
  )

  const displayReminderSelector = computed(() => selectedReminderOptions.value.length <= 4)

  const availableReminderOptions = computed(() =>
    reminderOptions.value.filter((option) => !option.selected),
  )

  const isSaving = computed(() => updateSettingsMutation.isPending.value)

  function revert(): void {
    const saved = savedSettings.value

    highlightWorkingDays.value = saved.highlightWorkingDays
    highlightWorkingHours.value = saved.highlightWorkingHours
    showWeekNumbers.value = saved.showWeekNumbers
    workdayStarts.value = getClosestCalendarTimeValue(
      availableTimes.value,
      saved.workdayStarts === 0 ? 24 : saved.workdayStarts,
    )
    workdayEnds.value = getClosestCalendarTimeValue(
      availableTimes.value,
      saved.workdayEnds === 0 ? 24 : saved.workdayEnds,
    )
    weekStartsOn.value = saved.weekStartsOn
    defaultTab.value = saved.defaultTab
    selectedReminders.value = [...saved.defaultReminders]
    selectedReminderToAdd.value = ''
  }

  function hasUnsavedChanges(): boolean {
    const saved = savedSettings.value

    return (
      highlightWorkingDays.value !== saved.highlightWorkingDays ||
      highlightWorkingHours.value !== saved.highlightWorkingHours ||
      showWeekNumbers.value !== saved.showWeekNumbers ||
      workdayStarts.value !==
        getClosestCalendarTimeValue(
          availableTimes.value,
          saved.workdayStarts === 0 ? 24 : saved.workdayStarts,
        ) ||
      workdayEnds.value !==
        getClosestCalendarTimeValue(
          availableTimes.value,
          saved.workdayEnds === 0 ? 24 : saved.workdayEnds,
        ) ||
      weekStartsOn.value !== saved.weekStartsOn ||
      defaultTab.value !== saved.defaultTab ||
      selectedReminders.value.join(',') !== saved.defaultReminders.join(',')
    )
  }

  function onShow(): void {
    revert()
  }

  function removeReminder(value: number): void {
    selectedReminders.value = selectedReminders.value.filter((entry) => entry !== value)
  }

  function addReminder(value: number): void {
    if (!selectedReminders.value.includes(value)) {
      selectedReminders.value = [...selectedReminders.value, value].sort((left, right) => left - right)
    }

    selectedReminderToAdd.value = ''
  }

  function onSelectedReminderChange(value: number | ''): void {
    if (value === '' || !Number.isFinite(value) || value <= 0) {
      return
    }

    addReminder(value)
  }

  async function save(): Promise<void> {
    if (!hasUnsavedChanges()) {
      return
    }

    const parameters = {
      HighlightWorkingDays: highlightWorkingDays.value,
      HighlightWorkingHours: highlightWorkingHours.value,
      ShowWeekNumbers: showWeekNumbers.value,
      WorkdayStarts: workdayStarts.value === 24 ? 0 : workdayStarts.value,
      WorkdayEnds: workdayEnds.value === 24 ? 0 : workdayEnds.value,
      WeekStartsOn: weekStartsOn.value,
      DefaultTab: defaultTab.value,
      DefaultReminders: selectedReminders.value.filter(
        (entry) => Number.isFinite(entry) && entry > 0,
      ),
    }

    try {
      await updateSettingsMutation.mutateAsync(parameters)

      updateCalendarSettingsInBootstrap({
        highlightWorkingDays: parameters.HighlightWorkingDays,
        highlightWorkingHours: parameters.HighlightWorkingHours,
        showWeekNumbers: parameters.ShowWeekNumbers,
        workdayStarts: parameters.WorkdayStarts,
        workdayEnds: parameters.WorkdayEnds,
        weekStartsOn: parameters.WeekStartsOn,
        defaultTab: parameters.DefaultTab as typeof savedSettings.value.defaultTab,
        defaultReminders: parameters.DefaultReminders,
      })

      showReport(t('COREWEBCLIENT/REPORT_SETTINGS_UPDATE_SUCCESS'))
    } catch {
      // Error already shown by API wrapper.
    }
  }

  useSettingsTabLifecycle(CALENDAR_SETTINGS_TAB_NAME, {
    hasUnsavedChanges,
    revert,
    onShow,
  })

  return {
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
    calendarDefaultTab: CALENDAR_DEFAULT_TAB,
    isSaving,
    removeReminder,
    onSelectedReminderChange,
    save,
  }
}
