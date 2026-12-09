import { useMutation } from '@tanstack/vue-query'

import { postCalendarMethod } from '../utils/calendarApi'

export function useUpdateAttendeeStatusMutation() {
  return useMutation({
    mutationFn: (parameters: Record<string, unknown>) => postCalendarMethod('UpdateAttendeeStatus', parameters, 'Calendar'),
  })
}
