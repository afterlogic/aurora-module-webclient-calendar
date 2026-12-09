import { useMutation } from '@tanstack/vue-query'

import { postCalendarMethod } from '../utils/calendarApi'

export interface UpdateCalendarColorParameters extends Record<string, unknown> {
  Id: string
  Color: string
}

export function useUpdateCalendarColorMutation() {
  return useMutation({
    mutationFn: (parameters: UpdateCalendarColorParameters) => postCalendarMethod('UpdateCalendarColor', parameters, 'Calendar'),
  })
}
