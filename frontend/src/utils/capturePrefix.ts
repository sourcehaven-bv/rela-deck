/** One word, a colon and the rest. The word matches `prefix:` in the config. */
const CAPTURE = /^\s*([A-Za-z0-9_-]+)\s*:(.*)$/s

/**
 * Splits `<prefix>: <text>` when the word is one of `prefixes`, ignoring case
 * (TKT-912LF9). Any other input, such as a URL, gives undefined and stays a
 * search. The result holds the prefix as configured and the trimmed text.
 */
export function parseCapture(
  input: string,
  prefixes: readonly string[]
): { prefix: string; text: string } | undefined {
  const match = CAPTURE.exec(input)
  if (!match) return undefined
  const word = match[1].toLowerCase()
  const prefix = prefixes.find((p) => p.toLowerCase() === word)
  return prefix === undefined ? undefined : { prefix, text: match[2].trim() }
}
