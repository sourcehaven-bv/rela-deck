import { computed, ref, onMounted, onUnmounted, type Ref } from 'vue'
import { useLiveSubscription } from '@/composables/useLiveSubscription'
import { liveEntityPath, liveListPath } from '@/api/live'
import { getEntity } from '@/api/entities'
import type { Entity } from '@/types'
import type { PublicationBinding } from '@/types/deck'
import { permitted, inspectLinks, linkParams, targets, projectLinks } from './dependencies'
import {
  selectionKeys,
  readFields,
  releaseError,
  type Workflow,
  type PublishedField,
} from './model'

export function usePublicationLinks(
  flow: Workflow,
  p: PublicationBinding,
  approved: Entity,
  selected: Ref<Set<string>>,
  online: Ref<PublishedField[]>,
  reload: () => void
) {
  const rules = p.relations ?? []
  const states = ref<ReturnType<typeof inspectLinks>[]>([])
  const values = computed(() => states.value.flatMap((s) => s.values))
  const unavailable = computed(() => states.value.some((s) => s.missing.length))
  const needsReview = computed(() => states.value.some((s) => s.membership || s.changed.length))
  const error = ref('')
  const ready = ref(!rules.length)
  const blocked = computed(
    () => !ready.value || !!error.value || unavailable.value || needsReview.value
  )
  const refresh = ref(false)
  const proposal = computed(() =>
    projectLinks(values.value, selected.value, online.value, refresh.value)
  )
  const previous = (key: string) => online.value.find((f) => f.key === key)?.value
  const tracked = computed(() =>
    values.value.filter(
      (f) => f.mode === 'tracked' && previous(f.key) != null && previous(f.key) !== f.value
    )
  )
  const snapshots = computed(() =>
    values.value.some(
      (f) => f.mode === 'snapshot' && previous(f.key) != null && previous(f.key) !== f.value
    )
  )
  const changed = () => {
    if (ready.value) void check()
  }
  let ticket = 0
  async function check() {
    if (!rules.length) return
    const serial = ++ticket
    try {
      const key = flow.config.versions.dependencies
      const baseline = key ? readFields(approved, key) : []
      const [draft, sets] = await Promise.all([
        getEntity(flow.type, flow.draft),
        Promise.all(rules.map((l) => targets(l, approved.relations?.[l.relation] ?? []))),
      ])
      if (ticket !== serial) return
      states.value = rules.map((l, i) => inspectLinks(l, approved, draft, sets[i] ?? [], baseline))
      error.value = ''
      ready.value = true
    } catch (e) {
      if (serial === ticket) error.value = releaseError(e)
    }
  }
  function initialize(row?: Entity) {
    const saved = new Set(selectionKeys(row, p))
    for (const key of saved) if (permitted(p, key)) selected.value.add(key)
    for (const item of values.value) {
      if (item.field.required || (row ? saved.has(item.key) : item.field.default))
        selected.value.add(item.key)
    }
    refresh.value = false
  }
  if (rules.length) {
    for (const l of rules)
      useLiveSubscription(
        'linked-' + l.relation,
        () => liveListPath(l.target, linkParams(l)),
        changed
      )
    useLiveSubscription('linked-draft', () => liveEntityPath(flow.type, flow.draft), changed)
    useLiveSubscription(
      'linked-site',
      () => liveListPath(p.entity, { world: p.world, ['filter[' + p.record + ']']: flow.id }),
      reload
    )
    onMounted(() => window.addEventListener('focus', reload))
    onUnmounted(() => window.removeEventListener('focus', reload))
  }
  return {
    values,
    blocked,
    error,
    unavailable,
    needsReview,
    refresh,
    snapshots,
    tracked,
    previous,
    proposal,
    check,
    initialize,
  }
}
