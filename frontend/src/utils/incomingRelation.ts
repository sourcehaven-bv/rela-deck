/** What the server lets the reader do with a view's incoming relation field. */
export interface IncomingRights {
  creatable: boolean
  removable: boolean
}

/** What the page offers on the field. */
export interface IncomingOffer {
  add: boolean
  /** A pick takes the place of the current source, in one write. */
  replace: boolean
  remove: boolean
}

/**
 * The rights cover permission only, so the maximum is applied here. A full
 * field refuses an add on its own. At a maximum of one the add can go with the
 * removal of the current source, which needs both rights.
 */
export function incomingOffer(
  rights: IncomingRights,
  maxIncoming: number | undefined,
  count: number
): IncomingOffer {
  const full = !!maxIncoming && count >= maxIncoming
  return {
    add: rights.creatable && !full,
    replace: rights.creatable && rights.removable && full && maxIncoming === 1,
    remove: rights.removable && count > 0,
  }
}
