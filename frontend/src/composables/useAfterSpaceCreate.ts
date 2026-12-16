import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useSpaceStore } from '@/stores/space'
import { useUIStore, type ToastAction } from '@/stores/ui'
import type { AfterCreate, Entity } from '@/types'

/**
 * What a space's create entry points do once the create dialog has saved
 * (`spaces[].after_create:`): the Create menu and a sidebar group's "+".
 *
 * `choice` is read when the dialog opens, so a space switch while it is open
 * does not change the outcome. With `stay` the page stays: the server's
 * change events refresh it, and a toast names the new entity with an Open
 * action. Otherwise the new entity's page opens. `linkFailedAction` is the
 * Open action for a failed link's error toast under `stay`; `done` then
 * shows nothing more.
 */
export function useAfterSpaceCreate() {
  const space = useSpaceStore()
  const ui = useUIStore()
  const router = useRouter()
  const { t } = useI18n()

  function choice(): AfterCreate {
    return space.afterCreate
  }

  function openAction(href: string): ToastAction {
    return { label: t('common.open'), onAction: () => void router.push(href) }
  }

  function linkFailedAction(after: AfterCreate, href: string): ToastAction | undefined {
    return after === 'stay' ? openAction(href) : undefined
  }

  function done(after: AfterCreate, entity: Entity, href: string, linked = true): void {
    if (after !== 'stay') {
      void router.push(href)
      return
    }
    if (!linked) return
    const title = entity._title || entity.id
    ui.showToast('success', t('shell.createdStay', { title }), undefined, openAction(href))
  }

  return { choice, linkFailedAction, done }
}
