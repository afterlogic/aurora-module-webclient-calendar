<script setup lang="ts">
import { computed } from 'vue'

import { t } from '@/commons/i18n/i18n'
import { CALENDAR_ACCESS, type CalendarListItem } from '@/features/calendar/types/calendar'
import { isCalendarEditable } from '@/features/calendar/utils/calendarList'

const props = defineProps<{
  calendar: CalendarListItem
  open: boolean
  colors: string[]
  allowShare: boolean
  isOwner: boolean
}>()

const emit = defineEmits<{
  edit: []
  import: []
  link: []
  share: []
  remove: []
  unsubscribe: []
  color: [color: string]
}>()

const editable = computed(() => isCalendarEditable(props.calendar))

const showEdit = computed(
  () => editable.value && (!props.calendar.isSharedToAll || props.isOwner),
)

const showImport = computed(() => editable.value && !props.calendar.subscribed)

const showLink = computed(() => !props.calendar.subscribed)

const showShare = computed(
  () => props.allowShare && !props.calendar.subscribed && props.calendar.access !== CALENDAR_ACCESS.Read,
)
</script>

<template>
  <div
    class="item"
    :class="{ expand: open }"
    :style="{ backgroundColor: calendar.color }"
  >
    <span class="dropdown">
      <span class="dropdown_helper">
        <span class="dropdown_arrow"><span /></span>
        <span class="dropdown_content" :style="{ backgroundColor: calendar.color }">
          <span v-if="showEdit" class="item" @click.stop="emit('edit')">
            {{ t('CALENDARWEBCLIENT/ACTION_EDIT_CALENDAR') }}
          </span>
          <span v-if="showImport" class="item" @click.stop="emit('import')">
            {{ t('CALENDARWEBCLIENT/ACTION_IMPORT_CALENDAR') }}
          </span>
          <span v-if="showLink" class="item" @click.stop="emit('link')">
            {{ t('CALENDARWEBCLIENT/ACTION_GET_CALENDAR_LINK') }}
          </span>
          <span
            v-if="showShare"
            class="item"
            data-test-id="calendar-menu-share"
            @click.stop="emit('share')"
          >
            {{ t('CALENDARWEBCLIENT/ACTION_SHARE_AND_PUBLISH') }}
          </span>
          <span
            v-if="isOwner"
            class="item"
            data-test-id="calendar-menu-delete"
            @click.stop="emit('remove')"
          >
            {{ t('CALENDARWEBCLIENT/ACTION_REMOVE_CALENDAR') }}
          </span>
          <span
            v-if="!isOwner && !calendar.isSharedToAll"
            class="item"
            data-test-id="calendar-menu-unsubscribe"
            @click.stop="emit('unsubscribe')"
          >
            {{ t('CALENDARWEBCLIENT/ACTION_UNSUBSCRIBE_CALENDAR') }}
          </span>
          <span v-if="showEdit || isOwner" class="separator" />
          <span v-if="editable" class="colors">
            <span
              v-for="color in colors"
              :key="color"
              class="item color_pick"
              :class="{ selected: calendar.color === color }"
              :style="{ backgroundColor: color }"
              @click.stop="emit('color', color)"
            />
          </span>
        </span>
      </span>
    </span>
  </div>
</template>
