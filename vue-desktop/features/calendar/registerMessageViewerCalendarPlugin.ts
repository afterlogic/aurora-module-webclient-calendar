import { registerMessageViewerPaneController } from '@/features/mail/registerMessageViewerController'

import MailCalendarIcalAttachment from '@/features/mail/components/MailCalendarIcalAttachment.vue'

export function registerCalendarMessageViewerPlugin(): void {
  registerMessageViewerPaneController(
    'CalendarIcal',
    'BeforeMessageBody',
    MailCalendarIcalAttachment,
  )
}
