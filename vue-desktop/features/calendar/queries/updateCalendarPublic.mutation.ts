import { useMutation } from '@tanstack/vue-query'

import { postCalendarMethod } from '../utils/calendarApi'

export interface UpdateCalendarPublicParameters extends Record<string, unknown> {
  Id: string
  IsPublic: number
}

export function useUpdateCalendarPublicMutation() {
  return useMutation({
    mutationFn: (parameters: UpdateCalendarPublicParameters) => postCalendarMethod('UpdateCalendarPublic', parameters, 'Calendar'),
  })
}
