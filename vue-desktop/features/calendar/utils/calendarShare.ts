import { getFullEmail } from '@/commons/utils/addressUtils'
import type { ComposeRecipient } from '@/features/mail-compose/types/recipient'

import { CALENDAR_ACCESS, type CalendarAccessValue, type CalendarShareEntry } from '../types/calendar'

export function shareEntryToRecipient(entry: CalendarShareEntry): ComposeRecipient {
  // Match legacy CalendarSharePopup.populateShares: when name is empty or equals
  // email, show only the email (avoid `"user@x" <user@x>`).
  const displayName = entry.name !== '' && entry.name !== entry.email ? entry.name : ''

  return {
    name: displayName,
    email: entry.email,
    fullEmail: getFullEmail(displayName, entry.email),
  }
}

export function recipientToShareEntry(
  recipient: ComposeRecipient,
  access: CalendarAccessValue,
): CalendarShareEntry {
  return {
    id: recipient.email,
    name: recipient.name,
    email: recipient.email,
    access,
  }
}

export function splitSharesByAccess(shares: CalendarShareEntry[]): {
  guests: ComposeRecipient[]
  owners: ComposeRecipient[]
} {
  const guests: ComposeRecipient[] = []
  const owners: ComposeRecipient[] = []

  for (const share of shares) {
    if (share.access === CALENDAR_ACCESS.Read) {
      guests.push(shareEntryToRecipient(share))
    } else if (share.access === CALENDAR_ACCESS.Write) {
      owners.push(shareEntryToRecipient(share))
    }
  }

  return { guests, owners }
}

export function mergeShareRecipients(
  guests: ComposeRecipient[],
  owners: ComposeRecipient[],
): CalendarShareEntry[] {
  return [
    ...guests.map((recipient) => recipientToShareEntry(recipient, CALENDAR_ACCESS.Read)),
    ...owners.map((recipient) => recipientToShareEntry(recipient, CALENDAR_ACCESS.Write)),
  ]
}

export function getShareConflictEmails(
  guests: ComposeRecipient[],
  owners: ComposeRecipient[],
): string[] {
  const guestEmails = new Set(guests.map((recipient) => recipient.email.toLowerCase()))
  const conflicts: string[] = []

  for (const owner of owners) {
    const email = owner.email.toLowerCase()

    if (guestEmails.has(email)) {
      conflicts.push(owner.fullEmail || owner.email)
    }
  }

  return conflicts
}
