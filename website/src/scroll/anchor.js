// Keeps what is being read in its place when the layout changes: another window size, a turned phone, the other language.

const EYE = 0.45 // the line the eye is on, from the top of the screen

/** The blocks of a page, from top to bottom. `offset`: what has to be added to a place on the screen to get one on the page. */
export const blocks = (els, offset) => els.map(el => { const r = el.getBoundingClientRect(); return { el, top: r.top + offset, height: r.height, stage: el.matches('.stage') } })

/** The block under the eye and how far into it. On a stage, where the picture is pinned, it is the scroll through the stage that counts. */
export function hold(list, y, vh) {
  const eye = y + vh * EYE, b = list.findLast(b => b.top <= eye)
  if (!b) return null
  const run = b.height - vh
  if (b.stage && run > 0 && y >= b.top && y <= b.top + run) return { el: b.el, p: (y - b.top) / run }
  return { el: b.el, f: Math.min(1, (eye - b.top) / b.height), past: Math.max(0, eye - b.top - b.height) }
}

/** Where to scroll for it to be in the same place again. */
export function find(held, list, vh) {
  const b = held && list.find(b => b.el === held.el)
  if (!b) return null
  return 'p' in held ? b.top + held.p * Math.max(0, b.height - vh) : b.top + held.f * b.height + held.past - vh * EYE
}
