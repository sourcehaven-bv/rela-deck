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
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { getSidebar } from '@/api'
import DynamicForm from '@/components/forms/DynamicForm.vue'
import CommandPalettePanel from '@/components/ui/CommandPalettePanel.vue'
import { useCreatedToast } from '@/composables/useCreatedToast'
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

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const schemaStore = useSchemaStore()
const navigation = useNavigationStore()
const announce = useCreatedToast()

const popup = computed(() => route.query.popup === '1')
const root = ref<HTMLElement | null>(null)
const panel = ref<InstanceType<typeof CommandPalettePanel> | null>(null)
const form = shallowRef<CaptureFormRequest>()

const capture = useQuickCapture({
  onCreated,
  onForm: (request) => (form.value = request),
})

function onCreated(entity: Entity) {
  if (closeQuickEntryPopup(route)) return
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

/** Stays while a save runs: closing the window would drop a refused text. */
function leave() {
  if (capture.saving.value) return
  capture.cancelOpening()
  leaveQuickEntry(router, route)
}

async function loadOffered() {
  try {
    const data = await getSidebar()
    schemaStore.setInlineCreate(data.inline_create ?? {})
    navigation.set(data.navigation)
  } catch {
    navigation.fail()
  }
}

let stopFit = () => {}
let stopFocus = () => {}

function focusFirstField() {
  stopFocus()
  if (root.value) stopFocus = autofocusQuickEntry(root.value)
}

onMounted(() => {
  if (!popup.value || !root.value) return
  void loadOffered()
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
      :form-id="form.target.form"
      embedded
      :embedded-world="form.world"
      :embedded-prefill="form.prefill"
      @inline-created="onCreated"
      @inline-cancelled="leave"
    />
    <div v-else-if="navigation.loaded" class="quick-entry-panel">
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
