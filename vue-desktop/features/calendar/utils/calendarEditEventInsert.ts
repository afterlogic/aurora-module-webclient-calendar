import type { InjectionKey, Ref } from 'vue'

export interface CalendarEditEventInsertApi {
  insertHtml: (html: string) => void
  isEditable: Ref<boolean>
}

export const calendarEditEventInsertKey: InjectionKey<CalendarEditEventInsertApi> = Symbol(
  'calendarEditEventInsert',
)
