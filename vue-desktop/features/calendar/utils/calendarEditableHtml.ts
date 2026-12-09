/** Matches CoreWebclient TextUtils.isHtml / plainToHtml / htmlToPlain for calendar editable fields. */

export function isCalendarHtmlText(text: string): boolean {
  return /<\/?[a-zA-Z-]+(?:\s|\s[^>]+|\S)?>/i.test(text)
}

export function calendarPlainToHtml(text = '', prepareLinks = false): string {
  let html = text
    .toString()
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;')
    .replaceAll('&gt;', ' &gt;')

  if (prepareLinks) {
    const httpPattern = /(\b(?:https?|ftp):\/\/[-A-Z0-9+&@#/%?=~_|!:,.;]*[-A-Z0-9+&@#/%=~_|])/gim
    html = html.replace(httpPattern, '<a href="$1" target="_blank">$1</a>')

    const wwwPattern = /(^|[^/])(www\.[\S]+(\b|$))/gim
    html = html.replace(wwwPattern, '$1<a href="http://$2" target="_blank">$2</a>')

    const emailPattern = /(([a-zA-Z0-9\-_\.])+@[a-zA-Z_]+?(\.[a-zA-Z]{2,6})+)/gim
    html = html.replace(emailPattern, '<a href="mailto:$1">$1</a>')
  }

  html = html.replaceAll(' &gt;', '&gt;')

  return html.replace(/\r/g, '').replace(/\n/g, '<br />')
}

export function calendarHtmlToPlain(html = ''): string {
  return html
    .toString()
    .replace(/([^>]{1})<div>/gi, '$1\n')
    .replace(/<style[^>]*>[^<]*<\/style>/gi, '\n')
    .replace(/<br *\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n')
    .replace(/<\/div>/gi, '\n')
    .replace(/<a [^>]*href="([^"]*?)"[^>]*>(.*?)<\/a>/gi, '$2')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
}

export function calendarPlainToEditableHtml(data: string): string {
  let prepared = String(data ?? '')

  if (!isCalendarHtmlText(prepared)) {
    prepared = calendarPlainToHtml(prepared, true)
  } else {
    prepared = prepared.replace(/\r/g, '').replace(/\n/g, '<br />')
  }

  return prepared
}
