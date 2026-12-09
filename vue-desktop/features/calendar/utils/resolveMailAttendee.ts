import { useSettingsStore } from '@/commons/store'

import type { MailAddress } from '@/features/mail/utils/mailMessage'
import { parseMailAccounts } from '@/features/mail/utils/parseMailAccounts'

export function resolveMailAttendeeEmail(toAddresses: MailAddress[]): string {
  const settingsStore = useSettingsStore()
  const accounts = parseMailAccounts(settingsStore.get('Mail.Accounts'))
  const accountEmails = accounts.map((account) => account.Email.toLowerCase())

  for (const accountEmail of accountEmails) {
    const found = toAddresses.find((address) => address.email.toLowerCase() === accountEmail)

    if (found) {
      return found.email
    }
  }

  return ''
}

export function resolveMailAttendeeEmailFromStrings(toEmails: string[]): string {
  return resolveMailAttendeeEmail(
    toEmails.map((email) => ({
      email,
      displayName: '',
    })),
  )
}
