import { useRouter } from 'vue-router'
import { t } from '@/i18n'
import { useUIStore } from '@/stores/ui'
import type { Entity } from '@/types'
import { ownedEntityHref } from '@/utils/entityRoute'

/** Names a new item in a toast with an Open action, while the page stays. */
export function useCreatedToast() {
  const ui = useUIStore()
  const router = useRouter()

  return (entity: Entity): void => {
    const href = ownedEntityHref(entity)
    const action = href
      ? { label: t('common.open'), onAction: () => void router.push(href) }
      : undefined
    const title = entity._title || entity.id
    ui.showToast('success', t('shell.createdStay', { title }), undefined, action)
  }
}
