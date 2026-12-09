import { useMutation } from '@tanstack/vue-query'

import { postCalendarMethod } from '../utils/calendarApi'

export interface UpdateSubscribedCalendarParameters extends Record<string, unknown> {
  Id: string
  Name: string
  Description: string
  Color: string
  Source: string
}

export function useUpdateSubscribedCalendarMutation() {
  return useMutation({
    mutationFn: (parameters: UpdateSubscribedCalendarParameters) => postCalendarMethod('UpdateSubscribedCalendar', parameters, 'Calendar'),
  })
}
