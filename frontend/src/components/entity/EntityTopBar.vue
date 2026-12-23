<script setup lang="ts">
/**
 * The bar of an entity page whose type sets `ui.deck.entity_pages.<type>.icon_bar`:
 * grey icons at the right, a line below. It stands in for the navigation bar
 * and the header buttons, so every action without an icon is in the "⋯" menu.
 */
import { useI18n } from 'vue-i18n'
import { RouterLink, useRouter, type RouteLocationRaw } from 'vue-router'
import RlButton from 'rela-components/components/common/RlButton.vue'
import RlIcon from 'rela-components/components/common/RlIcon.vue'
import EntityActionsMenu from './EntityActionsMenu.vue'
import type { EntityAction } from './entityActions'
import { useCollapseTarget } from '@/composables/useCollapseTarget'
import { useUIStore } from '@/stores/ui'

const { entityType, entityId, link, standalone } = defineProps<{
  entityType: string
  entityId: string
  /** The address "copy link" copies. */
  link?: RouteLocationRaw
  /** Whether to offer the attachments icon. */
  attachments?: boolean
  editTarget?: RouteLocationRaw | null
  /** The "⋯" menu. */
  actions: EntityAction[]
  /** Set on the entity's own page: the bar spans the pane and offers collapse. */
  standalone?: boolean
}>()

defineEmits<{ attachments: [] }>()

const { t } = useI18n()
const router = useRouter()
const uiStore = useUIStore()
const collapseTarget = useCollapseTarget(
  () => entityType,
  () => entityId
)

async function copyLink() {
  if (!link) return
  try {
    const url = new URL(router.resolve(link).href, window.location.origin)
    await navigator.clipboard.writeText(url.href)
    uiStore.success(t('entity.bar.linkCopied'))
  } catch {
    uiStore.error(t('entity.bar.linkCopyFailed'))
  }
}
</script>

<template>
  <div
    class="entity-top-bar"
    :class="{ 'entity-top-bar--pane mobile-topbar mobile-topbar--with-menu': standalone }"
    data-testid="entity-top-bar"
  >
    <RlButton
      v-if="link"
      class="entity-top-bar__button"
      :aria-label="t('entity.bar.copyLink')"
      :title="t('entity.bar.copyLink')"
      data-testid="bar-copy-link"
      @click="copyLink"
    >
      <RlIcon name="link" :size="18" />
    </RlButton>
    <RlButton
      v-if="attachments"
      class="entity-top-bar__button"
      :aria-label="t('entity.bar.attachments')"
      :title="t('entity.bar.attachments')"
      data-testid="bar-attachments"
      @click="$emit('attachments')"
    >
      <RlIcon name="paperclip" :size="18" />
    </RlButton>
    <RlButton
      v-if="editTarget"
      :as="RouterLink"
      :to="editTarget"
      class="entity-top-bar__button"
      :aria-label="t('common.edit')"
      :title="t('common.edit')"
      aria-keyshortcuts="e"
      data-testid="edit-icon"
    >
      <RlIcon name="edit" :size="18" />
    </RlButton>
    <EntityActionsMenu :actions="actions" hide-shortcuts />
    <RlButton
      v-if="standalone && collapseTarget"
      :as="RouterLink"
      :to="collapseTarget"
      class="entity-top-bar__button"
      :aria-label="t('entity.bar.collapse')"
      :title="t('entity.bar.collapse')"
      data-testid="bar-collapse"
    >
      <RlIcon name="collapse" :size="18" />
    </RlButton>
  </div>
</template>

<style scoped>
.entity-top-bar {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: var(--rl-space-1);
  margin-bottom: 24px;
  padding-bottom: 6px;
  border-bottom: 1px solid var(--rl-color-border);
}

.entity-top-bar__button.entity-top-bar__button,
.entity-top-bar :deep([data-testid='entity-actions-menu']) {
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  min-height: 0;
  padding: 0;
  color: var(--rl-color-text-muted);
}

/* Out to the edges of the pane, as the sticky bar of a phone is. */
@media (min-width: 769px) {
  .entity-top-bar--pane {
    margin: calc(0px - var(--pane-padding-top, 0px)) calc(0px - var(--rl-page-gutter-right, 16px))
      24px calc(0px - var(--page-padding-x, 16px));
    padding: 6px var(--rl-page-gutter-right, 16px) 6px var(--page-padding-x, 16px);
  }
}

/* 44px is the touch-target floor. */
@media (max-width: 768px) {
  .entity-top-bar {
    gap: 0;
  }

  .entity-top-bar--pane {
    padding-top: calc(5px + env(safe-area-inset-top, 0px));
    padding-bottom: 5px;
  }

  .entity-top-bar__button.entity-top-bar__button,
  .entity-top-bar :deep([data-testid='entity-actions-menu']) {
    width: 44px;
    height: 44px;
  }
}
</style>

<style>
/* The bar spans the pane; the page below it keeps its reading width. */
.entity-detail:has(> .entity-top-bar--pane) {
  max-width: none;
}

.entity-detail:has(> .entity-top-bar--pane) > :not(.entity-top-bar) {
  max-width: 1200px;
}

/* A card or banner above the page takes the pane's top padding, so the bar
   starts below it rather than over it. */
@media (min-width: 769px) {
  .rl-app-shell__main:has(> .na, > .as-of-banner) .entity-top-bar--pane {
    margin-top: 0;
  }
}
</style>
