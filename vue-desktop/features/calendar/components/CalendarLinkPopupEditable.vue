<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'

import { t } from '@/commons/i18n/i18n'

import {
  useCalendarLinkPopupEditable,
  type CalendarLinkPopupEditableApi,
} from '../composables/useCalendarLinkPopupEditable'

const props = defineProps<{
  api: CalendarLinkPopupEditableApi
}>()

const popupRef = ref<HTMLElement | null>(null)
const hrefPopupRef = ref<HTMLElement | null>(null)

onMounted(() => {
  props.api.bindDom(popupRef, hrefPopupRef)
  props.api.onOpen()
})

onUnmounted(() => {
  props.api.onClose()
})
</script>

<template>
  <div
    v-show="api.visibleLinkPopup.value"
    ref="popupRef"
    class="inline_popup"
  >
    <a
      target="_blank"
      :href="api.linkHref.value"
      @click="api.hideLinkPopup()"
    >
      {{ api.linkHref.value }}
    </a>
    <span
      v-if="api.allowEditLinks.value"
      class="button"
      @click="api.showChangeLink()"
    >
      {{ t('COREWEBCLIENT/ACTION_CHANGE_URL') }}
    </span>
    <span
      v-if="api.allowEditLinks.value"
      class="button"
      @click="api.removeCurrentLink()"
    >
      {{ t('COREWEBCLIENT/ACTION_REMOVE') }}
    </span>
  </div>
  <div
    v-show="api.visibleLinkHref.value"
    ref="hrefPopupRef"
    class="inline_popup"
  >
    <input v-model="api.linkHref.value" type="text" spellcheck="false" />
    <span class="button" @click="api.changeLink()">
      {{ t('COREWEBCLIENT/ACTION_OK') }}
    </span>
    <span class="button" @click="api.hideChangeLink()">
      {{ t('COREWEBCLIENT/ACTION_CANCEL') }}
    </span>
  </div>
</template>
