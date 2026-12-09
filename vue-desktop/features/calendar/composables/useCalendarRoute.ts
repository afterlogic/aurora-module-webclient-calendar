import { onMounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import type { CalendarScreenContext } from './useCalendarScreen'
import { getCalendarPath } from '../config/hashModuleNames'
import {
  parseCalendarRouteSegments,
  parseCalendarRouteStart,
} from '../utils/parseCalendarRoute'

interface PendingViewEventRoute {
  calendarId: string
  eventId: string
}

function getRouteSegments(pathMatch: string | string[] | undefined): string[] {
  if (Array.isArray(pathMatch)) {
    return pathMatch
  }

  if (typeof pathMatch === 'string' && pathMatch !== '') {
    return [pathMatch]
  }

  return []
}

export function useCalendarRoute(screen: CalendarScreenContext): void {
  const route = useRoute()
  const router = useRouter()

  let pendingViewEventRoute: PendingViewEventRoute | null = null
  let routeActionInProgress = false

  async function clearRouteToCalendarHome(): Promise<void> {
    if (route.path !== getCalendarPath()) {
      await router.replace(getCalendarPath())
    }
  }

  async function tryOpenPendingViewEvent(): Promise<void> {
    if (!pendingViewEventRoute) {
      return
    }

    const event = screen.findEvent(
      pendingViewEventRoute.calendarId,
      pendingViewEventRoute.eventId,
    )

    if (!event) {
      return
    }

    pendingViewEventRoute = null
    await screen.openEditEvent(event)
    await clearRouteToCalendarHome()
  }

  async function applyCalendarRoute(): Promise<void> {
    if (routeActionInProgress) {
      return
    }

    const routeState = parseCalendarRouteSegments(getRouteSegments(route.params.pathMatch))

    if (
      routeState.action === '' &&
      routeState.calendarId === '' &&
      routeState.eventId === ''
    ) {
      pendingViewEventRoute = null
      return
    }

    routeActionInProgress = true

    try {
      if (routeState.action === 'create-event') {
        await screen.reloadCalendars()
        await screen.openCreateEvent()
        await clearRouteToCalendarHome()
        return
      }

      if (routeState.calendarId !== '' && routeState.eventId !== '') {
        const startDate = parseCalendarRouteStart(routeState.start)

        if (startDate) {
          screen.goToDate(startDate)
        }

        await screen.reloadCalendars()

        const event = screen.findEvent(routeState.calendarId, routeState.eventId)

        if (event) {
          await screen.openEditEvent(event)
          await clearRouteToCalendarHome()
          return
        }

        pendingViewEventRoute = {
          calendarId: routeState.calendarId,
          eventId: routeState.eventId,
        }
      }
    } finally {
      routeActionInProgress = false
    }
  }

  onMounted(() => {
    void applyCalendarRoute()
  })

  watch(
    () => route.params.pathMatch,
    () => {
      void applyCalendarRoute()
    },
  )

  watch(
    () => screen.gridEvents,
    () => {
      void tryOpenPendingViewEvent()
    },
    { deep: true },
  )
}
