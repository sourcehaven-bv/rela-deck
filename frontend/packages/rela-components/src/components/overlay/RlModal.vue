<script setup lang="ts">
/**
 * Modal dialog: a scrim, a focus trap and a labelled panel.
 *
 * This is the base every blocking overlay in the library sits on, so the
 * scroll lock, the Escape handling and the focus restore are written once.
 * Registering with the shared overlay stack is what stops two open dialogs
 * both reacting to one Escape press.
 */
import { nextTick, ref, watch } from 'vue'
import {
  FOCUSABLE_SELECTOR,
  trapTab,
  useFocusRestore,
  useOverlayStack,
} from '../../composables/useOverlayStack'
import RlHeading from '../common/RlHeading.vue'
import RlIconButton from '../common/RlIconButton.vue'
import { useMessages } from '../../composables/useMessages'

const messages = useMessages()

/*
 * The root is a Teleport, so Vue has no single element to fall attributes
 * through to and drops them with a warning. Taking them by hand puts them on
 * the panel, which is the element a caller means when it passes a class or an
 * id. Listeners come along too, so a caller's @keydown sees any key
 * pressed inside the dialog.
 */
defineOptions({ inheritAttrs: false })

const {
  size = 'md',
  role = 'dialog',
  titleHidden = false,
  persistent = false,
  showClose = true,
  align = 'center',
  open,
} = defineProps<{
  open: boolean
  title: string
  description?: string
  size?: 'sm' | 'md' | 'lg'
  /**
   * `alertdialog` interrupts to report something or ask for a decision that
   * cannot be deferred; `dialog` is everything else.
   */
  role?: 'dialog' | 'alertdialog'
  /** Hides the title visually; it still names the dialog. */
  titleHidden?: boolean
  /**
   * Blocks the ways out that do not require a decision. For a dialog that
   * is mid-submit, where closing would leave the work half done.
   */
  persistent?: boolean
  showClose?: boolean
  /**
   * Where the panel sits on the vertical axis. A dialog that answers the
   * page belongs in the middle; one the user types into, such as a command
   * palette or a picker, belongs on the reading line near the top.
   */
  align?: 'center' | 'top'
  /**
   * Overrides the z-index of the whole overlay, for the two cases the
   * modal tier cannot express: sitting under a confirm dialog this modal
   * itself raises, and sitting over a third-party editor that picks its
   * own z-index.
   */
  layer?: number | string
  /** Goes on the panel, for a width or a scoped override one caller needs. */
  panelClass?: string
}>()

const emit = defineEmits<{ close: [] }>()

const panel = ref<HTMLElement | null>(null)
const { push, pop, isTop } = useOverlayStack()
const focus = useFocusRestore()

function close() {
  if (persistent) return
  emit('close')
}

function onKeydown(event: KeyboardEvent) {
  // Only the topmost overlay acts, so Escape closes one dialog at a time.
  if (!isTop()) return
  if (event.key === 'Escape') {
    event.stopPropagation()
    close()
  } else if (event.key === 'Tab') {
    trapTab(panel.value, event)
  }
}

watch(
  () => open,
  async (isOpen) => {
    if (typeof document === 'undefined') return

    if (isOpen) {
      focus.capture()
      push()
      document.addEventListener('keydown', onKeydown, true)
      await nextTick()
      /*
       * Focus the first control rather than the panel itself, so the user is
       * already on something actionable. A control marked
       * `data-rl-autofocus` goes before it. The panel is the fallback for a
       * dialog that is purely informational.
       */
      const first =
        panel.value?.querySelector<HTMLElement>('[data-rl-autofocus]') ??
        panel.value?.querySelector<HTMLElement>(FOCUSABLE_SELECTOR)
      ;(first ?? panel.value)?.focus()
    } else {
      document.removeEventListener('keydown', onKeydown, true)
      pop()
      focus.restore()
    }
  },
  { immediate: true },
)
</script>

<template>
  <Teleport to="body">
    <div
      v-if="open"
      class="rl-modal__scrim"
      :class="`rl-modal__scrim--${align}`"
      :style="layer === undefined ? undefined : { zIndex: layer }"
      @click.self="close"
    >
      <div
        ref="panel"
        class="rl-modal"
        :class="[`rl-modal--${size}`, panelClass]"
        v-bind="$attrs"
        :role="role"
        aria-modal="true"
        :aria-label="title"
        tabindex="-1"
      >
        <header v-if="!titleHidden || showClose" class="rl-modal__header">
          <RlHeading v-if="!titleHidden" :level="2" size="lg">{{ title }}</RlHeading>
          <RlIconButton
            v-if="showClose && !persistent"
            icon="x"
            :label="messages.chromeText({ key: 'closeDialog' })"
            class="rl-modal__close"
            @click="close"
          />
        </header>

        <div class="rl-modal__body"><slot /></div>

        <footer v-if="$slots.actions" class="rl-modal__footer">
          <slot name="actions" />
        </footer>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.rl-modal__scrim {
  position: fixed;
  inset: 0;
  z-index: var(--rl-z-modal);
  display: flex;
  justify-content: center;
  /*
   * The scrim itself covers the safe area, so the tint reaches the screen
   * edge, but its padding keeps the dialog out of it.
   */
  padding: calc(var(--rl-space-4) + var(--rl-safe-inset-top))
           calc(var(--rl-space-4) + var(--rl-safe-inset-right))
           calc(var(--rl-space-4) + var(--rl-safe-inset-bottom))
           calc(var(--rl-space-4) + var(--rl-safe-inset-left));
  background: var(--rl-color-scrim);
}

