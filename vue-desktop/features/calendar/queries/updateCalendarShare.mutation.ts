import { useMutation } from '@tanstack/vue-query'

import { postCalendarMethod } from '../utils/calendarApi'

export interface UpdateCalendarShareParameters extends Record<string, unknown> {
  Id: string
  IsPublic: number
  Shares: string
  ShareToAll: number
  ShareToAllAccess: number
}

export function useUpdateCalendarShareMutation() {
  return useMutation({
    mutationFn: (parameters: UpdateCalendarShareParameters) => postCalendarMethod('UpdateCalendarShare', parameters, 'Calendar'),
  })
}
