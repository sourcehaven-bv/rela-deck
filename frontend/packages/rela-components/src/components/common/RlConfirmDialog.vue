<script setup lang="ts">
/**
 * Modal confirmation for an action that cannot be undone.
 *
 * A destructive control should not act on a single click, so this pairs with
 * the `danger` tone on RlButton: the button opens the dialog and the dialog
 * carries the actual Delete.
 *
 * Built on RlModal, so the scrim, focus trap, scroll lock and overlay stack
 * are the shared ones rather than a second copy.
 */
import { computed } from 'vue'
import RlModal from '../overlay/RlModal.vue'
import RlButton from './RlButton.vue'
import RlButtonGroup from './RlButtonGroup.vue'
import RlText from './RlText.vue'
import { useMessages } from '../../composables/useMessages'

const messages = useMessages()

const {
  open,
  title,
  description,
  confirmLabel,
  cancelLabel,
  tone = 'danger',
  confirming = false,
} = defineProps<{
  open: boolean
  title: string
  description?: string
  confirmLabel?: string
  cancelLabel?: string
  /** `danger` for deletions; `default` for a neutral confirmation. */
  tone?: 'default' | 'danger'
  /** Shows the pending state on the confirm button. */
  confirming?: boolean
}>()

const emit = defineEmits<{ confirm: []; cancel: [] }>()

const confirmText = computed(() => confirmLabel ?? messages.chromeText({ key: 'delete' }))
const cancelText = computed(() => cancelLabel ?? messages.chromeText({ key: 'cancel' }))

function cancel() {
  if (confirming) return
  emit('cancel')
}
</script>

<template>
  <RlModal
    :open="open"
    :title="title"
    size="sm"
    role="alertdialog"
    :show-close="false"
    :persistent="confirming"
    @close="cancel"
  >
    <RlText v-if="description" as="p" size="md" tone="muted" class="rl-confirm-dialog__description">
      {{ description }}
    </RlText>

    <template #actions>
      <RlButtonGroup class="rl-confirm-dialog__actions" :stacked="false">
        <RlButton
          variant="primary"
          :tone="tone"
          :loading="confirming"
          :loading-label="messages.inProgress({ label: confirmText })"
          @click="emit('confirm')"
        >
          {{ confirmText }}
        </RlButton>
        <!-- Focus starts on Cancel, so a stray Enter or Space confirms nothing. -->
        <RlButton variant="secondary" data-rl-autofocus @click="cancel">
          {{ cancelText }}
        </RlButton>
      </RlButtonGroup>
    </template>
  </RlModal>
</template>

<style scoped>
.rl-confirm-dialog__description {
  margin: 0;
  line-height: var(--rl-line-height-normal);
}

@media (max-width: 767px) {
  /* Side by side would crowd the two labels on a narrow screen. */
  .rl-confirm-dialog__actions {
    flex-direction: column;
    align-items: stretch;
    width: 100%;
  }
  .rl-confirm-dialog__actions :deep(.rl-button) { width: 100%; }
}
</style>
