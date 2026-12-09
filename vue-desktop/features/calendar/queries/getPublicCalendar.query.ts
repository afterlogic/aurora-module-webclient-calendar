import { useQuery } from '@tanstack/vue-query'
import { computed, type MaybeRefOrGetter, toValue } from 'vue'

import { parseGetCalendarsResponse } from '../utils/parseCalendar'

export function buildGetPublicCalendarQueryKey(calendarId: string) {
  return ['Calendar', 'GetPublicCalendar', { CalendarId: calendarId }] as const
}

export function useGetPublicCalendarQuery(calendarId: MaybeRefOrGetter<string>) {
  return useQuery({
    queryKey: computed(() => buildGetPublicCalendarQueryKey(toValue(calendarId))),
    enabled: computed(() => toValue(calendarId) !== ''),
    select: parseGetCalendarsResponse,
  })
}
