<script setup lang="ts">
/**
 * The palette's input and results, without a dialog around them. The command
 * palette shows it in a modal and `/quick` shows it on the page.
 *
 * `normal` mode searches items and offers the New, Lists, Pages and Actions
 * groups. `<prefix>: <text>` offers the create row of that target instead. In
 * `create` mode text without a prefix goes to the highlighted target.
 *
 * The panel never saves. It reports a choice, and its host owns the request.
 */
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useId, watch } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { searchEntities } from '@/api'
import { SEARCH_DEBOUNCE_MS } from '@/utils/searchTiming'
import { entityDisplayTitle } from '@/utils/entityDisplay'
import { useSchemaStore } from '@/stores'
import { useNavigationStore } from '@/stores/navigation'
import type { RowlessAction } from '@/composables/useActionRunner'
import type { CaptureTarget } from '@/composables/useQuickCapture'
import { newEntry, usePaletteEntries, type PaletteEntry } from '@/composables/usePaletteEntries'
import { isCancelledFetch } from '@/api/errors'
import { useOffered } from '@/composables/useOffered'
import { useWorld } from '@/composables/useWorld'
import { parseCapture } from '@/utils/capturePrefix'
import { ownedEntityHref } from '@/utils/entityRoute'
import { shouldDeferToBrowser } from '@/utils/openIntent'
import type { Entity } from '@/types'
import RlButton from 'rela-components/components/common/RlButton.vue'
import RlSpinner from 'rela-components/components/common/RlSpinner.vue'

// Minimum characters before we hit /_search. 1-letter queries return
// thousands of unrelated results in any non-trivial project.
const MIN_QUERY_LEN = 2
// Cap rendered options. Also sent as `limit`, so the server returns only
// these rows.
const MAX_RESULTS = 50

const props = defineProps<{
  mode: 'normal' | 'create'
  targets: readonly CaptureTarget[]
  /** A create or its form is being prepared: Enter does nothing. */
  busy?: boolean
  /** Part of a page rather than a dialog, so Tab may leave the input. */
  inline?: boolean
}>()

const emit = defineEmits<{
  close: []
  create: [target: CaptureTarget, text: string]
  form: [target: CaptureTarget, text: string]
  action: [action: RowlessAction]
}>()

interface PaletteRow {
  key: string
  id: string
  label: string
  entry?: PaletteEntry
  entity?: Entity
  /** The text a chosen create row saves. Undefined: the row opens something. */
  capture?: string
}

interface RowGroup {
  key: string
  label: string
  rows: PaletteRow[]
}

const { t } = useI18n()
const router = useRouter()
const schemaStore = useSchemaStore()
const navigation = useNavigationStore()
const offered = useOffered()
const { worldParam } = useWorld()

const query = ref('')
const results = ref<Entity[]>([])
const loading = ref(false)
const errorMsg = ref('')
/** The highlighted row. Null, or a row that is gone, means the first one. */
const highlighted = ref<string | null>(null)
const panelRef = ref<HTMLElement | null>(null)
const inputRef = ref<HTMLInputElement | null>(null)

const listboxId = `cmdk-listbox-${useId()}`

const prefixes = computed(() => props.targets.map((target) => target.prefix).filter(Boolean))
const prefixed = computed(() => parseCapture(query.value, prefixes.value))
const searchText = computed(() =>
  props.mode === 'normal' && !prefixed.value ? query.value.trim() : ''
)

/** The targets and text Enter creates from, or undefined for a search. */
const capture = computed(() => {
  const match = prefixed.value
  if (match) {
    return { targets: props.targets.filter((x) => x.prefix === match.prefix), text: match.text }
  }
  if (props.mode === 'create') return { targets: props.targets, text: query.value.trim() }
  return undefined
})

const commandGroups = usePaletteEntries({
  query: searchText,
  targets: () => props.targets,
  enabled: () => props.mode === 'normal',
  world: worldParam,
})

function commandRow(entry: PaletteEntry, text?: string): PaletteRow {
  return {
    key: entry.key,
    id: `${props.inline ? 'cmdk-inline' : 'cmdk'}-command-${entry.key}`,
    label: entry.label,
    entry: text ? { ...entry, href: undefined } : entry,
    capture: text,
  }
}

