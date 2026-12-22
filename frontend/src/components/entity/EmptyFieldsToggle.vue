<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import RlButton from 'rela-components/components/common/RlButton.vue'

/**
 * The control under a properties section with `hide_empty_fields`: shows the
 * empty fields it hides, or hides them again. `count` is the number of
 * fields the toggle shows and hides; with none it renders nothing. Without
 * `offered` there is no button, only the note that every field is empty: a
 * reader with an edit form finds the empty fields there.
 */
const props = defineProps<{
  count: number
  showing: boolean
  allEmpty: boolean
  offered: boolean
}>()

const emit = defineEmits<{ toggle: [show: boolean] }>()

const { t } = useI18n()
</script>

<template>
  <div v-if="props.count > 0 && (props.offered || props.allEmpty)" class="empty-fields-toggle">
    <p v-if="props.allEmpty && !(props.offered && props.showing)" class="empty-fields-none">
      {{ t('entity.emptyFields.none') }}
    </p>
    <RlButton
      v-if="props.offered"
      type="button"
      variant="subtle"
      size="sm"
      data-testid="empty-fields-toggle"
      @click="emit('toggle', !props.showing)"
    >
      {{
        props.showing
          ? t('entity.emptyFields.hide')
          : t('entity.emptyFields.show', { n: props.count }, props.count)
      }}
    </RlButton>
  </div>
</template>

<style scoped>
.empty-fields-toggle {
  margin-top: var(--space-sm);
}

.empty-fields-none {
  margin: 0 0 var(--space-xs);
  color: var(--rl-color-text-muted);
  font-size: var(--font-size-sm);
}
</style>
