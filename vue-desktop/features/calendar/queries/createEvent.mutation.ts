import { useMutation } from '@tanstack/vue-query'

import type { CalendarEventApiParams } from '../utils/calendarEventParams'
import type { CreateEventResult } from '../utils/calendarEventsOptimistic'
import { postCalendarMethod } from '../utils/calendarApi'

export function useCreateCalendarEventMutation() {
  return useMutation({
    mutationFn: async (parameters: CalendarEventApiParams) => {
      const result = await postCalendarMethod(
        'CreateEvent',
        parameters as unknown as Record<string, unknown>,
        'Calendar',
      )

      if (!result || typeof result !== 'object') {
        throw new Error('Create event returned invalid data')
      }

      return result as CreateEventResult
    },
  })
}
