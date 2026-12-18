import { describe, it, expect, beforeEach } from 'vitest'
import {
  SHOW_EMPTY_FIELDS_KEY,
  reloadShowEmptyFields,
  useShowEmptyFields,
} from './useShowEmptyFields'

describe('useShowEmptyFields', () => {
  beforeEach(() => {
    localStorage.clear()
    reloadShowEmptyFields()
  })

  it('starts hidden', () => {
    expect(useShowEmptyFields().showEmptyFields.value).toBe(false)
  })

  it('remembers the choice across pages', () => {
    useShowEmptyFields().setShowEmptyFields(true)
    expect(localStorage.getItem(SHOW_EMPTY_FIELDS_KEY)).toBe('true')
    reloadShowEmptyFields()
    expect(useShowEmptyFields().showEmptyFields.value).toBe(true)

    useShowEmptyFields().setShowEmptyFields(false)
    expect(localStorage.getItem(SHOW_EMPTY_FIELDS_KEY)).toBeNull()
  })

  it('reads anything but "true" as hidden', () => {
    localStorage.setItem(SHOW_EMPTY_FIELDS_KEY, 'yes')
    reloadShowEmptyFields()
    expect(useShowEmptyFields().showEmptyFields.value).toBe(false)
  })
})
