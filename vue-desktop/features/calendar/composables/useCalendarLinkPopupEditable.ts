import { ref, type Ref } from 'vue'

export interface CalendarLinkPopupEditableApi {
  visibleLinkPopup: Ref<boolean>
  visibleLinkHref: Ref<boolean>
  linkHref: Ref<string>
  allowEditLinks: Ref<boolean>
  bindDom: (
    popupRef: Ref<HTMLElement | null>,
    hrefPopupRef: Ref<HTMLElement | null>,
  ) => void
  onOpen: () => void
  onClose: () => void
  initInputField: (inputField: HTMLElement, allowEdit: boolean) => void
  hideLinkPopup: () => void
  showChangeLink: () => void
  changeLink: () => void
  hideChangeLink: () => void
  removeCurrentLink: () => void
  closeAllPopups: () => void
}

/** Ports legacy CLinkPopupEditableView for description/location link editing. */
export function useCalendarLinkPopupEditable(): CalendarLinkPopupEditableApi {
  const visibleLinkPopup = ref(false)
  const visibleLinkHref = ref(false)
  const linkHref = ref('')
  const allowEditLinks = ref(false)

  let linkPopupEl: HTMLElement | null = null
  let linkHrefEl: HTMLElement | null = null
  let currLink: HTMLAnchorElement | null = null

  function onBodyClick(event: MouseEvent): void {
    const target = event.target as Node | null

    if (!(target instanceof Element) || target.closest('div.inline_popup') == null) {
      closeAllPopups()
    }
  }

  function bindDom(
    popupRef: Ref<HTMLElement | null>,
    hrefPopupRef: Ref<HTMLElement | null>,
  ): void {
    linkPopupEl = popupRef.value
    linkHrefEl = hrefPopupRef.value
  }

  function onOpen(): void {
    document.body.addEventListener('click', onBodyClick)
  }

  function onClose(): void {
    document.body.removeEventListener('click', onBodyClick)
  }

  function hideLinkPopup(): void {
    visibleLinkPopup.value = false
  }

  function hideChangeLink(): void {
    visibleLinkHref.value = false
  }

  function closeAllPopups(): void {
    currLink = null
    hideLinkPopup()
    hideChangeLink()
  }

  function normaliseURL(text: string): string {
    return /^(https?:\/\/|mailto:|tel:)/i.test(text) ? text : `http://${text}`
  }

  function showLinkPopup(link: HTMLAnchorElement, inputField: HTMLElement): void {
    const inputFieldParent = inputField.closest('div.row') as HTMLElement | null

    if (!inputFieldParent || !linkPopupEl || !linkHrefEl) {
      return
    }

    // Legacy uses jQuery .position() relative to offset parents.
    const rowLeft = inputFieldParent.offsetLeft
    const rowTop = inputFieldParent.offsetTop
    const linkLeft = link.offsetLeft
    const linkTop = link.offsetTop
    const cssLeft = Math.round(linkLeft + rowLeft)
    const cssTop = Math.round(linkTop + link.offsetHeight + rowTop)

    currLink = link
    linkHref.value = link.getAttribute('href') || link.textContent || ''
    linkPopupEl.style.left = `${cssLeft}px`
    linkPopupEl.style.top = `${cssTop}px`
    linkHrefEl.style.left = `${cssLeft}px`
    linkHrefEl.style.top = `${cssTop}px`
    visibleLinkPopup.value = true
  }

  function initInputField(inputField: HTMLElement, allowEdit: boolean): void {
    inputField.addEventListener('click', (event) => {
      const target = event.target as HTMLElement | null
      const anchor = target?.closest('a') as HTMLAnchorElement | null

      if (!anchor || !inputField.contains(anchor)) {
        return
      }

      if (event.ctrlKey || event.metaKey) {
        window.open(anchor.href, '_blank')
        event.preventDefault()
        event.stopPropagation()
        return
      }

      if (visibleLinkPopup.value && currLink === anchor) {
        currLink = null
        hideLinkPopup()
      } else {
        allowEditLinks.value = allowEdit
        showLinkPopup(anchor, inputField)
      }

      event.preventDefault()
      event.stopPropagation()
    })
  }

  function showChangeLink(): void {
    visibleLinkHref.value = true
    hideLinkPopup()
  }

  function changeLinkHref(newHref: string): void {
    const normHref = normaliseURL(newHref)

    if (!currLink) {
      return
    }

    if (currLink.getAttribute('href') === currLink.textContent) {
      currLink.textContent = normHref
    }

    currLink.setAttribute('href', normHref)
    currLink = null
  }

  function changeLink(): void {
    changeLinkHref(linkHref.value)
    hideChangeLink()
  }

  function removeCurrentLink(): void {
    if (!currLink || !document.createRange || !window.getSelection) {
      return
    }

    const range = document.createRange()
    const selection = window.getSelection()

    if (!selection) {
      return
    }

    range.selectNodeContents(currLink)
    selection.removeAllRanges()
    selection.addRange(range)
    document.execCommand('unlink')
    currLink = null
    hideLinkPopup()
  }

  return {
    visibleLinkPopup,
    visibleLinkHref,
    linkHref,
    allowEditLinks,
    bindDom,
    onOpen,
    onClose,
    initInputField,
    hideLinkPopup,
    showChangeLink,
    changeLink,
    hideChangeLink,
    removeCurrentLink,
    closeAllPopups,
  }
}
