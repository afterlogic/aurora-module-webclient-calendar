import { useMutation } from '@tanstack/vue-query'

import { postCalendarMethod } from '../utils/calendarApi'

export function useAddEventsFromFileMutation() {
  return useMutation({
    mutationFn: (parameters: Record<string, unknown>) => postCalendarMethod('AddEventsFromFile', parameters, 'Calendar'),
  })
}
