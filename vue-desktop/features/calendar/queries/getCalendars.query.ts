import { useQuery } from '@tanstack/vue-query'

import { parseGetCalendarsResponse } from '../utils/parseCalendar'

export const CALENDARS_QUERY_KEY = ['Calendar', 'GetCalendars', {}] as const

export function useGetCalendarsQuery() {
  return useQuery({
    queryKey: CALENDARS_QUERY_KEY,
    select: parseGetCalendarsResponse,
  })
}
