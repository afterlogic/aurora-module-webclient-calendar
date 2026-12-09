import type { Ref } from 'vue'
import { computed, ref } from 'vue'

import { useModal } from '@/commons/composables/useModal'
import { showError } from '@/commons/composables/useReportPanel'
import { t } from '@/commons/i18n/i18n'

import CalendarSelectCalendarPopup from '../components/modals/CalendarSelectCalendarPopup.vue'
import type { CalendarListItem } from '../types/calendar'
import { useUploadCalendarMutation } from '../queries/uploadCalendar.mutation'
import { isCalendarEditable, pickDefaultCalendar } from '../utils/calendarList'

const INCORRECT_FILE_EXTENSION_ERROR_CODE = 811

function isFileDragEvent(event: DragEvent): boolean {
  return event.dataTransfer?.types.includes('Files') ?? false
}

function isIcsFile(file: File): boolean {
  const name = file.name.toLowerCase()

  return name.endsWith('.ics') || name.endsWith('.ical')
}

export function useCalendarIcsUpload(options: {
  calendars: Ref<CalendarListItem[]>
  onUploaded: () => void | Promise<void>
}) {
  const modal = useModal()
  const uploadCalendarMutation = useUploadCalendarMutation()

  const dragDepth = ref(0)
  const dragActive = ref(false)
  const uploading = ref(false)

  const editableCalendars = computed(() =>
    options.calendars.value.filter((calendar) => isCalendarEditable(calendar)),
  )

  const dragActiveVisible = computed(
    () => dragActive.value && editableCalendars.value.length > 0 && !uploading.value,
  )

  async function uploadToCalendar(calendarId: string, file: File): Promise<void> {
    uploading.value = true

    try {
      await uploadCalendarMutation.mutateAsync({ calendarId, file })
      await options.onUploaded()
    } catch (error) {
      const errorCode = (error as { errorCode?: number }).errorCode

      if (errorCode === INCORRECT_FILE_EXTENSION_ERROR_CODE) {
        showError(t('CALENDARWEBCLIENT/ERROR_FILE_NOT_ICS'))
      } else if (errorCode == null) {
        showError(t('COREWEBCLIENT/ERROR_UPLOAD_FILE'))
      }
    } finally {
      uploading.value = false
    }
  }

  async function resolveCalendarAndUpload(file: File): Promise<void> {
    const editable = editableCalendars.value

    if (editable.length === 0) {
      showError(t('CALENDARWEBCLIENT/ERROR_NO_EDITABLE_CALENDAR'))
      return
    }

    if (!isIcsFile(file)) {
      showError(t('CALENDARWEBCLIENT/ERROR_FILE_NOT_ICS'))
      return
    }

    const defaultCalendar = pickDefaultCalendar(editable)

    if (!defaultCalendar) {
      showError(t('CALENDARWEBCLIENT/ERROR_NO_EDITABLE_CALENDAR'))
      return
    }

    if (editable.length === 1) {
      await uploadToCalendar(editable[0]!.id, file)
      return
    }

    await modal.openModal(
      CalendarSelectCalendarPopup,
      {
        options: {
          calendars: editable,
          defaultCalendarId: defaultCalendar.id,
          onSelect: async (calendarId: string) => {
            await uploadToCalendar(calendarId, file)
          },
        },
      },
      {
        rootClass: 'calendar_popup calendar_select',
        closeOnBackdropClick: true,
        closeOnEscape: true,
      },
    ).promise
  }

  function onDragEnter(event: DragEvent): void {
    if (!isFileDragEvent(event) || editableCalendars.value.length === 0) {
      return
    }

    dragDepth.value += 1
    dragActive.value = true
  }

  function onDragLeave(event: DragEvent): void {
    if (!isFileDragEvent(event)) {
      return
    }

    dragDepth.value = Math.max(0, dragDepth.value - 1)

    if (dragDepth.value === 0) {
      dragActive.value = false
    }
  }

  function onDragOver(event: DragEvent): void {
    if (!isFileDragEvent(event) || editableCalendars.value.length === 0) {
      return
    }

    event.preventDefault()
  }

  function onDrop(event: DragEvent): void {
    dragDepth.value = 0
    dragActive.value = false

    const file = event.dataTransfer?.files?.[0]

    if (!file) {
      return
    }

    event.preventDefault()
    void resolveCalendarAndUpload(file)
  }

  return {
    dragActiveVisible,
    uploading,
    onDragEnter,
    onDragLeave,
    onDragOver,
    onDrop,
  }
}
