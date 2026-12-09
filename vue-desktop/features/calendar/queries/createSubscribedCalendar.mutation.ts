import { useMutation, useQueryClient } from '@tanstack/vue-query'

import type { CalendarApiEntry } from '../types/calendar'
import {
  addCalendarToCalendarsQuery,
  buildOptimisticCalendarApiEntry,
  replaceCalendarInCalendarsQuery,
  restoreCalendarsQuery,
  snapshotCalendarsQuery,
} from '../utils/calendarCalendarsCache'
import { postCalendarMethod } from '../utils/calendarApi'
import { CALENDARS_QUERY_KEY } from './getCalendars.query'

export interface CreateSubscribedCalendarParameters extends Record<string, unknown> {
  Name: string
  Description: string
  Color: string
  Source: string
}

interface CreateSubscribedCalendarMutationContext {
  snapshot: unknown
  optimisticId: string
}

export function useCreateSubscribedCalendarMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (parameters: CreateSubscribedCalendarParameters) => {
      const result = await postCalendarMethod(
        'CreateSubscribedCalendar',
        parameters,
        'Calendar',
      )

      if (!result || typeof result !== 'object') {
        throw new Error('Create subscribed calendar returned invalid data')
      }

      return result as CalendarApiEntry
    },
    onMutate: async (parameters): Promise<CreateSubscribedCalendarMutationContext> => {
      await queryClient.cancelQueries({ queryKey: CALENDARS_QUERY_KEY })
      const snapshot = snapshotCalendarsQuery(queryClient)
      const optimisticId = `optimistic-${crypto.randomUUID()}`

      addCalendarToCalendarsQuery(
        queryClient,
        buildOptimisticCalendarApiEntry(optimisticId, {
          ...parameters,
          Subscribed: true,
        }),
      )

      return { snapshot, optimisticId }
    },
    onError: (_error, _parameters, context) => {
      if (context?.snapshot !== undefined) {
        restoreCalendarsQuery(queryClient, context.snapshot)
      }
    },
    onSuccess: (created, _parameters, context) => {
      if (!context?.optimisticId) {
        return
      }

      replaceCalendarInCalendarsQuery(queryClient, context.optimisticId, created)
    },
  })
}
