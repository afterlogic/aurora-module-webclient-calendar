import { parseCalendarModuleConfig } from '../types/calendarModuleConfig'

function trimEventText(value: string): string {
  return value.replace(/[\n\r]/g, ' ').trim()
}

export function getCalendarEventTitle(subject: string, description: string): string {
  const { addDescriptionToTitle } = parseCalendarModuleConfig()

  if (addDescriptionToTitle) {
    return trimEventText(`${subject} ${description}`)
  }

  let title = subject ? trimEventText(subject.replace(/\n\r/, ' ')) : ''
  const firstSpacePos = title.indexOf(' ', 180)

  if (firstSpacePos >= 0) {
    title = `${title.substring(0, firstSpacePos)}...`
  }

  if (title.length > 200) {
    title = `${title.substring(0, 200)}...`
  }

  return title
}
