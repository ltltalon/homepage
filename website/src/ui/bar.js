// The top bar takes its ink from whatever is underneath, its left and its right half on their own.
// A section says which: `data-nav="light"` or `data-nav="light dark"`; with `data-solid`, or `--solid` in its styles, the bar also takes the section's background.
// A stage that scrolls away does the same, so that its caption passes under the bar and not through it.
import { PHONE } from '../lib/screen.js'

export function createBar(bar, root = document) {
  const list = [...root.querySelectorAll('[data-nav]')], phone = matchMedia(PHONE)
  return () => {
    let ink = 'dark', back = ''
    for (const s of list) {
      const r = s.getBoundingClientRect()
      if (r.top > 34 || r.bottom <= 34) continue
      const css = getComputedStyle(s)
      ink = css.getPropertyValue('--nav').trim() || s.dataset.nav
      back = 'solid' in s.dataset || css.getPropertyValue('--solid') || (s.classList.contains('ex') && r.bottom < innerHeight - 1) ? css.backgroundColor : ''
    }
    if (bar.dataset.back !== back) bar.style.background = bar.dataset.back = back
    const [mark, menu = mark] = ink.split(' ')
    if (bar.dataset.mark !== mark) bar.dataset.mark = mark
    const m = phone.matches ? mark : menu
    if (bar.dataset.menu !== m) bar.dataset.menu = m
  }
}
