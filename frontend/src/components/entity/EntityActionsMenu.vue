<script setup lang="ts">
/**
 * An entity's actions behind a "⋯" button, in sections. See entityActions.ts
 * for where the list comes from.
 */
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import RlMenu from 'rela-components/components/overlay/RlMenu.vue'
import RlMenuItem from 'rela-components/components/overlay/RlMenuItem.vue'
import RlMenuSeparator from 'rela-components/components/overlay/RlMenuSeparator.vue'
import RlIconButton from 'rela-components/components/common/RlIconButton.vue'
import { groupEntityActions, type EntityAction } from './entityActions'

const {
  actions,
  label,
  align = 'end',
  hideShortcuts = false,
} = defineProps<{
  actions: EntityAction[]
  label?: string
  align?: 'start' | 'end'
  /** Names the shortcuts to assistive technology only. */
  hideShortcuts?: boolean
}>()

const sections = computed(() => groupEntityActions(actions))
const { t } = useI18n()

/** The shortcut in the notation of `aria-keyshortcuts`. */
function ariaShortcut(shortcut: string | undefined): string | undefined {
  return shortcut === 'Del' ? 'Delete' : shortcut?.toLowerCase()
}
</script>

<template>
  <RlMenu v-if="actions.length" :align="align">
    <template #trigger="{ toggle, attrs }">
      <RlIconButton
        icon="ellipsis"
        :label="label ?? t('common.moreActions')"
        data-testid="entity-actions-menu"
        v-bind="attrs"
        @click="toggle"
      />
    </template>
    <template v-for="(section, index) in sections" :key="section[0].group">
      <RlMenuSeparator v-if="index > 0" />
      <RlMenuItem
        v-for="action in section"
        :key="action.id"
        :data-action="action.id"
        :icon="action.icon"
        :tone="action.tone"
        :shortcut="hideShortcuts ? undefined : action.shortcut"
        :aria-keyshortcuts="hideShortcuts ? ariaShortcut(action.shortcut) : undefined"
        :disabled="action.disabled"
        :href="action.href"
        @click="action.run?.()"
      >
        {{ action.label }}
      </RlMenuItem>
    </template>
  </RlMenu>
</template>
