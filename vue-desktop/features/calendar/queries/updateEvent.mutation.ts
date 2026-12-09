import { useMutation } from '@tanstack/vue-query'

import type { CalendarEventApiParams } from '../utils/calendarEventParams'
import type { UpdateEventResult } from '../utils/calendarEventsOptimistic'
import { postCalendarMethod } from '../utils/calendarApi'

export function useUpdateCalendarEventMutation() {
  return useMutation({
    mutationFn: async (parameters: CalendarEventApiParams) => {
      const result = await postCalendarMethod(
        'UpdateEvent',
        parameters as unknown as Record<string, unknown>,
        'Calendar',
      )

      if (!result || typeof result !== 'object') {
        throw new Error('Update event returned invalid data')
      }

      return result as UpdateEventResult
    },
  })
}
