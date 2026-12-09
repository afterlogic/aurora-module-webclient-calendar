let calendarRefreshHandler: (() => Promise<void>) | null = null

export function registerCalendarAutoRefresh(handler: () => Promise<void>): void {
  calendarRefreshHandler = handler
}

export function unregisterCalendarAutoRefresh(): void {
  calendarRefreshHandler = null
}

export async function runCalendarAutoRefresh(): Promise<void> {
  if (calendarRefreshHandler) {
    await calendarRefreshHandler()
  }
}