.rl-modal__scrim--center { align-items: center; }

/*
 * Not flex-start: a panel pinned to the very top reads as part of the
 * chrome. This keeps it on roughly the same line as the page's own heading.
 */
.rl-modal__scrim--top {
  align-items: flex-start;
  padding-top: calc(12vh + var(--rl-safe-inset-top));
}

/* The panel starts lower, so it has that much less room to grow into. */
.rl-modal__scrim--top .rl-modal { max-height: calc(88vh - var(--rl-space-8)); }

.rl-modal {
  /*
   * The side padding the header, the body and the footer share. Content that
   * draws a bar of its own in the body pulls out by the same amount.
   */
  --rl-modal-inset: var(--rl-space-8);
  --rl-modal-inset-left: var(--rl-modal-inset);
  --rl-modal-inset-right: var(--rl-modal-inset);
  --rl-modal-header-bg: color-mix(in srgb, var(--rl-color-bg-hover) 50%, var(--rl-color-bg-raised));
  --rl-modal-footer-bg: var(--rl-color-bg-hover);
  /* In a dialog the field labels step back behind the values. */
  --rl-field-label-color: var(--rl-color-text-muted);
  --rl-field-label-size: var(--rl-font-size-sm);
  display: flex;
  flex-direction: column;
  width: 100%;
  /* Never taller than the viewport, so the actions stay reachable. */
  max-height: calc(100vh - var(--rl-space-8));
  /* Keeps the bars inside the rounded corners. */
  overflow: hidden;
  /*
   * Transparent in the light theme, where the scrim and the shadow already
   * separate the dialog from the page. The dark theme colours it, because a
   * black shadow over a black page cannot.
   */
  border: 1px solid var(--rl-color-border-scrimmed);
  border-radius: var(--rl-radius-lg);
  background: var(--rl-color-bg-raised);
  box-shadow: var(--rl-shadow-lg);
}

.rl-modal--sm { max-width: 400px; }
.rl-modal--md { max-width: 560px; }
.rl-modal--lg { max-width: 800px; }

.rl-modal__header {
  display: flex;
  flex: none;
  align-items: center;
  justify-content: space-between;
  gap: var(--rl-space-4);
  padding: var(--rl-space-4) var(--rl-modal-inset-right) var(--rl-space-4) var(--rl-modal-inset-left);
  border-bottom: 1px solid var(--rl-color-border);
  background: var(--rl-modal-header-bg);
}

.rl-modal__close { flex: none; margin: -4px -4px -4px auto; }

/*
 * Only the body scrolls, so the title and the actions stay put. Its padding
 * also leaves room for the focus ring of a full-width control.
 */
.rl-modal__body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: var(--rl-space-6) var(--rl-modal-inset-right) var(--rl-space-6) var(--rl-modal-inset-left);
}

/* The actions sit on the left, the confirming one first. */
.rl-modal__footer {
  display: flex;
  flex: none;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-start;
  gap: var(--rl-space-2);
  padding: var(--rl-space-4) var(--rl-modal-inset-right) var(--rl-space-4) var(--rl-modal-inset-left);
  border-top: 1px solid var(--rl-color-border);
  background: var(--rl-modal-footer-bg);
}

@media (max-width: 767px) {
  /* A sheet from the bottom, whichever alignment the caller asked for. */
  .rl-modal__scrim { padding: 0; }
  .rl-modal__scrim--center,
  .rl-modal__scrim--top { align-items: flex-end; padding-top: 0; }
  .rl-modal,
  .rl-modal__scrim--top .rl-modal {
    max-width: none;
    max-height: 90vh;
    /* Sheet from the bottom: the top corners round, the bottom ones do not. */
    border-radius: var(--rl-radius-lg) var(--rl-radius-lg) 0 0;
    --rl-modal-inset: var(--rl-space-4);
    --rl-modal-inset-left: calc(var(--rl-modal-inset) + var(--rl-safe-inset-left));
    --rl-modal-inset-right: calc(var(--rl-modal-inset) + var(--rl-safe-inset-right));
  }
  /*
   * The sheet reaches the bottom edge, so its last part carries the home
   * indicator in its own padding rather than a gap under it: a gap would show
   * the page through the sheet's background.
   */
  .rl-modal__footer { padding-bottom: calc(var(--rl-space-4) + var(--rl-safe-inset-bottom)); }
  .rl-modal__body:last-child { padding-bottom: calc(var(--rl-space-6) + var(--rl-safe-inset-bottom)); }
}
</style>
