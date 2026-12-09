import { useMutation } from '@tanstack/vue-query'

import { postCalendarMethod } from '../utils/calendarApi'

export interface UpdateCalendarParameters extends Record<string, unknown> {
  Id: string
  Name: string
  Description: string
  Color: string
}

export function useUpdateCalendarMutation() {
  return useMutation({
    mutationFn: (parameters: UpdateCalendarParameters) => postCalendarMethod('UpdateCalendar', parameters, 'Calendar'),
  })
}