const groups = computed<RowGroup[]>(() => {
  if (capture.value) {
    const { targets, text } = capture.value
    if (targets.length === 0) return []
    const rows = targets.map((target) => commandRow(newEntry(target, worldParam.value, text), text))
    return [{ key: 'new', label: t('palette.group.new'), rows }]
  }
  const found: RowGroup[] = commandGroups.value.map(({ key, label, entries }) => ({
    key,
    label,
    rows: entries.map((entry) => commandRow(entry)),
  }))
  if (results.value.length > 0) {
    found.push({
      key: 'items',
      label: t('palette.group.items'),
      rows: results.value.map((entity) => ({
        key: `entity-${entity.id}`,
        id: `cmdk-option-${entity.id}`,
        label: entityDisplayTitle(entity),
        entity,
      })),
    })
  }
  return found
})

const rows = computed(() => groups.value.flatMap((group) => group.rows))
const current = computed<PaletteRow | undefined>(
  () => rows.value.find((row) => row.key === highlighted.value) ?? rows.value[0]
)

let abort: AbortController | null = null
let debounceTimer: ReturnType<typeof setTimeout> | null = null

function cancelInflight(): void {
  if (debounceTimer) {
    clearTimeout(debounceTimer)
    debounceTimer = null
  }
  abort?.abort()
  abort = null
}

// In create mode the chosen target holds while the text changes.
watch(query, () => {
  if (props.mode === 'normal') highlighted.value = null
})

watch(searchText, (q) => {
  cancelInflight()
  if (q.length < MIN_QUERY_LEN) {
    results.value = []
    loading.value = false
    errorMsg.value = ''
    return
  }
  debounceTimer = setTimeout(() => {
    void runSearch(q)
  }, SEARCH_DEBOUNCE_MS)
})

async function runSearch(q: string): Promise<void> {
  abort = new AbortController()
  loading.value = true
  try {
    const resp = await searchEntities(q, {
      signal: abort.signal,
      world: worldParam.value,
      limit: MAX_RESULTS,
    })
    // why: stale results stay until the new ones arrive, to avoid flicker.
    results.value = resp.data.slice(0, MAX_RESULTS)
    errorMsg.value = ''
    if (highlighted.value?.startsWith('entity-')) highlighted.value = null
  } catch (err: unknown) {
    if (isCancelledFetch(err)) return
    errorMsg.value = t('palette.failed')
  } finally {
    loading.value = false
  }
}

onMounted(() => void nextTick(() => inputRef.value?.focus()))
onBeforeUnmount(cancelInflight)

function entityTypeLabel(type: string): string {
  if (!type) return t('palette.unknownType')
  return schemaStore.entityTypes.get(type)?.label || type
}

/** An owned entity (TKT-QO14GB) opens on its owner's page, anchored at it. */
function rowHref(row: PaletteRow): string {
  if (row.entity) return ownedEntityHref(row.entity)
  return (props.inline ? undefined : row.entry?.href) ?? ''
}

/**
 * Acts on a row. A modified click on a link is the browser's: it opens a tab
 * from the anchor's own href, and the palette stays open so the person can
 * collect several.
 */
function selectRow(row: PaletteRow, event?: MouseEvent): void {
  const href = rowHref(row)
  if (event && href && shouldDeferToBrowser(event)) return
  event?.preventDefault()
  const { target, action } = row.entry ?? {}
  if (target) {
    chooseTarget(target, row.capture ?? '', !!event?.shiftKey)
    return
  }
  if (action) {
    emit('action', action)
    emit('close')
    return
  }
  if (!href) return
  void router.push(href)
  emit('close')
}

function chooseTarget(target: CaptureTarget, text: string, fullForm: boolean): void {
  if (props.busy) return
  if (text && target.textProperty && !fullForm) emit('create', target, text)
  else emit('form', target, text)
}

function handleEnter(e: KeyboardEvent): void {
  const row = current.value
  if (!row) return
  e.preventDefault()
  if (e.repeat) return
  if (e.shiftKey && row.entry?.target) chooseTarget(row.entry.target, row.capture ?? '', true)
  else selectRow(row)
}

