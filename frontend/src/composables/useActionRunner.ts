import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { t } from '@/i18n'
import { runAction } from '@/api/actions'
import { useActionFeedback } from './useActionFeedback'
import { useConfirm } from './useConfirm'
import type { ActionConfig } from '@/types'

/** An action that runs without a row: its id, its config and its text. */
export interface RowlessAction {
  id: string
  label: string
  config: ActionConfig
}

/**
 * Runs an action that needs no row: asks for the action's `confirm:`, sends no
 * entity, and reacts to the result the way the sidebar does. It follows a
 * `redirect` and toasts a `message`. Without a redirect `onDone` runs.
 */
export function useActionRunner(onDone: () => void) {
  const router = useRouter()
  const { confirm } = useConfirm()
  const { reportResult, reportError } = useActionFeedback()
  const busy = ref(false)

  async function run({ id, label, config }: RowlessAction, ev?: Event) {
    if (busy.value) return
    const triggerEl = ev?.currentTarget instanceof HTMLElement ? ev.currentTarget : null
    if (config.confirm) {
      const ok = await confirm({
        title: t('entity.action.confirmTitle', { label }),
        message:
          typeof config.confirm === 'string' ? config.confirm : t('page.confirmRun', { label }),
        confirmLabel: label,
        danger: config.style === 'danger',
      })
      if (!ok) return
    }
    busy.value = true
    try {
      const res = await runAction(id)
      reportResult(res, t('entity.action.done', { label }))
      if (res?.redirect) {
        void router.push(res.redirect)
        return
      }
      onDone()
    } catch (err) {
      reportError(err, triggerEl, label)
    } finally {
      busy.value = false
    }
  }

  return { busy, run }
}
