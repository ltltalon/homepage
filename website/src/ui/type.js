// Stretches the static giant lines (`.fit`), and the lines that are Chinese in one language and stretched Latin in the other (`[data-both]`).
import { lang } from './lang.js'
import { setWord, unset } from './word.js'

/** Width inside the padding. */
const room = el => { const css = getComputedStyle(el); return el.clientWidth - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight) }

/** `data-cap`: tallest letters allowed, in screens. `data-capw`: the same, in widths of the box. */
export function fitAll(root, { vh }) {
  for (const el of root.querySelectorAll('.fit')) {
    if (!el.offsetParent || el.hasAttribute('data-own')) continue
    const width = room(el.parentElement)
    setWord(el, width, el.dataset.capw ? el.dataset.capw * width : (el.dataset.cap || 1) * vh)
  }
  for (const el of root.querySelectorAll('[data-both]')) {
    if (lang() !== 'en') { unset(el); continue }
    el.dataset.word = el.textContent.toUpperCase()
    setWord(el, room(el.parentElement), vh * (+el.dataset.both || 0.3))
  }
}
