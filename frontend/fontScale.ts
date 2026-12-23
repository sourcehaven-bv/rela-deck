import postcss, { type Declaration, type Plugin } from 'postcss'

/**
 * Makes every text size follow `--rela-font-scale`, which the SPA sets from
 * `ui.deck.font_scale` (stores/ui.ts). Without the setting the factor is 1.
 *
 * Only literal px and rem sizes are rewritten. An em or percentage follows
 * its parent and a `var()` follows its token, so scaling those too would
 * apply the factor twice.
 */
const LITERAL = /^(\d*\.?\d+)(px|rem)$/
const SIZE_TOKEN = /^--(rl-)?font-size-/

export function scaleFontSize(value: string): string {
  return LITERAL.test(value.trim()) ? `calc(${value.trim()} * var(--rela-font-scale, 1))` : value
}

export function fontScale(): Plugin {
  return {
    postcssPlugin: 'rela-font-scale',
    Declaration(decl: Declaration) {
      if (decl.prop !== 'font-size' && !SIZE_TOKEN.test(decl.prop)) return
      const scaled = scaleFontSize(decl.value)
      if (scaled !== decl.value) decl.value = scaled
    },
  }
}
fontScale.postcss = true as const

export function applyFontScale(css: string): string {
  return postcss([fontScale()]).process(css, { from: undefined }).css
}
