<script setup lang="ts">
import { nextTick, onMounted, ref, watch } from 'vue'

import type { CalendarLinkPopupEditableApi } from '../composables/useCalendarLinkPopupEditable'
import {
  calendarHtmlToPlain,
  calendarPlainToEditableHtml,
  calendarPlainToHtml,
} from '../utils/calendarEditableHtml'

const props = defineProps<{
  modelValue: string
  isEditable: boolean
  placeholder: string
  linkPopup: CalendarLinkPopupEditableApi
  allowEditLinks?: boolean
  rowClass?: string
}>()

const emit = defineEmits<{
  'update:modelValue': [value: string]
}>()

const dataFocus = ref(false)
const dataHtml = ref('')
const editableRef = ref<HTMLElement | null>(null)
let syncingFromModel = false
let linkFieldInitialized = false

function setHtmlFromPlain(plain: string): void {
  dataHtml.value = calendarPlainToEditableHtml(plain)

  if (editableRef.value) {
    syncingFromModel = true
    editableRef.value.innerHTML = dataHtml.value
    syncingFromModel = false
  }
}

function emitPlainFromDom(): void {
  if (!editableRef.value || syncingFromModel) {
    return
  }

  dataHtml.value = editableRef.value.innerHTML
  emit('update:modelValue', calendarHtmlToPlain(dataHtml.value))
}

function onContentChange(event: KeyboardEvent): void {
  if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) {
    return
  }

  emitPlainFromDom()
}

function onPaste(event: ClipboardEvent): void {
  const clipboardData = event.clipboardData

  if (!clipboardData) {
    return
  }

  const text = clipboardData.getData('text') ?? ''
  const html = calendarPlainToHtml(text, true)
  document.execCommand('insertHTML', false, html)
  event.preventDefault()
  emitPlainFromDom()
}

function onCut(): void {
  window.setTimeout(() => {
    emitPlainFromDom()
  }, 0)
}

function focusField(): void {
  dataFocus.value = true
  editableRef.value?.focus()
}

function insertHtml(html: string): void {
  if (!editableRef.value) {
    return
  }

  editableRef.value.focus()
  document.execCommand('insertHTML', false, html)
  emitPlainFromDom()
}

function setCursorAtEnd(): void {
  if (!editableRef.value) {
    return
  }

  const range = document.createRange()
  const selection = window.getSelection()

  range.selectNodeContents(editableRef.value)
  range.collapse(false)
  selection?.removeAllRanges()
  selection?.addRange(range)
}

watch(
  () => props.modelValue,
  (value) => {
    const currentPlain = editableRef.value
      ? calendarHtmlToPlain(editableRef.value.innerHTML)
      : calendarHtmlToPlain(dataHtml.value)

    if (value === currentPlain) {
      return
    }

    setHtmlFromPlain(value)
  },
)

watch(
  () => props.isEditable,
  async (editable) => {
    if (!editable) {
      return
    }

    await nextTick()

    if (editableRef.value && !linkFieldInitialized) {
      props.linkPopup.initInputField(editableRef.value, props.allowEditLinks !== false)
      linkFieldInitialized = true
    }

    if (editableRef.value && dataHtml.value !== '' && editableRef.value.innerHTML === '') {
      editableRef.value.innerHTML = dataHtml.value
    }
  },
)

onMounted(async () => {
  setHtmlFromPlain(props.modelValue)
  await nextTick()

  if (props.isEditable && editableRef.value) {
    props.linkPopup.initInputField(editableRef.value, props.allowEditLinks !== false)
    linkFieldInitialized = true
  }
})

defineExpose({
  focus: focusField,
  insertHtml,
  setCursorAtEnd,
  dataFocus,
})
</script>

<template>
  <div
    v-show="isEditable || dataHtml !== ''"
    class="row"
    :class="[rowClass, { focused: dataFocus, filled: dataHtml.length > 0 }]"
  >
    <div class="value scrollable_field" style="max-height: 150px">
      <div class="scroll-inner">
        <label
          v-if="isEditable"
          class="label placeholder"
          @click="focusField"
        >
          {{ placeholder }}
        </label>
        <span
          v-if="!isEditable"
          class="input"
          v-html="dataHtml"
        />
        <div
          v-else
          ref="editableRef"
          contenteditable="true"
          class="input autosize"
          @focus="dataFocus = true"
          @blur="dataFocus = false"
          @keyup="onContentChange"
          @paste="onPaste"
          @cut="onCut"
        />
      </div>
    </div>
  </div>
</template>
