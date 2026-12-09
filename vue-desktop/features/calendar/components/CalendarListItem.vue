<script setup lang="ts">
import { CALENDAR_ACCESS, type CalendarListItem } from '@/features/calendar/types/calendar'

const props = defineProps<{
  calendar: CalendarListItem
  menuOpen: boolean
}>()

const emit = defineEmits<{
  toggleActive: [calendar: CalendarListItem]
  toggleMenu: [itemElement: HTMLElement]
  openLink: [calendar: CalendarListItem]
}>()

function onToggleActive(event: MouseEvent): void {
  event.preventDefault()
  event.stopPropagation()
  emit('toggleActive', props.calendar)
}

function onMenuClick(event: MouseEvent): void {
  event.stopPropagation()
  const itemElement = (event.currentTarget as HTMLElement).closest('.item')

  if (itemElement instanceof HTMLElement) {
    emit('toggleMenu', itemElement)
  }
}

function onPublicClick(event: MouseEvent): void {
  event.preventDefault()
  event.stopPropagation()
  emit('openLink', props.calendar)
}
</script>

<template>
  <div
    class="item"
    data-test-id="calendar-item"
    :class="{
      inactive: !calendar.active,
      readonly: calendar.access === CALENDAR_ACCESS.Read,
      expand: menuOpen,
    }"
    :style="{ backgroundColor: calendar.color }"
  >
    <div class="label-container" @click="onToggleActive">
      <label class="custom_checkbox" :class="{ checked: calendar.active }">
        <span class="icon" />
        <input
          type="checkbox"
          tabindex="-1"
          :checked="calendar.active"
          @click.prevent.stop
        />
      </label>
      <span
        v-if="calendar.isPublic"
        class="icon public"
        @click="onPublicClick"
      />
      <span class="title fadeout">
        <span v-fade-color="calendar.color">
          {{ calendar.name }}{{ calendar.isShared ? ` - ${calendar.owner}` : '' }}
        </span>
      </span>
    </div>
    <div class="button-container">
      <span class="control" data-test-id="calendar-item-menu" @click="onMenuClick" />
    </div>
  </div>
</template>
