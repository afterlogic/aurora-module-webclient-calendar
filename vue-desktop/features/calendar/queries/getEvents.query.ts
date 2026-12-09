import type { QueryClient } from '@tanstack/vue-query'

export interface GetCalendarEventsQueryParams extends Record<string, unknown> {
  CalendarIds: string[]
  Start: number
  End: number
  IsPublic?: boolean
  Expand?: boolean
  DefaultTimeZone?: string
}

export function buildGetCalendarEventsQueryKey(params: {
  calendarIds: string[]
  start: number
  end: number
  isPublic?: boolean
  expand?: boolean
  defaultTimeZone?: string
}): readonly ['Calendar', 'GetEvents', GetCalendarEventsQueryParams] {
  return [
    'Calendar',
    'GetEvents',
    {
      CalendarIds: params.calendarIds,
      Start: params.start,
      End: params.end,
      ...(params.isPublic === true ? { IsPublic: true } : {}),
      ...(params.expand === false ? { Expand: false } : {}),
      ...(params.defaultTimeZone ? { DefaultTimeZone: params.defaultTimeZone } : {}),
    },
  ]
}

export async function fetchCalendarEvents(
  queryClient: QueryClient,
  params: {
    calendarIds: string[]
    start: number
    end: number
    isPublic?: boolean
    expand?: boolean
    defaultTimeZone?: string
  },
): Promise<unknown[]> {
  if (params.calendarIds.length === 0) {
    return []
  }

  const result = await queryClient.fetchQuery({
    queryKey: buildGetCalendarEventsQueryKey(params),
  })

  return Array.isArray(result) ? result : []
}
