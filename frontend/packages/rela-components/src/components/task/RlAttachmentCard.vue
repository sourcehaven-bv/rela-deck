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

const lines = 'M11 13h18M11 19h18M11 25h18M11 31h11'

/** The white symbol of each kind, as a path on a 40x40 grid. */
const kindSymbol: Record<AttachmentKind, string> = {
  pdf: 'M19 9c3 0 2.5 6.5 0 12.5S12.5 31 10 31s-1.5-4 5-6.2 15.5-2.3 15.5.7-5.5 1-9-2.8S16 9 19 9z',
  doc: lines,
  sheet: 'M11 13h18v18H11zM11 19h18M11 25h18M20 13v18',
  image: 'M11 13h18v18H11zM11 28l6-6 4 4 3-3 5 5M23.5 18h.01',
  text: lines,
  archive: 'M10 12h20v5H10zM12 17v14h16V17M17.5 22h5',
  other: 'M12 20h.01M20 20h.01M28 20h.01',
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
        <svg viewBox="0 0 40 40" aria-hidden="true">
          <path
            class="rl-attachment-card__sheet"
            d="M7 0h19.5a7 7 0 0 1 4.8 1.9l6.5 6.3A7 7 0 0 1 40 13.2V33a7 7 0 0 1-7 7H7a7 7 0 0 1-7-7V7a7 7 0 0 1 7-7z"
          />
          <path class="rl-attachment-card__symbol" :d="kindSymbol[attachment.kind]" />
        </svg>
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
  position: relative;
  display: flex;
  align-items: center;
  min-width: 0;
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
  /* Over the card, so a hidden button takes no room from the name. */
  .rl-attachment-card__remove {
    position: absolute;
    top: var(--rl-space-1);
    right: var(--rl-space-1);
    background: var(--rl-color-bg-sunken);
    opacity: 0;
    /* A tap on a hidden button reaches the link under it. */
    pointer-events: none;
  }
  .rl-attachment-card:hover .rl-attachment-card__remove,
  .rl-attachment-card:focus-within .rl-attachment-card__remove {
    opacity: 1;
    pointer-events: auto;
  }
}

.rl-attachment-card__main:focus-visible {
  outline: 2px solid var(--rl-color-focus);
  outline-offset: 1px;
}

.rl-attachment-card__icon {
  width: 40px;
  height: 40px;
  flex: none;
}
.rl-attachment-card__icon svg { display: block; }

.rl-attachment-card__sheet { fill: currentColor; }
/* White in both themes: at least 3:1 on every file colour. */
.rl-attachment-card__symbol {
  fill: none;
  stroke: #fff;
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.rl-attachment-card__preview {
  object-fit: cover;
  border-radius: var(--rl-radius-md);
}

.rl-attachment-card__icon--pdf   { color: var(--rl-color-file-pdf); }
.rl-attachment-card__icon--doc   { color: var(--rl-color-file-doc); }
.rl-attachment-card__icon--sheet { color: var(--rl-color-file-sheet); }
.rl-attachment-card__icon--image { color: var(--rl-color-file-image); }
.rl-attachment-card__icon--text,
.rl-attachment-card__icon--archive,
.rl-attachment-card__icon--other { color: var(--rl-color-file-other); }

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
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.rl-attachment-card__checksum {
  font-family: var(--rl-font-family-mono);
}
</style>
