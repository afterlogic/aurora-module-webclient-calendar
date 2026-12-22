import { computed, onMounted, ref, watch } from 'vue'
import { useQueryClient } from '@tanstack/vue-query'

import { showError } from '@/commons/composables/useReportPanel'
import { t } from '@/commons/i18n/i18n'
import { useAppHeaderStore } from '@/commons/store/appHeader.store'

import type { MailAddress } from '@/features/mail/utils/mailMessage'

import {
  ICAL_CONFIG,
  ICAL_TYPE,
  type IcalTypeValue,
} from '../types/calendarEnums'
import type { CalendarIcalRaw } from '../types/calendarIcal'
import type { CalendarListItem } from '../types/calendar'
import { useAddEventsFromFileMutation } from '../queries/addEventsFromFile.mutation'
import { CALENDARS_QUERY_KEY } from '../queries/getCalendars.query'
import { useSetAppointmentActionMutation } from '../queries/setAppointmentAction.mutation'
import {
  formatCalendarIcalAttendeeList,
  formatCalendarIcalDescription,
  formatCalendarIcalLocation,
  formatCalendarIcalOrganizer,
  formatCalendarIcalWhen,
} from '../utils/calendarIcalFormat'
import { resolveMailAttendeeEmail } from '../utils/resolveMailAttendee'
import { runCalendarAutoRefresh } from '../utils/calendarAutoRefresh'
import { isCalendarEditable } from '../utils/calendarList'
import { parseGetCalendarsResponse } from '../utils/parseCalendar'

function parseIcalTypeAndConfig(type: string): { icalType: IcalTypeValue; icalConfig: string } {
  const parts = type.split('-')
  const typePart = parts.shift() ?? ''
  const configPart = parts.join('-')

  const knownTypes = Object.values(ICAL_TYPE)
  const knownConfigs = Object.values(ICAL_CONFIG)

  const icalType = knownTypes.includes(typePart as IcalTypeValue)
    ? (typePart as IcalTypeValue)
    : ICAL_TYPE.Save

  const icalConfig = knownConfigs.includes(configPart as (typeof ICAL_CONFIG)[keyof typeof ICAL_CONFIG])
    ? configPart
    : ICAL_CONFIG.NeedsAction

  return { icalType, icalConfig }
}

