import { useMutation } from '@tanstack/vue-query'

import { postCalendarMethod } from '../utils/calendarApi'

export interface UpdateCalendarSettingsParameters extends Record<string, unknown> {
  HighlightWorkingDays: boolean
  HighlightWorkingHours: boolean
  ShowWeekNumbers: boolean
  WorkdayStarts: number
  WorkdayEnds: number
  WeekStartsOn: number
  DefaultTab: number
  DefaultReminders: number[]
}

export function useUpdateCalendarSettingsMutation() {
  return useMutation({
    mutationFn: async (parameters: UpdateCalendarSettingsParameters) => {
      return postCalendarMethod('UpdateSettings', parameters)
    },
  })
}