function moveHighlight(delta: number): void {
  const len = rows.value.length
  if (len === 0 || !current.value) return
  const row = rows.value[(rows.value.indexOf(current.value) + delta + len) % len]
  highlighted.value = row.key
  void nextTick(() => document.getElementById(row.id)?.scrollIntoView({ block: 'nearest' }))
}

/** Moves between the input and Retry, the only two stops of the dialog. */
function moveFocus(): void {
  const retry = panelRef.value?.querySelector<HTMLElement>('.cmdk-error button')
  if (document.activeElement === inputRef.value) retry?.focus()
  else inputRef.value?.focus()
}

/** Enter that confirms an input-method composition is text, not a choice. */
function handleKeydown(e: KeyboardEvent): void {
  if (e.isComposing) return
  switch (e.key) {
    case 'Escape':
      // why: the global Escape shortcut would also leave the page underneath.
      e.stopPropagation()
      emit('close')
      return
    case 'Enter':
      handleEnter(e)
      return
    case 'ArrowDown':
      e.preventDefault()
      moveHighlight(1)
      return
    case 'ArrowUp':
      e.preventDefault()
      moveHighlight(-1)
      return
    case 'Tab':
      if (props.inline) return
      e.preventDefault()
      if (loadFailed.value) moveFocus()
      return
  }
}

const empty = computed(() => rows.value.length === 0 && !loading.value && !errorMsg.value)
/** Whether it is unknown what this person may create. */
const loadFailed = computed(
  () => !!capture.value && props.targets.length === 0 && navigation.failed
)
// Retry goes away once it worked, and the focus with it.
watch(loadFailed, (failed) => {
  if (!failed) void nextTick(() => inputRef.value?.focus())
})
const hint = computed(() => {
  if (loadFailed.value) return ''
  if (capture.value) return props.targets.length === 0 ? t('quickEntry.unavailable') : ''
  if (errorMsg.value) return ''
  if (searchText.value.length < MIN_QUERY_LEN)
    return rows.value.length === 0 ? t('palette.hint') : ''
  return empty.value ? t('palette.noMatches') : ''
})
const keysHint = computed(() =>
  capture.value?.text && current.value?.entry?.target?.textProperty ? t('palette.captureKeys') : ''
)

defineExpose({
  /** Empties the input for the next item. */
  clear() {
    query.value = ''
    inputRef.value?.focus()
  },
})
</script>

<template>
  <div ref="panelRef" class="cmdk-panel" @keydown="handleKeydown">
    <div class="cmdk-input-wrap">
      <input
        ref="inputRef"
        v-model="query"
        type="text"
        class="cmdk-input"
        :placeholder="mode === 'create' ? t('palette.createPlaceholder') : t('palette.placeholder')"
        :aria-label="mode === 'create' ? t('palette.createPlaceholder') : t('palette.label')"
        :readonly="busy"
        autocomplete="off"
        spellcheck="false"
        role="combobox"
        aria-autocomplete="list"
        :aria-controls="listboxId"
        :aria-expanded="rows.length > 0"
        :aria-activedescendant="current?.id"
      />
      <!--
        Silenced deliberately. RlSpinner is role="status", and this sits in
        a combobox that announces its own results. A live region firing on
        every keystroke would talk over the listbox.
      -->
      <RlSpinner v-if="loading || busy" class="cmdk-spinner" :size="16" aria-hidden="true" />
    </div>

    <div v-if="hint" class="cmdk-hint">{{ hint }}</div>
    <div v-else-if="loadFailed" class="cmdk-hint cmdk-error" role="alert">
      {{ t('quickEntry.loadFailed') }}
      <RlButton variant="secondary" :loading="offered.loading.value" @click="offered.load()">
        {{ t('list.retry') }}
      </RlButton>
    </div>
    <div v-else-if="errorMsg" class="cmdk-hint cmdk-error">{{ errorMsg }}</div>

    <div
      v-if="rows.length > 0"
      :id="listboxId"
      class="cmdk-results"
      role="listbox"
      :aria-label="t('palette.results')"
    >
      <ul
        v-for="group in groups"
        :key="group.key"
        class="cmdk-group"
        role="group"
        :aria-label="group.label"
      >
        <li v-if="groups.length > 1" class="cmdk-group-label" role="presentation">
          {{ group.label }}
        </li>
        <li
          v-for="row in group.rows"
          :id="row.id"
          :key="row.key"
          class="cmdk-option"
          :class="{ 'cmdk-option-active': row === current }"
          role="option"
          :aria-selected="row === current"
          @mouseenter="highlighted = row.key"
        >
          <!-- The option's content renders in BOTH branches. Guarding only
               the link would leave an entity with no resolvable route as an
               empty, zero-height <li role="option">: invisible to the eye,
               still counted by the arrow-key highlight, and nameless to a
               screen reader. -->
          <component
            :is="rowHref(row) ? RouterLink : 'span'"
            class="cmdk-option-link"
            v-bind="rowHref(row) ? { to: rowHref(row), tabindex: -1 } : {}"
            @click="selectRow(row, $event)"
          >
            <template v-if="row.entity">
              <span class="cmdk-type">{{ entityTypeLabel(row.entity.type) }}</span>
              <span class="cmdk-title"
                >{{ row.label
                }}<span v-if="row.entity._owner" class="cmdk-owner">{{
                  t('palette.inOwner', { title: row.entity._owner.title })
                }}</span></span
              >
              <span class="cmdk-id">{{ row.entity.id }}</span>
            </template>
            <template v-else>
              <span class="cmdk-title">{{ row.label }}</span>
              <span v-if="row.entry?.detail" class="cmdk-detail">{{ row.entry.detail }}</span>
            </template>
          </component>
        </li>
      </ul>
    </div>
    <div v-if="keysHint" class="cmdk-keys">{{ keysHint }}</div>
  </div>
