import { ref } from 'vue'

/** Where the reader's "show empty fields" choice is kept, per browser. */
export const SHOW_EMPTY_FIELDS_KEY = 'rela:show-empty-fields'

function read(): boolean {
  try {
    return localStorage.getItem(SHOW_EMPTY_FIELDS_KEY) === 'true'
  } catch {
    return false
  }
}

const showEmptyFields = ref(read())

/**
 * Whether properties sections with `hide_empty_fields` show their empty
 * fields anyway. One choice for every page, kept in localStorage; other tabs
 * pick it up on their next load.
 */
export function useShowEmptyFields() {
  function setShowEmptyFields(show: boolean) {
    showEmptyFields.value = show
    write(show)
  }
  return { showEmptyFields, setShowEmptyFields }
}

/** Stores the choice. When storage is refused it holds for this page only. */
function write(show: boolean) {
  try {
    if (show) localStorage.setItem(SHOW_EMPTY_FIELDS_KEY, 'true')
    else localStorage.removeItem(SHOW_EMPTY_FIELDS_KEY)
  } catch {
    return
  }
}

/** Rereads the stored choice. For tests. */
export function reloadShowEmptyFields() {
  showEmptyFields.value = read()
}
