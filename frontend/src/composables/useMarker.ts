import { useSchemaStore } from '@/stores/schema'
import { isEnumPropertyDef } from '@/utils/format'
import type { Entity } from '@/types'

/**
 * What marks an entity where another entity shows it: the value of the enum
 * property its type names in `ui.deck.types.<type>.marker`. Badge.vue turns
 * the value into a color through `styles:`. Another way to show the same
 * marker, such as a shape, belongs here as an extra field.
 */
export interface Marker {
  entityType: string
  property: string
  value: string
}

/**
 * `markerFor(entity)` reads the marker from the properties `entity` was
 * served with. Undefined for an entity that was not served, a type without
 * the setting, and a value that is absent or hidden from the reader.
 */
export function useMarker() {
  const schemaStore = useSchemaStore()

  function markerFor(entity: Entity | undefined): Marker | undefined {
    if (!entity) return undefined
    const property = schemaStore.deck.types?.[entity.type]?.marker
    if (!property) return undefined
    const value = entity.properties[property]
    if (typeof value !== 'string' || value === '') return undefined
    if (!isEnumPropertyDef(schemaStore.getEntityType(entity.type)?.properties[property])) {
      return undefined
    }
    return { entityType: entity.type, property, value }
  }

  return { markerFor }
}
