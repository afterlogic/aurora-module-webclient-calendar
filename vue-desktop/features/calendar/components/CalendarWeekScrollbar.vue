<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, shallowRef } from 'vue'

import { useCustomScrollbar } from '@/commons/composables/useCustomScrollbar'

const props = defineProps<{ scroller: HTMLElement }>()
const scroller = shallowRef(props.scroller)
const host = props.scroller.parentElement
const trackRef = ref<HTMLElement | null>(null)

const {
  isScrollable,
  isDragging,
  isHovering,
  scrollTopPx,
  thumbHeightPercent,
  thumbOffsetPx,
  onMouseEnter,
  onMouseLeave,
  onThumbMouseDown,
} = useCustomScrollbar(scroller, trackRef)

function syncDraggedThumb(): void {
  if (isDragging.value) {
    scrollTopPx.value = scroller.value.scrollTop
  }
}

onMounted(() => {
  host?.addEventListener('mouseenter', onMouseEnter)
  host?.addEventListener('mouseleave', onMouseLeave)
  scroller.value.addEventListener('scroll', syncDraggedThumb, { passive: true })

  if (host?.matches(':hover')) {
    onMouseEnter()
  }
})

onBeforeUnmount(() => {
  host?.removeEventListener('mouseenter', onMouseEnter)
  host?.removeEventListener('mouseleave', onMouseLeave)
  scroller.value.removeEventListener('scroll', syncDraggedThumb)
})
</script>

<template>
  <Teleport v-if="host" :to="host">
    <div
      v-show="isScrollable"
      ref="trackRef"
      class="calendar-week-scrollbar customscroll-scrollbar customscroll-scrollbar-vertical"
      :class="{ 'customscroll-scrollbar-shown': isDragging || isHovering }"
    >
      <div
        :style="{ height: `${thumbHeightPercent}%`, transform: `translateY(${thumbOffsetPx}px)` }"
        @mousedown.prevent="onThumbMouseDown"
      />
    </div>
  </Teleport>
</template>
