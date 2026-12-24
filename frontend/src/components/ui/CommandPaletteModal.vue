<script setup lang="ts">
/**
 * Quick-jump command palette.
 *
 * Cmd/Ctrl+K opens this from anywhere in the SPA to find an item, open a list
 * or page, run an action or create an item (TKT-912LF9); `q` opens it to
 * create one. ArrowUp/ArrowDown highlight, Enter chooses. Esc or backdrop click
 * closes. Mirrors ConfirmModal's focus-restore lifecycle and registers with
 * the shared modal stack so list-shortcut handlers stand down while it's open.
 *
 * This component stays mounted while the palette is closed. It owns the
 * running create, action and create form, so closing the palette loses none.
 */
import { computed, defineAsyncComponent, ref, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useQueryCache } from '@pinia/colada'
import CommandPalettePanel from './CommandPalettePanel.vue'
import { useActionRunner } from '@/composables/useActionRunner'
import { useCreatedToast } from '@/composables/useCreatedToast'
import { useModalStack } from '@/composables/modalStack'
import {
  useQuickCapture,
  type CaptureFormRequest,
  type CaptureTarget,
} from '@/composables/useQuickCapture'
import { entityKeys } from '@/queries/entities'
import type { Entity } from '@/types'

const InlineCreateFormModal = defineAsyncComponent(
  () => import('@/components/forms/InlineCreateFormModal.vue')
)

const props = withDefaults(defineProps<{ open: boolean; mode?: 'normal' | 'create' }>(), {
  mode: 'normal',
})

const emit = defineEmits<{
  close: []
}>()

const { t } = useI18n()
const queryCache = useQueryCache()
const announce = useCreatedToast()
const previouslyFocused = ref<HTMLElement | null>(null)
/** Counts openings: a late create closes only the palette it came from. */
const session = ref(0)
let captureSession = 0

const form = shallowRef<CaptureFormRequest>()
const capture = useQuickCapture({
  onCreated(entity) {
    announce(entity)
    closeCaptureSession()
  },
  onForm(request) {
    closeCaptureSession()
    form.value = request
  },
})
/* One create form at a time: it has no targets to offer while one is open. */
const targets = computed(() => (form.value ? [] : capture.targets.value))

const runner = useActionRunner(() => {
  void queryCache.invalidateQueries({ key: entityKeys.root })
})

useModalStack(computed(() => props.open))

function closeCaptureSession(): void {
  if (props.open && session.value === captureSession) emit('close')
}

function onCreate(target: CaptureTarget, text: string): void {
  captureSession = session.value
  void capture.create(target, text)
}

function onForm(target: CaptureTarget, text: string): void {
  captureSession = session.value
  void capture.openForm(target, text)
}

function close(): void {
  capture.cancelOpening()
  emit('close')
}

function onFormCreated(entity: Entity): void {
  form.value = undefined
  announce(entity)
}

watch(
  () => props.open,
  (isOpen, wasOpen) => {
    if (isOpen && !wasOpen) {
      session.value++
      previouslyFocused.value = (document.activeElement as HTMLElement) ?? null
    } else if (!isOpen && wasOpen) {
      const prev = previouslyFocused.value
      previouslyFocused.value = null
      if (prev?.isConnected) prev.focus()
    }
  },
  // flush: 'sync' so a rapid open: true → false → true sequence sees both
  // transitions instead of the post-flush watcher coalescing to the latest.
  { immediate: true, flush: 'sync' }
)
</script>

<template>
  <Teleport to="body">
    <div
      v-if="open"
      class="cmdk-overlay"
      role="dialog"
      aria-modal="true"
      :aria-label="t('palette.label')"
      @click.self="close"
    >
      <div class="cmdk-modal">
        <CommandPalettePanel
          :key="session"
          :mode="mode"
          :targets="targets"
          :busy="capture.busy.value"
          @close="close"
          @create="onCreate"
          @form="onForm"
          @action="runner.run"
        />
      </div>
    </div>
  </Teleport>
  <InlineCreateFormModal
    v-if="form"
    show
    :form-id="form.target.form"
    :entity-type="form.target.entityType"
    :world="form.world"
    :prefill="form.prefill"
    @close="form = undefined"
    @created="onFormCreated"
  />
</template>

<style scoped>
.cmdk-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: flex-start;
  justify-content: center;
  padding-top: 12vh;
  z-index: 1000;
}

.cmdk-modal {
  background: var(--rl-color-bg-raised);
  border-radius: 12px;
  box-shadow: 0 20px 60px rgba(0, 0, 0, 0.25);
  width: 90%;
  max-width: 640px;
  max-height: 70vh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
</style>
