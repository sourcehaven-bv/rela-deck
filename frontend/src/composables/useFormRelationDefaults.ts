import { shallowRef } from 'vue'
import { getAssign } from '@/api/assign'
import { t } from '@/i18n'
import { useUIStore } from '@/stores/ui'
import type { FormConfig } from '@/types'
import { assignRelations, type PeersByRelation } from '@/utils/assignRelations'
import { hasRelationDefaults } from '@/utils/captureForm'

/**
 * The relation defaults of a create form (TKT-912LF9), resolved by the server
 * for this person. `/_config` only says that a relation has one. A default
 * they cannot use is absent. A failed request leaves `peers` empty and says so.
 */
export function useFormRelationDefaults() {
  const ui = useUIStore()
  const peers = shallowRef<PeersByRelation>({})

  async function load(formId: string, form: FormConfig | undefined): Promise<void> {
    peers.value = {}
    if (!hasRelationDefaults(form)) return
    try {
      peers.value = assignRelations(await getAssign({ form: formId }))
    } catch {
      ui.warning(t('form.relationDefaultsFailed'))
    }
  }

  return { peers, load }
}
