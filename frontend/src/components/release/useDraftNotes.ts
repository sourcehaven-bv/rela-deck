import { computed, ref, watch, type Ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { listComments, type Comment } from '@/api/comments'
import { namedComments, versionComment } from './versionComment'
import type { Workflow, Group } from './model'

export function useDraftNotes(flow: Workflow, versions: Ref<number[]>, editing: Ref<boolean>) {
  const { t } = useI18n()
  const notes = ref<Comment[]>([])
  watch(
    [versions, editing],
    async ([editions, open], _, cleanup) => {
      let live = true
      cleanup(() => {
        live = false
      })
      if (!open || !flow.config.review || !editions.length) {
        notes.value = []
        return
      }
      const result = await listComments(flow.type, flow.review).catch(() => [])
      const named = await namedComments(
        result.filter((n) => !n.resolved && !n.detached),
        flow.config.review
      )
      if (live) notes.value = named
    },
    { immediate: true }
  )
  const byField = computed(() => {
    const map = new Map<string, (Comment & { edition: number })[]>()
    const editions = new Map(versions.value.map((v) => [flow.revision(v), v]))
    for (const n of notes.value) {
      const edition =
        n.anchor.kind === 'version'
          ? editions.get(Number(n.anchor.ref.split('/')[0]))
          : Number(n.body.match(/^\[v(\d+)\] /)?.[1])
      if (!edition || !versions.value.includes(edition)) continue
      const note = versionComment(n, flow.revision(edition), '[v' + edition + '] ')[0]
      if (!note) continue
      const key = note.anchor.ref.split('/')[0]
      if (key === flow.config.versions.number) continue
      const group = map.get(key) ?? []
      group.unshift({ ...note, edition })
      map.set(key, group)
    }
    return map
  })
  function sectionStatus(group: Group, relationNames: string[]) {
    const count = [...group.fields.map((f) => f.property), ...relationNames].reduce(
      (sum, key) => sum + (byField.value.get(key)?.length ?? 0),
      0
    )
    return count
      ? { tone: 'info' as const, count, label: t('release.notesCount', { count }, count) }
      : undefined
  }
  return { byField, sectionStatus }
}
