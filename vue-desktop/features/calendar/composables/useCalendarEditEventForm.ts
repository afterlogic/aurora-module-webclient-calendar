import { computed, ref, watch } from 'vue'

import { useSettingsStore } from '@/commons/store'
import { formatClientDate, parseClientDate } from '@/commons/utils/dateFormat'
import { isPublicCalendarMode, isPublicMode } from '@/commons/utils/publicMode'
import { is24HourTimeFormat } from '@/commons/utils/timeFormat'
import { getStringSetting } from '@/commons/utils/settings'

import {
  CALENDAR_ALWAYS,
  CALENDAR_EDIT_RECURRENCE,
  CALENDAR_REPEAT_PERIOD,
  ICAL_CONFIG,
  ICAL_CONFIG_INT,
  type CalendarAlwaysValue,
  type CalendarAttendee,
  type CalendarEditRecurrenceValue,
  type CalendarEventFormData,
  type CalendarRrule,
  type CalendarRepeatPeriodValue,
} from '../types/calendarEnums'
import type { CalendarListItem } from '../types/calendar'
import { useSetAppointmentActionMutation } from '../queries/setAppointmentAction.mutation'
import { useCalendarSettings } from './useCalendarSettings'
import { parseCalendarModuleConfig } from '../types/calendarModuleConfig'
import { getCalendarTimeListStepHalfHour } from '../utils/calendarTimeList'
import { resolveMailAttendeeEmailFromStrings } from '../utils/resolveMailAttendee'
import { showError } from '@/commons/composables/useReportPanel'
import { t } from '@/commons/i18n/i18n'
import {
  applyRruleToWeekdayFlags,
  buildCalendarRrule,
  createEmptyWeekdayFlags,
  getSelectedWeekdays,
  parseCalendarRrule,
  type WeekdayFlags,
} from '../utils/calendarRrule'
import { getUserPublicId } from '../utils/parseCalendar'
import { isCalendarEditable } from '../utils/calendarList'
import {
  formatReminderLabel,
  getReminderFriendlyTitle,
  splitReminderPhrase,
} from '../utils/calendarReminder'
import { formatCalendarEventVisibleDate } from '../utils/formatCalendarEventVisibleDate'

export interface DisplayedAlarm {
  value: number
}

function sortDisplayedAlarms(alarms: DisplayedAlarm[]): DisplayedAlarm[] {
  return [...alarms].sort((left, right) => left.value - right.value)
}

function createDisplayedAlarms(minutes: number[]): DisplayedAlarm[] {
  return sortDisplayedAlarms(
    [...new Set(minutes)].map((value) => ({
      value,
    })),
  )
}

function getNextAlarmMinutes(existing: DisplayedAlarm[]): number {
  const used = new Set(existing.map((alarm) => alarm.value))
  const candidates = [5, 10, 15, 30, 1440]

  for (const candidate of candidates) {
    if (!used.has(candidate)) {
      return candidate
    }
  }

  return candidates[candidates.length - 1]!
}

/** Matches legacy CEditEventPopup.getDateMonthFormat + moment formatting. */
function formatDateMonthWithoutYear(date: Date, dateFormat: string): string {
  const momentFormat = dateFormat.replace(/Month/g, 'MMMM')
  let monthFormat = momentFormat.slice(0, -5)

  if (!['MM/DD', 'DD/MM', 'DD MMMM'].includes(monthFormat)) {
    monthFormat = 'MM/DD'
  }

  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')

  if (monthFormat === 'DD/MM') {
    return `${day}/${month}`
  }

  if (monthFormat === 'DD MMMM') {
    const monthNames = t('COREWEBCLIENT/LIST_MONTH_NAMES').split(' ')
    return `${day} ${monthNames[date.getMonth()] ?? ''}`.trim()
  }

  return `${month}/${day}`
}