export function useCalendarIcalModel(
  rawIcal: () => CalendarIcalRaw | null,
  toAddresses: () => MailAddress[],
  fromEmail: () => string,
) {
  const queryClient = useQueryClient()
  const headerStore = useAppHeaderStore()
  const setAppointmentActionMutation = useSetAppointmentActionMutation()
  const addEventsFromFileMutation = useAddEventsFromFileMutation()

  const type = ref('')
  const calendarId = ref('')
  const selectedCalendarId = ref('')
  const attendee = ref('')
  const isAppointmentActionInProgress = ref(false)
  const isJustSaved = ref(false)
  const animation = ref(false)
  const calendars = ref<CalendarListItem[]>([])

  const ical = computed(() => rawIcal())

  const parsedType = computed(() => parseIcalTypeAndConfig(type.value))
  const icalType = computed(() => parsedType.value.icalType)
  const icalConfig = computed(() => parsedType.value.icalConfig)

  const isRequestType = computed(() => icalType.value === ICAL_TYPE.Request)
  const isCancelType = computed(() => icalType.value === ICAL_TYPE.Cancel)
  const isReplyType = computed(() => icalType.value === ICAL_TYPE.Reply)
  const isSaveType = computed(() => icalType.value === ICAL_TYPE.Save)

  const isAccepted = computed(() => icalConfig.value === ICAL_CONFIG.Accepted)
  const isDeclined = computed(() => icalConfig.value === ICAL_CONFIG.Declined)
  const isTentative = computed(() => icalConfig.value === ICAL_CONFIG.Tentative)

  const when = computed(() =>
    ical.value
      ? formatCalendarIcalWhen({
          start: ical.value.start,
          end: ical.value.end,
          when: ical.value.when,
        })
      : '',
  )

  const organizerText = computed(() =>
    ical.value ? formatCalendarIcalOrganizer(ical.value.organizer) : '',
  )

  const attendeeTexts = computed(() => {
    if (!ical.value) {
      return { attendeeText: '', attendeeListText: '' }
    }

    return formatCalendarIcalAttendeeList(ical.value.attendeeList, attendee.value)
  })

  const location = computed(() =>
    ical.value ? formatCalendarIcalLocation(ical.value.location) : '',
  )

  const description = computed(() =>
    ical.value ? formatCalendarIcalDescription(ical.value.description) : '',
  )

  const editableCalendars = computed(() =>
    calendars.value.filter((calendar) => isCalendarEditable(calendar)),
  )

  /** Legacy CalendarCache maps Name + ' <' + Owner + '>' for ical UI. */
  function formatIcalCalendarName(calendar: CalendarListItem): string {
    return `${calendar.name} <${calendar.owner}>`
  }

  const chosenCalendarName = computed(() => {
    const found = editableCalendars.value.find((calendar) => calendar.id === calendarId.value)

    return found ? formatIcalCalendarName(found) : ''
  })

  const calendarIsChosen = computed(() => chosenCalendarName.value !== '')

  const visibleCalendarDropdown = computed(
    () =>
      !calendarIsChosen.value &&
      editableCalendars.value.length > 1 &&
      (isRequestType.value || isSaveType.value),
  )

  const visibleCalendarName = computed(() => calendarIsChosen.value)

  const firstCalendarName = computed(() => {
    const first = editableCalendars.value[0]

    return first ? formatIcalCalendarName(first) : ''
  })

  const visibleFirstCalendarName = computed(
    () => editableCalendars.value.length === 1 && !calendarIsChosen.value,
  )

  const visibleCalendarRow = computed(
    () =>
      attendee.value !== '' &&
      (visibleCalendarDropdown.value ||
        visibleCalendarName.value ||
        visibleFirstCalendarName.value),
  )

  const visibleRequestButtons = computed(() => isRequestType.value && attendee.value !== '')

  const lastModification = ref(true)

  const cancelDecision = computed(() => {
    const sender = organizerText.value || fromEmail()
    return sender ? t('CALENDARWEBCLIENT/INFO_CANCELED_APPOINTMENT', { SENDER: sender }) : ''
  })

  const replyDecision = computed(() => {
    if (attendee.value === '') {
      return ''
    }

    const replacer = { ATTENDEE: attendee.value }

    switch (icalConfig.value) {
      case ICAL_CONFIG.Accepted:
        return t('CALENDARWEBCLIENT/INFO_ACCEPTED_APPOINTMENT', replacer)
      case ICAL_CONFIG.Declined:
        return t('CALENDARWEBCLIENT/INFO_DECLINED_APPOINTMENT', replacer)
      case ICAL_CONFIG.Tentative:
        return t('CALENDARWEBCLIENT/INFO_TENTATIVELY_ACCEPTED_APPOINTMENT', replacer)
      default:
        return ''
    }
  })

  function changeConfig(nextConfig: string): void {
    type.value = `${icalType.value}-${nextConfig}`
  }

  /** Legacy `CIcalModel.showChanges` — flash Calendar header tab. */
  function showChanges(): void {
    headerStore.triggerReceivedAnim('calendar')
  }

  async function runAppointmentAction(nextConfig: string): Promise<void> {
    if (!ical.value || icalConfig.value === nextConfig) {
      return
    }

    // Legacy `changeAndSaveConfig`: skip tab flash when declining from NeedsAction.
    if (
      nextConfig !== ICAL_CONFIG.Declined ||
      icalConfig.value !== ICAL_CONFIG.NeedsAction
    ) {
      showChanges()
    }

    changeConfig(nextConfig)
    isAppointmentActionInProgress.value = true

    try {
      const result = await setAppointmentActionMutation.mutateAsync({
        AppointmentAction: nextConfig,
        CalendarId: selectedCalendarId.value,
        EventId: ical.value.uid,
        File: ical.value.file,
        Attendee: attendee.value,
      })

      if (result === false) {
        showError(t('COREWEBCLIENT/ERROR_UNKNOWN'))
        return
      }

      await runCalendarAutoRefresh()
    } catch {
      showError(t('COREWEBCLIENT/ERROR_UNKNOWN'))
    } finally {
      isAppointmentActionInProgress.value = false
    }
  }

  async function acceptAppointment(): Promise<void> {
    if (isAppointmentActionInProgress.value) {
      return
    }

    calendarId.value = selectedCalendarId.value
    await runAppointmentAction(ICAL_CONFIG.Accepted)
  }

  async function tentativeAppointment(): Promise<void> {
    if (isAppointmentActionInProgress.value) {
      return
    }

    calendarId.value = selectedCalendarId.value
    await runAppointmentAction(ICAL_CONFIG.Tentative)
  }

  async function declineAppointment(): Promise<void> {
    if (isAppointmentActionInProgress.value) {
      return
    }

    calendarId.value = ''
    selectedCalendarId.value = ''
    await runAppointmentAction(ICAL_CONFIG.Declined)
  }

  async function addEvents(): Promise<void> {
    if (!ical.value) {
      return
    }

    isJustSaved.value = true
    calendarId.value = selectedCalendarId.value

    window.setTimeout(() => {
      isJustSaved.value = false
    }, 20000)

    showChanges()

    try {
      const result = await addEventsFromFileMutation.mutateAsync({
        CalendarId: selectedCalendarId.value,
        File: ical.value.file,
      })

      if (result === false) {
        isJustSaved.value = false
        calendarId.value = ''
        showError(t('COREWEBCLIENT/ERROR_UNKNOWN'))
        return
      }

      await runCalendarAutoRefresh()
    } catch {
      isJustSaved.value = false
      calendarId.value = ''
      showError(t('COREWEBCLIENT/ERROR_UNKNOWN'))
    }
  }

  /**
   * Mirrors legacy CalendarCache + Knockout `options`/`value` binding:
   * - keep server CalendarId when it matches an editable calendar
   * - otherwise Knockout selects the first `<option>` (no valueAllowUnset)
   */
  function syncSelectedCalendarId(preferredCalendarId: string): void {
    const match = editableCalendars.value.find((calendar) => calendar.id === preferredCalendarId)

    if (match) {
      selectedCalendarId.value = match.id
      return
    }

    selectedCalendarId.value = editableCalendars.value[0]?.id ?? ''
  }

  async function loadCalendars(): Promise<void> {
    const result = await queryClient.fetchQuery({ queryKey: CALENDARS_QUERY_KEY })
    const response = parseGetCalendarsResponse(result)
    calendars.value = response.calendars.filter((calendar) => isCalendarEditable(calendar))
    // Legacy CIcalModel calendars.subscribe re-applies oRawIcal.CalendarId, then Knockout
    // selects the first option when that id is empty / missing.
    syncSelectedCalendarId(calendarId.value)
  }

  function resetFromRaw(next: CalendarIcalRaw): void {
    type.value = next.type
    calendarId.value = next.calendarId
    selectedCalendarId.value = next.calendarId

    if (next.attendee !== '') {
      attendee.value = next.attendee
    } else if (icalType.value !== ICAL_TYPE.Reply) {
      attendee.value = resolveMailAttendeeEmail(toAddresses())
    }

    // Calendars may already be loaded from a previous message — re-sync like Knockout.
    if (editableCalendars.value.length > 0) {
      syncSelectedCalendarId(next.calendarId)
    }
  }

  watch(
    ical,
    (next) => {
      if (!next) {
        return
      }

      resetFromRaw(next)
      animation.value = false

      if (next.delivered) {
        showChanges()
        void Promise.all([
          queryClient.invalidateQueries({ queryKey: CALENDARS_QUERY_KEY, refetchType: 'none' }),
          queryClient.invalidateQueries({ queryKey: ['Calendar', 'GetEvents'], refetchType: 'none' }),
        ])
          .then(() => runCalendarAutoRefresh())
          .catch(() => showError(t('COREWEBCLIENT/ERROR_UNKNOWN')))
      }

      window.setTimeout(() => {
        animation.value = true
      }, 0)
    },
    { immediate: true },
  )

  onMounted(() => {
    void loadCalendars()
  })

  return {
    ical,
    type,
    calendarId,
    selectedCalendarId,
    attendee,
    calendars: editableCalendars,
    when,
    organizerText,
    attendeeText: computed(() => attendeeTexts.value.attendeeText),
    attendeeListText: computed(() => attendeeTexts.value.attendeeListText),
    location,
    description,
    summary: computed(() => ical.value?.summary ?? ''),
    isRequestType,
    isCancelType,
    isReplyType,
    isSaveType,
    isAccepted,
    isDeclined,
    isTentative,
    visibleRequestButtons,
    visibleCalendarRow,
    visibleCalendarDropdown,
    visibleCalendarName,
    visibleFirstCalendarName,
    chosenCalendarName,
    calendarIsChosen,
    firstCalendarName,
    lastModification,
    cancelDecision,
    replyDecision,
    isAppointmentActionInProgress,
    isJustSaved,
    animation,
    acceptAppointment,
    tentativeAppointment,
    declineAppointment,
    addEvents,
  }
}
