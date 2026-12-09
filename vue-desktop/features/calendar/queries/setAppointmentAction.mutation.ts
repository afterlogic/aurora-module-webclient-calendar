import { useMutation } from '@tanstack/vue-query'

import { postCalendarMethod } from '../utils/calendarApi'

export function useSetAppointmentActionMutation() {
  return useMutation({
    mutationFn: (parameters: Record<string, unknown>) => postCalendarMethod('SetAppointmentAction', parameters, 'CalendarMeetingsPlugin'),
  })
}