export interface CalendarEditEventOpenParams {
  calendars: CalendarListItem[]
  selectedCalendarId: string
  start?: Date
  end?: Date
  allDay?: boolean
  id?: string | null
  uid?: string | null
  recurrenceId?: string | number | null
  subject?: string
  location?: string
  description?: string
  alarms?: number[]
  attendees?: CalendarAttendee[]
  rrule?: CalendarRrule | null
  excluded?: boolean
  owner?: string
  organizer?: string
  appointment?: boolean
  type?: string
  status?: boolean
  isPrivate?: boolean
  allEvents?: CalendarEditRecurrenceValue
  isTaskApp?: boolean
  viewOnly?: boolean
  onAttendeeDecline?: () => void | Promise<void>
}

function roundToNextHalfHour(date: Date): Date {
  const next = new Date(date)
  const minutes = next.getMinutes()

  if (minutes > 30) {
    next.setHours(next.getHours() + 1)
    next.setMinutes(0)
  } else {
    next.setMinutes(30)
  }

  next.setSeconds(0)
  next.setMilliseconds(0)
  return next
}

function formatTimeValue(date: Date): string {
  const hours = date.getHours()
  const minutes = date.getMinutes()

  if (is24HourTimeFormat()) {
    return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`
  }

  const period = hours >= 12 ? 'PM' : 'AM'
  const hour12 = hours % 12 || 12
  return `${String(hour12).padStart(2, '0')}:${String(minutes).padStart(2, '0')} ${period}`
}

function parseTimeOnDate(dateStr: string, timeStr: string, dateFormat: string): Date | null {
  const base = parseClientDate(dateStr, dateFormat)

  if (!base) {
    return null
  }

  const match = timeStr.trim().match(/^(\d{1,2}):(\d{2})(?:\s*(AM|PM))?$/i)

  if (!match) {
    return base
  }

  let hours = Number(match[1])
  const minutes = Number(match[2])
  const period = match[3]?.toUpperCase()

  if (period === 'PM' && hours < 12) {
    hours += 12
  } else if (period === 'AM' && hours === 12) {
    hours = 0
  }

  base.setHours(hours, minutes, 0, 0)
  return base
}

export function useCalendarEditEventForm() {
  const setAppointmentActionMutation = useSetAppointmentActionMutation()
  const settingsStore = useSettingsStore()
  const { settings: calendarSettings } = useCalendarSettings()
  const moduleConfig = computed(() => parseCalendarModuleConfig())

  const dateFormat = computed(() =>
    getStringSetting('CoreWebclient.DateFormat', 'MM/DD/YYYY'),
  )

  const calendarsList = ref<CalendarListItem[]>([])
  const sourceCalendarId = ref('')
  const selectedCalendarId = ref('')
  const calendarColor = ref('#f09650')

  const id = ref<string | null>(null)
  const uid = ref<string | null>(null)
  const recurrenceId = ref<string | null>(null)
  const allEvents = ref<CalendarEditRecurrenceValue>(CALENDAR_EDIT_RECURRENCE.AllEvents)

  const subject = ref('')
  const location = ref('')
  const description = ref('')
  const allDay = ref(false)
  const withDate = ref(true)
  const eventType = ref('VEVENT')
  const status = ref(false)
  const isPrivateEvent = ref(false)
  const excluded = ref(false)
  const appointment = ref(false)
  const owner = ref('')
  const organizer = ref('')
  const attendees = ref<CalendarAttendee[]>([])

  const startDate = ref('')
  const startTime = ref('')
  const endDate = ref('')
  const endTime = ref('')
  const lockSelectStartEndDate = ref(false)
  let diffInMinutes: number | null = null

  const dateEdit = ref(false)
  const repeatPeriod = ref<CalendarRepeatPeriodValue>(CALENDAR_REPEAT_PERIOD.None)
  const repeatInterval = ref(1)
  const repeatAlways = ref<CalendarAlwaysValue>(CALENDAR_ALWAYS.Enable)
  const repeatEndDate = ref('')
  const weekdayFlags = ref<WeekdayFlags>(createEmptyWeekdayFlags())

  const displayedAlarms = ref<DisplayedAlarm[]>([])
  const guestsEdit = ref(false)
  const guestEmail = ref('')
  const attenderStatus = ref(0)
  const isTaskApp = ref(false)
  const onAttendeeDecline = ref<(() => void | Promise<void>) | null>(null)

  const currentAttendeeEmail = computed(() =>
    resolveMailAttendeeEmailFromStrings(attendees.value.map((attendee) => attendee.email)),
  )

  const userIsNotInAttendees = computed(() => currentAttendeeEmail.value === '')

  const selectedCalendarIsEditable = computed(
    () => selectedCalendar.value != null && isCalendarEditable(selectedCalendar.value),
  )

  const isEditForm = computed(() => id.value != null)
  const isTask = computed(() => eventType.value === 'VTODO')
  const publicViewOnly = isPublicCalendarMode() || isPublicMode()
  const isEditable = ref(!publicViewOnly)
  const isEditableReminders = ref(!publicViewOnly)
  /** Ports legacy CEditEventPopup.canDeleteEvent — calendar write access, not isMyEvent. */
  const canDeleteEvent = ref(!publicViewOnly)
  const viewOnlyForced = ref(publicViewOnly)
  /**
   * Ports legacy isMyEvent ko.observable: set once in onOpen from event Owner/Organizer,
   * not recomputed when selected calendar changes (subscribe keeps previous isMyEvent).
   */
  const isMyEvent = ref(false)

  const allowConvertEventToTask = computed(
    () =>
      moduleConfig.value.showTasksInCalendars &&
      isEditable.value &&
      !isTaskApp.value &&
      attendees.value.length === 0 &&
      allEvents.value === CALENDAR_EDIT_RECURRENCE.AllEvents,
  )

  function switchTask(nextIsTask: boolean): void {
    eventType.value = nextIsTask ? 'VTODO' : 'VEVENT'
  }

  const timeOptions = computed(() =>
    getCalendarTimeListStepHalfHour(is24HourTimeFormat()),
  )

  const userPublicId = computed(() => getUserPublicId())

  const selectedCalendar = computed(
    () => calendarsList.value.find((calendar) => calendar.id === selectedCalendarId.value) ?? null,
  )

  function computeIsMyEvent(
    eventOwner: string,
    calendarOwner: string,
    eventOrganizer: string,
    isAppointment: boolean,
  ): boolean {
    const userId = userPublicId.value
    const organizerMatches =
      (eventOrganizer !== '' && userId === eventOrganizer) || eventOrganizer === ''
    const ownerMatches = userId === eventOwner || userId === calendarOwner

    return (
      (organizerMatches && ownerMatches) || (isAppointment && userIsNotInAttendees.value)
    )
  }

  const canEditAttendees = computed(() => {
    if (!isEditable.value) {
      return false
    }

    const organizerCanEditGuests =
      userIsNotInAttendees.value &&
      ((organizer.value !== '' && userPublicId.value === organizer.value) || organizer.value === '')

    return organizerCanEditGuests || !userIsNotInAttendees.value
  })

  const isAppointmentButtonsVisible = computed(
    () =>
      moduleConfig.value.allowAppointments &&
      appointment.value &&
      selectedCalendarIsEditable.value &&
      !userIsNotInAttendees.value,
  )

  function setCurrentAttenderStatus(email: string, attendeeList: CalendarAttendee[]): void {
    const current = attendeeList.find((attendee) => attendee.email === email)

    attenderStatus.value = current?.status ?? 0
  }

  function getAttenderTextStatus(status: number): string {
    switch (status) {
      case ICAL_CONFIG_INT.Accepted:
        return t('CALENDARWEBCLIENT/LABEL_ATTENDER_STATUS_ACCEPTED')
      case ICAL_CONFIG_INT.Declined:
        return t('CALENDARWEBCLIENT/LABEL_ATTENDER_STATUS_DECLINED')
      case ICAL_CONFIG_INT.Tentative:
        return t('CALENDARWEBCLIENT/LABEL_ATTENDER_STATUS_TENTATIVE')
      default:
        return t('CALENDARWEBCLIENT/LABEL_ATTENDER_STATUS_PENDING')
    }
  }

  function getAttendeeStatusClass(status: number): string {
    switch (status) {
      case ICAL_CONFIG_INT.Accepted:
        return 'accepted'
      case ICAL_CONFIG_INT.Declined:
        return 'declined'
      case ICAL_CONFIG_INT.Tentative:
        return 'tentative'
      default:
        return 'pending'
    }
  }

  async function applyAppointmentAction(decision: string): Promise<boolean> {
    const decisionInt = (() => {
      switch (decision) {
        case ICAL_CONFIG.Accepted:
          return ICAL_CONFIG_INT.Accepted
        case ICAL_CONFIG.Declined:
          return ICAL_CONFIG_INT.Declined
        case ICAL_CONFIG.Tentative:
          return ICAL_CONFIG_INT.Tentative
        default:
          return ICAL_CONFIG_INT.NeedsAction
      }
    })()

    if (decisionInt === attenderStatus.value) {
      return false
    }

    const email = currentAttendeeEmail.value
    const attendee = attendees.value.find((entry) => entry.email === email)

    if (!attendee || uid.value == null) {
      return false
    }

    try {
      const response = await setAppointmentActionMutation.mutateAsync({
        AppointmentAction: decision,
        CalendarId: selectedCalendarId.value,
        EventId: uid.value,
        Attendee: email,
        RecurrenceId: recurrenceId.value,
        AllEvents: allEvents.value,
      })

      if (!response) {
        showError(t('COREWEBCLIENT/ERROR_UNKNOWN'))
        return false
      }

      attendee.status = decisionInt
      attendees.value = [...attendees.value]
      setCurrentAttenderStatus(email, attendees.value)

      if (decision === ICAL_CONFIG.Declined && onAttendeeDecline.value) {
        await onAttendeeDecline.value()
        return true
      }

      return false
    } catch {
      showError(t('COREWEBCLIENT/ERROR_UNKNOWN'))
      return false
    }
  }

  /**
   * Ports legacy CEditEventPopup.editableSwitch:
   * isEditable gates subject/body; isEditableReminders + canDeleteEvent follow calendar write access.
   */
  function updateEditableState(calendar: CalendarListItem | null): void {
    if (viewOnlyForced.value || isPublicCalendarMode() || isPublicMode()) {
      isEditable.value = false
      isEditableReminders.value = false
      canDeleteEvent.value = false
      return
    }

    if (!calendar) {
      isEditable.value = false
      isEditableReminders.value = false
      canDeleteEvent.value = false
      return
    }

    const shared = calendar.isShared
    const calendarEditable = isCalendarEditable(calendar)
    const subscribed = calendar.subscribed

    isEditable.value =
      ((shared && calendarEditable) || !shared) && isMyEvent.value && !subscribed
    isEditableReminders.value = calendarEditable
    canDeleteEvent.value = calendarEditable
  }

  const allowSetPrivateEvent = computed(
    () =>
      moduleConfig.value.allowPrivateEvents &&
      selectedCalendar.value != null &&
      !selectedCalendar.value.isShared &&
      !selectedCalendar.value.isSharedToAll,
  )

  /** Ports legacy showReminders(!isPublic) — alarm form visibility; editability is separate. */
  const showReminders = computed(() => !isPublicCalendarMode() && !isPublicMode())

  const alarmOptions = computed(() =>
    calendarSettings.value.reminderValuesInMinutes.map((minutes) => ({
      value: minutes,
      label: getReminderFriendlyTitle(minutes),
      isDisabled: displayedAlarms.value.some((alarm) => alarm.value === minutes),
    })),
  )

  const reminderPhraseParts = computed(() => splitReminderPhrase())

  function getAlarmLabel(minutes: number): string {
    return formatReminderLabel(minutes)
  }

  function addFirstAlarm(): void {
    if (displayedAlarms.value.length > 0) {
      return
    }

    const firstValue = alarmOptions.value[0]?.value

    if (firstValue != null) {
      displayedAlarms.value = createDisplayedAlarms([firstValue])
    }
  }

  function addAlarm(): void {
    const nextMinutes = getNextAlarmMinutes(displayedAlarms.value)
    displayedAlarms.value = createDisplayedAlarms([
      ...displayedAlarms.value.map((alarm) => alarm.value),
      nextMinutes,
    ])
  }

  function removeAlarm(alarm: DisplayedAlarm): void {
    displayedAlarms.value = displayedAlarms.value.filter(
      (entry) => entry.value !== alarm.value,
    )
  }

  function toggleGuestsPanel(): void {
    guestsEdit.value = !guestsEdit.value
  }

  /** Ports legacy selectedCalendarId.subscribe / changeCalendarColor — color + owner + editableSwitch. */
  function syncSelectedCalendarMeta(): void {
    const calendar = selectedCalendar.value
    // Legacy clears color first so the fade binding can re-apply the new gradient.
    calendarColor.value = ''
    calendarColor.value = calendar?.color ?? '#f09650'

    if (calendar) {
      owner.value = calendar.owner
    }

    updateEditableState(calendar)
  }

  function setDateFields(start: Date, end: Date, allDayValue: boolean): void {
    const endAdjusted = new Date(end)

    if (allDayValue) {
      endAdjusted.setDate(endAdjusted.getDate() - 1)
    }

    lockSelectStartEndDate.value = true
    startDate.value = formatClientDate(start, dateFormat.value)
    endDate.value = formatClientDate(endAdjusted, dateFormat.value)
    startTime.value = formatTimeValue(start)
    endTime.value = formatTimeValue(endAdjusted)
    diffInMinutes = Math.round((endAdjusted.getTime() - start.getTime()) / 60000)
    lockSelectStartEndDate.value = false
  }

  function getStartDateTime(): Date | null {
    return parseTimeOnDate(startDate.value, startTime.value, dateFormat.value)
  }

  function getEndDateTime(): Date | null {
    return parseTimeOnDate(endDate.value, endTime.value, dateFormat.value)
  }

  /** Ports legacy CEditEventPopup.selectStartDate — preserve duration when start changes. */
  function selectStartDate(): void {
    if (lockSelectStartEndDate.value || !startDate.value || !endDate.value) {
      return
    }

    lockSelectStartEndDate.value = true

    try {
      const start = getStartDateTime()

      if (!start) {
        return
      }

      let end = getEndDateTime()

      if (typeof diffInMinutes === 'number') {
        end = new Date(start.getTime() + diffInMinutes * 60 * 1000)
        endDate.value = formatClientDate(end, dateFormat.value)
        endTime.value = formatTimeValue(end)
      } else {
        end = getEndDateTime()
      }

      if (!end) {
        return
      }

      if (end.getTime() - start.getTime() < 0) {
        endDate.value = formatClientDate(start, dateFormat.value)
        endTime.value = formatTimeValue(start)
      }

      startDate.value = formatClientDate(start, dateFormat.value)
      startTime.value = formatTimeValue(start)
    } finally {
      lockSelectStartEndDate.value = false
    }
  }

  /** Ports legacy CEditEventPopup.selectEndDate — update duration; clamp start if end < start. */
  function selectEndDate(): void {
    if (lockSelectStartEndDate.value || !endDate.value || !startDate.value) {
      return
    }

    lockSelectStartEndDate.value = true

    try {
      let start = getStartDateTime()
      const end = getEndDateTime()

      if (!start || !end) {
        return
      }

      diffInMinutes = Math.round((end.getTime() - start.getTime()) / 60000)

      if (diffInMinutes < 0) {
        startDate.value = formatClientDate(end, dateFormat.value)
        startTime.value = formatTimeValue(end)
        start = new Date(end)
        diffInMinutes = 0
      }

      endDate.value = formatClientDate(end, dateFormat.value)
      endTime.value = formatTimeValue(end)

      if (repeatPeriod.value === CALENDAR_REPEAT_PERIOD.None) {
        const defaultRepeatEnd = new Date(end)
        defaultRepeatEnd.setDate(defaultRepeatEnd.getDate() + 7)
        repeatEndDate.value = formatClientDate(defaultRepeatEnd, dateFormat.value)
      }
    } finally {
      lockSelectStartEndDate.value = false
    }
  }

  /** Ports legacy CEditEventPopup.setActualTime — when turning off all-day. */
  function setActualTime(): void {
    if (lockSelectStartEndDate.value || !endDate.value || !startDate.value) {
      return
    }

    lockSelectStartEndDate.value = true

    try {
      const now = new Date()
      const nowTime = formatTimeValue(now)
      let start = parseTimeOnDate(startDate.value, nowTime, dateFormat.value)
      let end = parseTimeOnDate(endDate.value, nowTime, dateFormat.value)

      if (!start || !end) {
        return
      }

      if (start.getTime() === end.getTime()) {
        end = new Date(end.getTime() + 30 * 60 * 1000)
      }

      if (start.getMinutes() > 30) {
        start = new Date(start)
        start.setMinutes(0, 0, 0)
        start.setHours(start.getHours() + 1)
        end = new Date(end)
        end.setMinutes(0, 0, 0)
        end.setHours(end.getHours() + 1)
        end = new Date(end.getTime() + 30 * 60 * 1000)
      } else {
        start = new Date(start)
        start.setMinutes(30, 0, 0)
        end = new Date(end)
        end.setMinutes(0, 0, 0)
        end.setHours(end.getHours() + 1)
      }

      diffInMinutes = Math.round((end.getTime() - start.getTime()) / 60000)
      startDate.value = formatClientDate(start, dateFormat.value)
      startTime.value = formatTimeValue(start)
      endDate.value = formatClientDate(end, dateFormat.value)
      endTime.value = formatTimeValue(end)
    } finally {
      lockSelectStartEndDate.value = false
    }
  }

  function initialize(params: CalendarEditEventOpenParams): void {
    viewOnlyForced.value = params.viewOnly === true || isPublicCalendarMode()
    calendarsList.value = viewOnlyForced.value
      ? [...params.calendars]
      : params.calendars.filter(isCalendarEditable)
    sourceCalendarId.value = params.selectedCalendarId
    selectedCalendarId.value = params.selectedCalendarId
    isTaskApp.value = params.isTaskApp === true

    const start = params.start ? new Date(params.start) : roundToNextHalfHour(new Date())
    const end = params.end ? new Date(params.end) : new Date(start.getTime() + 30 * 60 * 1000)

    id.value = params.id ?? null
    uid.value = params.uid ?? null
    recurrenceId.value =
      params.recurrenceId == null || params.recurrenceId === ''
        ? null
        : String(params.recurrenceId)
    allEvents.value = params.allEvents ?? CALENDAR_EDIT_RECURRENCE.AllEvents

    // Legacy subject extender `disableLinebreaks` strips CR/LF/tabs.
    subject.value = (params.subject ?? '').replace(/[\r\n\t]+/gm, ' ')
    location.value = params.location ?? ''
    description.value = params.description ?? ''
    allDay.value = params.allDay === true
    withDate.value = params.start != null && params.end != null
    eventType.value = params.type ?? 'VEVENT'
    status.value = params.status === true
    isPrivateEvent.value = params.isPrivate === true
    excluded.value = params.excluded === true
    appointment.value = params.appointment === true
    const eventOwner = params.owner ?? ''
    owner.value = eventOwner
    organizer.value = params.organizer ?? userPublicId.value
    attendees.value = params.attendees ?? []
    onAttendeeDecline.value = params.onAttendeeDecline ?? null
    setCurrentAttenderStatus(currentAttendeeEmail.value, attendees.value)
    displayedAlarms.value = createDisplayedAlarms(
      params.alarms ?? [...calendarSettings.value.defaultReminders],
    )
    guestsEdit.value = false

    setDateFields(start, end, allDay.value)

    const parsedRrule = parseCalendarRrule(params.rrule)
    repeatPeriod.value = (parsedRrule?.period ?? CALENDAR_REPEAT_PERIOD.None) as CalendarRepeatPeriodValue
    repeatInterval.value = parsedRrule?.interval ?? 1
    repeatAlways.value = parsedRrule
      ? parsedRrule.end === 3
        ? CALENDAR_ALWAYS.Enable
        : CALENDAR_ALWAYS.Disable
      : CALENDAR_ALWAYS.Enable
    weekdayFlags.value = applyRruleToWeekdayFlags(parsedRrule)

    if (parsedRrule?.until) {
      repeatEndDate.value = formatClientDate(new Date(parsedRrule.until * 1000), dateFormat.value)
    } else {
      const defaultRepeatEnd = new Date(end)
      defaultRepeatEnd.setDate(defaultRepeatEnd.getDate() + 7)
      repeatEndDate.value = formatClientDate(defaultRepeatEnd, dateFormat.value)
    }

    const calendar = selectedCalendar.value
    // Legacy: selectedCalendarId.subscribe sets owner from calendar, then isMyEvent uses
    // oParameters.Owner (not this.owner), then this.owner(oParameters.Owner) restores it.
    const calendarOwner = calendar?.owner ?? ''
    // Same as changeCalendarColor: clear then set for fade binding parity.
    calendarColor.value = ''
    calendarColor.value = calendar?.color ?? '#f09650'
    if (calendar) {
      owner.value = calendar.owner
    }
    isMyEvent.value = computeIsMyEvent(
      eventOwner,
      calendarOwner,
      organizer.value,
      appointment.value,
    )
    owner.value = eventOwner
    updateEditableState(calendar ?? null)
  }

  const datesRowLabel = computed(() => {
    const range = buildStartEndDates()

    if (!range) {
      return ''
    }

    return formatCalendarEventVisibleDate(
      range.start,
      range.end,
      allDay.value,
      dateFormat.value,
    )
  })

  const monthlyDayText = computed(() => {
    const date = parseClientDate(startDate.value, dateFormat.value)

    if (!date) {
      return ''
    }

    return t('CALENDARWEBCLIENT/LABEL_REPEAT_MONTHLY_DAY', {
      DAY: String(date.getDate()).padStart(2, '0'),
    })
  })

  const yearlyDayText = computed(() => {
    const date = parseClientDate(startDate.value, dateFormat.value)

    if (!date) {
      return ''
    }

    return t('CALENDARWEBCLIENT/LABEL_REPEAT_YEARLY_DAYMONTH', {
      DAYMONTH: formatDateMonthWithoutYear(date, dateFormat.value),
    })
  })

  function buildStartEndDates(): { start: Date; end: Date } | null {
    const start = parseTimeOnDate(startDate.value, startTime.value, dateFormat.value)
    let end = parseTimeOnDate(endDate.value, endTime.value, dateFormat.value)

    if (!start || !end) {
      return null
    }

    if (allDay.value) {
      end = new Date(end)
      end.setDate(end.getDate() + 1)
    }

    return { start, end }
  }

  function buildFormData(modified = true): CalendarEventFormData | null {
    const range = buildStartEndDates()

    if (!range) {
      return null
    }

    const repeatEnd = parseClientDate(repeatEndDate.value, dateFormat.value)
    const untilUnix = repeatEnd ? Math.floor(repeatEnd.getTime() / 1000) : null

    return {
      calendarId: sourceCalendarId.value || selectedCalendarId.value,
      newCalendarId: selectedCalendarId.value,
      id: id.value,
      uid: uid.value,
      recurrenceId: recurrenceId.value,
      allEvents: allEvents.value,
      subject: subject.value.trim(),
      allDay: allDay.value,
      location: location.value,
      description: description.value,
      alarms: displayedAlarms.value.map((alarm) => alarm.value),
      attendees: [...attendees.value],
      owner: owner.value,
      organizer: organizer.value,
      modified,
      type: eventType.value,
      status: status.value,
      withDate: withDate.value,
      isPrivate: allowSetPrivateEvent.value && isPrivateEvent.value,
      excluded: excluded.value,
      appointment: appointment.value,
      start: range.start,
      end: range.end,
      rrule: buildCalendarRrule({
        period: repeatPeriod.value,
        always: repeatAlways.value,
        untilUnix,
        interval: repeatInterval.value,
        weekdays: weekdayFlags.value,
      }),
    }
  }

  function selectStartWeekdayIfNeeded(): void {
    if (repeatPeriod.value !== CALENDAR_REPEAT_PERIOD.Weekly) {
      return
    }

    if (getSelectedWeekdays(weekdayFlags.value).length > 0) {
      return
    }

    const start = parseClientDate(startDate.value, dateFormat.value)

    if (!start) {
      return
    }

    // Local weekday → RRULE byday (correct mapping; legacy used getUTCDay with an offsetting bug).
    const byDay = (['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'] as const)[start.getDay()]

    if (!byDay) {
      return
    }

    weekdayFlags.value = {
      ...createEmptyWeekdayFlags(),
      [byDay]: true,
    }
  }

  watch(selectedCalendarId, () => {
    syncSelectedCalendarMeta()
  })

  watch(repeatPeriod, () => {
    selectStartWeekdayIfNeeded()
  })

  watch([startDate, startTime], () => {
    selectStartDate()
  }, { flush: 'sync' })

  watch([endDate, endTime], () => {
    selectEndDate()
  }, { flush: 'sync' })

  watch(allDay, (value, previous) => {
    if (!value && previous) {
      setActualTime()
    }
  }, { flush: 'sync' })

  return {
    calendarsList,
    selectedCalendarId,
    calendarColor,
    id,
    subject,
    location,
    description,
    allDay,
    withDate,
    eventType,
    status,
    isPrivateEvent,
    attendees,
    startDate,
    startTime,
    endDate,
    endTime,
    datesRowLabel,
    monthlyDayText,
    yearlyDayText,
    dateEdit,
    repeatPeriod,
    repeatInterval,
    repeatAlways,
    repeatEndDate,
    weekdayFlags,
    displayedAlarms,
    guestsEdit,
    guestEmail,
    alarmOptions,
    reminderPhraseParts,
    getAlarmLabel,
    addFirstAlarm,
    addAlarm,
    removeAlarm,
    toggleGuestsPanel,
    isEditForm,
    isTask,
    isTaskApp,
    isEditable,
    isEditableReminders,
    canDeleteEvent,
    allowConvertEventToTask,
    switchTask,
    showReminders,
    timeOptions,
    appointment,
    organizer,
    owner,
    isMyEvent,
    allowSetPrivateEvent,
    moduleConfig,
    calendarSettings,
    dateFormat,
    selectedCalendar,
    initialize,
    buildFormData,
    setDateFields,
    allEvents,
    uid,
    recurrenceId,
    excluded,
    attenderStatus,
    canEditAttendees,
    isAppointmentButtonsVisible,
    getAttenderTextStatus,
    getAttendeeStatusClass,
    applyAppointmentAction,
    currentAttendeeEmail,
  }
}
