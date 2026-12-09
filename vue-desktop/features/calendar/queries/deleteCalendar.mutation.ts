import { useMutation } from '@tanstack/vue-query'

import { postCalendarMethod } from '../utils/calendarApi'

export interface DeleteCalendarParameters extends Record<string, unknown> {
  Id: string
}

export function useDeleteCalendarMutation() {
  return useMutation({
    mutationFn: (parameters: DeleteCalendarParameters) => postCalendarMethod('DeleteCalendar', parameters, 'Calendar'),
  })
}
