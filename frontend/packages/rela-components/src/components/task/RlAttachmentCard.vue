<script setup lang="ts">
/**
 * One attached file: a kind-coloured icon (or a thumbnail), the name, and a
 * line with the kind and what a click does.
 *
 * With an `href` the card has a download link, which stretches over the card
 * so a click anywhere on it downloads. Without one the card is a button that
 * emits `click`, or plain content when `static`. The remove button sits
 * beside that area rather than inside it, since a control inside a link is
 * invalid and unreachable by keyboard.
 */
import { computed } from 'vue'
import type { Attachment, AttachmentKind } from '../../types'
import type { IconName } from '../common/icons'
import RlIcon from '../common/RlIcon.vue'
import RlIconButton from '../common/RlIconButton.vue'
import { useMessages } from '../../composables/useMessages'

const messages = useMessages()

const { attachment, removable = false, busy = false, static: isStatic = false } = defineProps<{
  attachment: Attachment
  /** Shows a remove button. */
  removable?: boolean
  /** Disables the remove button, for example while a write is running. */
  busy?: boolean
  /** Nothing to open: a card without an `href` is then not a button. */
  static?: boolean
}>()
const emit = defineEmits<{ click: [attachment: Attachment]; remove: [attachment: Attachment] }>()

const kindLabel = computed<Record<AttachmentKind, string>>(() => ({
  pdf: 'PDF',
  doc: 'DOC',
  sheet: messages.chromeText({ key: 'fileKindSheet' }),
  image: messages.chromeText({ key: 'fileKindImage' }),
  text: messages.chromeText({ key: 'fileKindText' }),
  archive: messages.chromeText({ key: 'fileKindArchive' }),
  other: messages.chromeText({ key: 'fileKindOther' }),
}))

const kindIcon: Record<AttachmentKind, IconName> = {
  pdf: 'file',
  doc: 'document',
  sheet: 'spreadsheet',
  image: 'image',
  text: 'document',
  archive: 'archive',
  other: 'file',
}

const isButton = computed(() => !attachment.href && !isStatic)
const action = computed(
  () => attachment.action ?? (attachment.href ? messages.chromeText({ key: 'download' }) : undefined),
)
</script>

<template>
  <div class="rl-attachment-card">
    <component
      :is="isButton ? 'button' : 'div'"
      class="rl-attachment-card__main"
      :class="{ 'rl-attachment-card__main--clickable': !isStatic || attachment.href }"
      :type="isButton ? 'button' : undefined"
      :title="attachment.name"
      @click="isButton && emit('click', attachment)"
    >
      <img
        v-if="attachment.preview"
        :src="attachment.preview"
        alt=""
        class="rl-attachment-card__icon rl-attachment-card__preview"
      />
      <span v-else class="rl-attachment-card__icon" :class="`rl-attachment-card__icon--${attachment.kind}`">
        <span v-if="attachment.kind === 'pdf'" class="rl-attachment-card__letters" aria-hidden="true">PDF</span>
        <RlIcon v-else :name="kindIcon[attachment.kind]" :size="22" />
      </span>
      <span class="rl-attachment-card__body">
        <span class="rl-attachment-card__name">{{ attachment.name }}</span>
        <span class="rl-attachment-card__meta">
          {{ kindLabel[attachment.kind] }}<template v-if="action"> &middot; <a
            v-if="attachment.href"
            class="rl-attachment-card__link"
            :href="attachment.href"
            :download="attachment.name"
          >{{ action }}<span class="rl-visually-hidden">&nbsp;{{ attachment.name }}</span></a><template v-else>{{ action }}</template></template>
        </span>
        <span
          v-if="attachment.checksum"
          class="rl-attachment-card__meta rl-attachment-card__checksum"
          :title="`SHA-256 ${attachment.checksum}`"
        >
          SHA-256 {{ attachment.checksum.slice(0, 12) }}
        </span>
      </span>
    </component>
    <RlIconButton
      v-if="removable"
      class="rl-attachment-card__remove"
      icon="x"
      tone="danger"
      :size="16"
      :label="messages.removeFile({ name: attachment.name })"
      :disabled="busy"
      @click="emit('remove', attachment)"
    />
  </div>
</template>

<style scoped>
.rl-attachment-card {
  display: flex;
  align-items: center;
  gap: var(--rl-space-1);
  min-width: 0;
  padding-right: var(--rl-space-2);
  border: 1px solid var(--rl-color-border);
  border-radius: var(--rl-radius-md);
  background: var(--rl-color-bg-raised);
  box-shadow: var(--rl-shadow-sm);
  transition: background-color var(--rl-duration-fast) var(--rl-ease);
}
.rl-attachment-card:hover { background: var(--rl-color-bg-sunken); }

.rl-attachment-card__main {
  display: flex;
  flex: 1;
  align-items: center;
  gap: var(--rl-space-4);
  min-width: 0;
  padding: var(--rl-space-3);
  border: none;
  border-radius: inherit;
  background: none;
  color: inherit;
  font-family: inherit;
  text-align: left;
  position: relative;
}
.rl-attachment-card__main--clickable { cursor: pointer; }

.rl-attachment-card__link {
  color: inherit;
  text-decoration: none;
}
.rl-attachment-card__link::after {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: var(--rl-radius-md);
}
.rl-attachment-card:hover .rl-attachment-card__link { text-decoration: underline; }
.rl-attachment-card__link:focus-visible { outline: none; }
.rl-attachment-card__link:focus-visible::after {
  outline: 2px solid var(--rl-color-focus);
  outline-offset: 1px;
}

/*
 * The remove button waits for the pointer, so a stray click on a list of
 * files cannot hit it. Keyboard focus shows it too. A touch screen has no
 * hover, so there it stays visible.
 */
@media (hover: hover) {
  .rl-attachment-card__remove { opacity: 0; }
  .rl-attachment-card:hover .rl-attachment-card__remove,
  .rl-attachment-card:focus-within .rl-attachment-card__remove { opacity: 1; }
}

.rl-attachment-card__main:focus-visible {
  outline: 2px solid var(--rl-color-focus);
  outline-offset: 1px;
}

.rl-attachment-card__icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  flex: none;
  border-radius: var(--rl-radius-md);
  color: var(--rl-color-text-inverse);
}

.rl-attachment-card__letters {
  font-size: 12px;
  font-weight: 700;
}

.rl-attachment-card__preview { object-fit: cover; }

.rl-attachment-card__icon--pdf   { background: var(--rl-color-file-pdf); }
.rl-attachment-card__icon--doc   { background: var(--rl-color-file-doc); }
.rl-attachment-card__icon--sheet { background: var(--rl-color-file-sheet); }
.rl-attachment-card__icon--image { background: var(--rl-color-file-image); }
.rl-attachment-card__icon--text,
.rl-attachment-card__icon--archive,
.rl-attachment-card__icon--other { background: var(--rl-color-file-other); }

.rl-attachment-card__body {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.rl-attachment-card__name {
  font-size: var(--rl-font-size-md);
  color: var(--rl-color-text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.rl-attachment-card__meta {
  font-size: var(--rl-font-size-xs);
  color: var(--rl-color-text-muted);
}

.rl-attachment-card__checksum {
  font-family: var(--rl-font-family-mono);
}
</style>
