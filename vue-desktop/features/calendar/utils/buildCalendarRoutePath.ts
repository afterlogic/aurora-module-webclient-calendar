import { getCalendarPath } from '../config/hashModuleNames'

export function buildCalendarRoutePath(...segments: string[]): string {
  const filtered = segments.filter((segment) => segment.length > 0)

  if (filtered.length === 0) {
    return getCalendarPath()
  }

  return `${getCalendarPath()}/${filtered.join('/')}`
}
