import type { QueryClient } from '@tanstack/vue-query'

export interface GetCalendarTasksQueryParams extends Record<string, unknown> {
  CalendarIds: string[]
  Start: number
  End: number
  IsPublic?: boolean
  DefaultTimeZone?: string
}

export function buildGetCalendarTasksQueryKey(params: {
  calendarIds: string[]
  start: number
  end: number
  isPublic?: boolean
  defaultTimeZone?: string
}): readonly ['Calendar', 'GetTasks', GetCalendarTasksQueryParams] {
  return [
    'Calendar',
    'GetTasks',
    {
      CalendarIds: params.calendarIds,
      Start: params.start,
      End: params.end,
      ...(params.isPublic === true ? { IsPublic: true } : {}),
      ...(params.defaultTimeZone ? { DefaultTimeZone: params.defaultTimeZone } : {}),
    },
  ]
}

export async function fetchCalendarTasks(
  queryClient: QueryClient,
  params: {
    calendarIds: string[]
    start: number
    end: number
    isPublic?: boolean
    defaultTimeZone?: string
  },
): Promise<unknown[]> {
  if (params.calendarIds.length === 0) {
    return []
  }

  const result = await queryClient.fetchQuery({
    queryKey: buildGetCalendarTasksQueryKey(params),
  })

  return Array.isArray(result) ? result : []
}