</template>

<style scoped>
.cmdk-panel {
  display: flex;
  flex-direction: column;
  min-height: 0;
}

.cmdk-input-wrap {
  position: relative;
  border-bottom: 1px solid var(--rl-color-border);
}

.cmdk-input {
  width: 100%;
  padding: 16px 44px 16px 18px;
  border: none;
  outline: none;
  background: transparent;
  color: var(--rl-color-text);
  font-size: 16px;
  font-family: inherit;
}

/* RlSpinner owns the glyph, the animation and its reduced-motion fallback;
   only the placement inside the search field is ours. It animates an inner
   element, so this transform no longer has to be restated in a keyframe. */
.cmdk-spinner {
  position: absolute;
  top: 50%;
  right: 16px;
  transform: translateY(-50%);
  color: var(--rl-color-accent);
}

.cmdk-hint {
  padding: 24px 18px;
  color: var(--rl-color-text-muted);
  font-size: 14px;
  text-align: center;
}

.cmdk-error {
  color: var(--rl-color-danger);
}

.cmdk-results {
  padding: 4px 0;
  overflow-y: auto;
  max-height: calc(70vh - 60px);
}

.cmdk-group {
  list-style: none;
  margin: 0;
  padding: 0;
}

.cmdk-group-label {
  padding: 8px 18px 4px;
  font-size: 12px;
  font-weight: 500;
  color: var(--rl-color-text-muted);
}

.cmdk-option {
  cursor: pointer;
  font-size: 14px;
}

/* Padding lives on the link, not the <li>, so the whole option row is inside
   the anchor's hit area (and its href) rather than only the text. */
.cmdk-option-link {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 18px;
  color: inherit;
  text-decoration: none;
}

.cmdk-option-active {
  background: var(--rl-color-bg-hover);
}

.cmdk-type {
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  padding: 2px 8px;
  background: var(--rl-color-bg-hover);
  color: var(--rl-color-text-muted);
  border-radius: 4px;
  font-weight: 500;
  flex-shrink: 0;
}

.cmdk-option-active .cmdk-type {
  background: var(--rl-color-bg-raised);
}

.cmdk-title {
  flex: 1;
  color: var(--rl-color-text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.cmdk-owner {
  margin-left: 6px;
  font-size: 12px;
  color: var(--rl-color-text-muted);
}

.cmdk-detail {
  font-size: 12px;
  color: var(--rl-color-text-muted);
  flex-shrink: 0;
}

.cmdk-keys {
  padding: 8px 18px;
  border-top: 1px solid var(--rl-color-border);
  font-size: 12px;
  color: var(--rl-color-text-muted);
}

.cmdk-id {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 12px;
  color: var(--rl-color-text-muted);
  flex-shrink: 0;
}
</style>
