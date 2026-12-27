<script setup lang="ts">
/**
 * Quick entry (TKT-24L1H36, TKT-912LF9): the palette in create mode, on a page
 * of its own. Shift+Enter, or a create the server refuses, shows the full form
 * here. `?new=<prefix or form>` starts with the form.
 *
 * In the desktop popup (`?popup=1`) a save closes the window. There is no
 * sidebar in it, so this view reads what the person may create itself.
 */
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { onBeforeRouteLeave, useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import DynamicForm from '@/components/forms/DynamicForm.vue'
import CommandPalettePanel from '@/components/ui/CommandPalettePanel.vue'
import { useConfirm } from '@/composables/useConfirm'
import { useCreatedToast } from '@/composables/useCreatedToast'
import { useOffered } from '@/composables/useOffered'
import {
  useQuickCapture,
  type CaptureFormRequest,
  type CaptureTarget,
} from '@/composables/useQuickCapture'
import { useNavigationStore } from '@/stores/navigation'
import { useSchemaStore } from '@/stores/schema'
import type { Entity } from '@/types'
import {
  autofocusQuickEntry,
  closeQuickEntryPopup,
  fitQuickEntryPopup,
  leaveQuickEntry,
} from '@/utils/quickEntry'
import { settlesWithin } from '@/utils/settlesWithin'

/** How long leaving waits for a running save before it asks. */
const SAVE_WAIT_MS = 5000

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const schemaStore = useSchemaStore()
const navigation = useNavigationStore()
const announce = useCreatedToast()
const { confirm } = useConfirm()
const offered = useOffered()

const popup = computed(() => route.query.popup === '1')
const root = ref<HTMLElement | null>(null)
const panel = ref<InstanceType<typeof CommandPalettePanel> | null>(null)
const form = shallowRef<CaptureFormRequest>()
const formRef = ref<InstanceType<typeof DynamicForm> | null>(null)
/** Whether Escape or Cancel is being handled, and whether the person agreed to go. */
let leaving = false
let leaveAgreed = false

const capture = useQuickCapture({
  onCreated,
  onForm: (request) => (form.value = request),
})

/** The popup stays open when a warning about the item is on screen. */
function onCreated(entity: Entity, notified: boolean) {
  if (!notified && closeQuickEntryPopup(route)) return
  announce(entity)
  form.value = undefined
  panel.value?.clear()
}

function create(target: CaptureTarget, text: string) {
  void capture.create(target, text)
}

function openForm(target: CaptureTarget, text: string) {
  void capture.openForm(target, text)
}

const saving = () => capture.saving.value || !!formRef.value?.isSaving()

const saveEnds = () => settlesWithin(() => !saving(), SAVE_WAIT_MS)

/**
 * Whether the text here is saved or given up. `shown` is the form from before
 * the wait: another one now means that a save was refused, and it has the text.
 * `settled` is false when a save still runs, so a silent server becomes a
 * question instead of holding the person here.
 */
async function mayDiscard(shown: CaptureFormRequest | undefined, settled: boolean) {
  const refused = () => !!form.value && form.value !== shown
  if (refused()) return false
  if (settled && !formRef.value?.isDirty()) return true
  const agreed = await confirm({
    title: t('form.leave.title'),
    message: settled ? t('form.leave.message') : t('quickEntry.stillSaving'),
    confirmLabel: settled ? t('form.leave.leave') : t('form.leave.anyway'),
    danger: true,
  })
  return agreed && !refused()
}

onBeforeRouteLeave(async () => {
  const shown = form.value
  return leaveAgreed || mayDiscard(shown, await saveEnds())
})

watch(
  () => route.fullPath,
  () => (leaveAgreed = false)
)

/** Escape or Cancel. A save that ends in time decides itself what shows next. */
async function leave() {
  if (leaving) return
  leaving = true
  try {
    capture.cancelOpening()
    const shown = form.value
    const wasSaving = saving()
    const settled = await saveEnds()
    if (wasSaving && settled) return
    if (!(await mayDiscard(shown, settled))) return
    leaveAgreed = true
    await unmountForm()
    leaveQuickEntry(router, route)
  } finally {
    leaving = false
  }
}

/** A mounted form with changes would make the browser ask once more. */
async function unmountForm() {
  form.value = undefined
  await nextTick()
}

let stopFit = () => {}
let stopFocus = () => {}

function focusFirstField() {
  stopFocus()
  if (root.value) stopFocus = autofocusQuickEntry(root.value)
}

onMounted(() => {
  if (!popup.value || !root.value) return
  void offered.load()
  stopFit = fitQuickEntryPopup(root.value)
  focusFirstField()
})
onBeforeUnmount(() => {
  stopFit()
  stopFocus()
})
watch(form, () => void nextTick(focusFirstField))

const stopRequested = watch(
  () => navigation.loaded && capture.targets.value,
  (targets) => {
    const key = route.query.new
    if (!targets || typeof key !== 'string') return
    const target = targets.find((x) => x.key === key)
    if (!target) return
    void nextTick(() => stopRequested())
    void capture.openForm(target)
  },
  { immediate: true }
)
</script>

<template>
  <div ref="root" class="quick-entry" :class="{ 'quick-entry--popup': popup }">
    <h1 class="quick-entry-title">{{ t('quickEntry.title') }}</h1>
    <p v-if="!schemaStore.quickEntry">{{ t('quickEntry.notConfigured') }}</p>
    <DynamicForm
      v-else-if="form"
      ref="formRef"
      :form-id="form.target.form"
      embedded
      :embedded-world="form.world"
      :embedded-prefill="form.prefill"
      @inline-created="onCreated($event, !!$event.warnings?.length)"
      @inline-cancelled="leave"
    />
    <div v-else-if="navigation.loaded || navigation.failed" class="quick-entry-panel">
      <CommandPalettePanel
        ref="panel"
        mode="create"
        inline
        :targets="capture.targets.value"
        :busy="capture.busy.value"
        @close="leave"
        @create="create"
        @form="openForm"
      />
    </div>
  </div>
</template>

<style scoped>
.quick-entry {
  max-width: 760px;
  margin: 0 auto;
  padding: var(--space-md);
}
.quick-entry-title {
  font-size: var(--font-size-xl);
  margin: 0 0 var(--space-md);
}
/* Popup: a native-style dialog. The top padding keeps the title clear of the
   macOS traffic lights, which sit over a transparent title bar. */
.quick-entry--popup {
  max-width: none;
  margin: 0;
  padding: calc(28px + var(--space-sm)) var(--space-md) 0;
}
.quick-entry-panel {
  overflow: hidden;
  border: 1px solid var(--rl-color-border);
  border-radius: var(--rl-radius-md);
  background: var(--rl-color-bg-raised);
}
.quick-entry--popup .quick-entry-panel {
  margin-bottom: var(--space-md);
}
.quick-entry--popup .quick-entry-title {
  font-size: var(--font-size-lg);
  --wails-draggable: drag;
}
.quick-entry--popup :deep(.form-actions) {
  /* Stays in view when a tall form scrolls inside the capped window. */
  position: sticky;
  bottom: 0;
  z-index: 1;
  margin: 0 calc(0px - var(--space-md));
  padding: var(--space-md);
  background: var(--rl-color-bg);
  border-top: none;
  box-shadow: none;
  justify-content: flex-end;
}
.quick-entry--popup :deep(.form-actions .rl-button) {
  flex: 0 0 auto;
}
</style>
