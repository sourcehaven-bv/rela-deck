<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import RlMenu from 'rela-components/components/overlay/RlMenu.vue'
import RlMenuItem from 'rela-components/components/overlay/RlMenuItem.vue'
import RlMenuSeparator from 'rela-components/components/overlay/RlMenuSeparator.vue'
import RlButton from 'rela-components/components/common/RlButton.vue'
import RlIcon from 'rela-components/components/common/RlIcon.vue'
import InlineCreateFormModal from '@/components/forms/InlineCreateFormModal.vue'
import { workspaceReadOnly } from '@/api/workspaceReadOnly'
import { anchorParent, usePageCreateLink, type AnchorLink } from '@/composables/usePageTabScope'
import { useAfterSpaceCreate } from '@/composables/useAfterSpaceCreate'
import { leadWith, useViewEntityTypes } from '@/composables/useViewEntityTypes'
import { usePageStore } from '@/stores/pages'
import { useSpaceStore } from '@/stores/space'
import type { AfterCreate, Entity, SidebarCreate } from '@/types'

/**
 * The current space's Create menu (TKT-GNKR5H).
 *
 * The rows are the space's `create:` types that the principal may create and
 * that have a create form; the server filters them, so presence is the offer.
 * A row opens the create dialog in place. After a save the new entity opens
 * on its own page, in the current space; a space with `after_create: stay`
 * keeps the current page instead (useAfterSpaceCreate).
 *
 * On an entity page the new entity is first linked to the page's entity, as
 * New in a tab links it, so it belongs to the page it was created from. The
 * link is awaited before the entity opens, so its page shows the relation.
 * There the menu offers only the types it can link; when it can link none,
 * the button is hidden, as it is for a space without `create:`. While the
 * page's entity loads, the links are not known yet: the button stays in
 * place but is busy and inert, so the header does not shift and keyboard
 * focus is not lost.
 *
 * On a list, board, calendar or gantt, on its own route or in a page tab,
 * the types the view shows come first, so the likely choice is the top row.
 * The other types follow in config order, after a separator.
 */
const { t } = useI18n()
const space = useSpaceStore()
const pages = usePageStore()
const pageLink = usePageCreateLink()
const afterCreate = useAfterSpaceCreate()

const viewTypes = useViewEntityTypes()

const rows = computed(() => leadWith(pageLink.offered(space.create), viewTypes.value))
const hasRows = computed(() => rows.value.lead.length > 0 || rows.value.rest.length > 0)

const creating = ref<SidebarCreate | null>(null)
/* Fixed when the dialog opens: the dialog outlives a navigation to another page. */
const linkTo = ref<AnchorLink>()
const after = ref<AfterCreate>('open')

/* While busy the trigger keeps its ARIA state but not the arrow keys that open the menu. */
function triggerAttrs<A extends { onKeydown: unknown }>(attrs: A) {
  if (!pages.opening) return attrs
  const { onKeydown: _, ...rest } = attrs
  return rest
}

function open(row: SidebarCreate) {
  linkTo.value = pageLink.target(row.type)
  after.value = afterCreate.choice()
  creating.value = row
}

async function onCreated(entity: Entity) {
  creating.value = null
  const href = `/entity/${entity.type}/${encodeURIComponent(entity.id)}`
  const failed = afterCreate.linkFailedAction(after.value, href)
  const linked = await pageLink.linkCreated(linkTo.value, entity, failed)
  afterCreate.done(after.value, entity, href, linked)
}

function onCreatedAnother(entity: Entity) {
  void pageLink.linkCreated(linkTo.value, entity)
}
</script>

<template>
  <!-- The dialog sits outside the menu's v-if: it stays open when a navigation empties the menu. -->
  <template v-if="space.create.length && !workspaceReadOnly">
    <RlMenu v-if="hasRows || pages.opening" align="end">
      <template #trigger="{ toggle, attrs }">
        <RlButton
          variant="primary"
          data-testid="space-create"
          v-bind="triggerAttrs(attrs)"
          :loading="pages.opening"
          :loading-label="t('shell.loadingLabel')"
          @click="toggle"
        >
          {{ t('common.create') }}
          <template #trailing><RlIcon name="chevron-down" :size="12" /></template>
        </RlButton>
      </template>
      <RlMenuItem v-for="row in rows.lead" :key="row.type" @click="open(row)">
        {{ row.label }}
      </RlMenuItem>
      <RlMenuSeparator v-if="rows.lead.length && rows.rest.length" />
      <RlMenuItem v-for="row in rows.rest" :key="row.type" @click="open(row)">
        {{ row.label }}
      </RlMenuItem>
    </RlMenu>

    <InlineCreateFormModal
      v-if="creating"
      :show="true"
      :form-id="creating.form"
      :entity-type="creating.type"
      :parent="anchorParent(linkTo)"
      add-another
      @close="creating = null"
      @created="onCreated"
      @created-another="onCreatedAnother"
    />
  </template>
</template>
