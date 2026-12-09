import { useMutation } from '@tanstack/vue-query'

import type { CalendarEventApiParams } from '../utils/calendarEventParams'
import { postCalendarMethod } from '../utils/calendarApi'

export function useDeleteCalendarEventMutation() {
  return useMutation({
    mutationFn: (parameters: CalendarEventApiParams) =>
      postCalendarMethod(
        'DeleteEvent',
        parameters as unknown as Record<string, unknown>,
        'Calendar',
      ),
  })
}
