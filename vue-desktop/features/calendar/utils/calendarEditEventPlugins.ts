import type { Component } from 'vue'

export interface CalendarEditEventAdditionalButton {
  id: string
  component: Component
}

export type CalendarEditEventControllerPlace = 'AdditionalButton'

export interface CalendarEditEventControllerRegistration {
  register: (controller: unknown, place: CalendarEditEventControllerPlace) => void
  view: unknown
}

const additionalButtons: CalendarEditEventAdditionalButton[] = []

export function registerCalendarEditEventAdditionalButton(
  button: CalendarEditEventAdditionalButton,
): void {
  if (additionalButtons.some((entry) => entry.id === button.id)) {
    return
  }

  additionalButtons.push(button)
}

export function getCalendarEditEventAdditionalButtons(): CalendarEditEventAdditionalButton[] {
  return additionalButtons
}

export function runCalendarEditEventControllerRegistration(
  registration: CalendarEditEventControllerRegistration,
): void {
  registration.register(
    {
      init(view: unknown) {
        registration.view = view
      },
    },
    'AdditionalButton',
  )
}
