// The index of drawings: eight titles, each stretched to the full width, together exactly one screen tall.
// Pointing at one makes it grow and squeezes the others.
// Most windows are too low for that: letters have a widest form, and at the full width that gives them a least height. There the lines first
// move closer together. Then the titles of two words, which are the tallest, open up in the middle, and the building shows in the gap.
import { range, setWord } from '../ui/word.js'
import { NEEDS, createGuide } from './guide.js'
import { inkOf, setLine } from './line.js'

const BAR = 62 // px at the top that belong to the menu
const TIGHT = 8 // px, the least space between two lines
const SLIT = 0.12, WIDE = 0.7 // the least and the most a picture takes of its line; a thinner one would look like a mistake
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))
export const LINE = 1.02 // height of a line of capitals, in cap heights (.fit in base.css)

export function createWall(root) {
  const list = root.querySelector('.wall-list')
  const rows = [...list.querySelectorAll('a')].map(a => ({ a, lines: [], w: 1 })) // `w`: how much of the height it asks for
  const robot = createGuide(list.querySelector('.guide'))
  let width = 0, room = 0, out = 0, low = false, moving = true
  let come = 1, seen = null // how far the robot has come in
  let wish = null, up = null // the row that is pointed at, and the one that has grown for it

  // The pictures behind the letters, and in the gaps. A row only turns transparent once its picture is there.
  // Addresses are made absolute: a relative one inside a custom property would be looked up next to the stylesheet.
  const points = matchMedia('(hover: hover)').matches
  let near = false
  function fetchPics() {
    if (near) for (const r of rows) {
      const { a } = r
      if (r.pic || !a.dataset.pic || !(points || r.lines.some(l => l.words))) continue
      const pic = r.pic = new Image()
      pic.src = new URL(a.dataset.pic, document.baseURI).href
      pic.decode().then(() => { a.style.setProperty('--pic', `url("${pic.src}")`); a.classList.add('has-pic') }, () => {})
    }
  }
  new IntersectionObserver((seen, eye) => {
    if (!seen.some(s => s.isIntersecting)) return
    eye.disconnect(); near = true; fetchPics()
  }, { rootMargin: '100% 0px' }).observe(root)

  for (const r of rows) {
    const off = () => { if (wish === r) wish = null }
    r.a.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') wish = r })
    r.a.addEventListener('focus', () => { if (r.a.matches(':focus-visible')) wish = r }) // not when a page closes and hands the focus back
    r.a.addEventListener('pointerleave', off)
    r.a.addEventListener('blur', off)
  }
  function lift(r) {
    up = r
    for (const o of rows) { o.w = r ? (o === r ? 2.6 : 0.8) : 1; o.a.classList.toggle('is-up', o === r) }
    aim(); moving = true
  }

  /** How tall a line gets at the common factor `k`. */
  function tall(l, r, k) {
    if (!low) return clamp(k * r.w * Math.sqrt(l.min * l.max), l.min, l.max)
    // Low windows. Under the pointer a gap closes, and a line without one grows a little: with more than that the next line would jump away from the pointer.
    const up = r.w > 1, [from, to] = l.words ? [1 - WIDE, up ? 1 : 1 - SLIT] : [1, up ? 1.45 : 9]
    return Math.min(l.max, l.min * clamp(k * r.w, from, to))
  }
  /** Where everybody is going: one factor for all, so that together they fill the room. */
  function aim() {
    let lo = 0, hi = 10
    for (let i = 0; i < 28; i++) { const k = (lo + hi) / 2; if (rows.reduce((s, r) => r.lines.reduce((t, l) => t + tall(l, r, k), s), 0) > room) hi = k; else lo = k }
    for (const r of rows) for (const l of r.lines) l.goal = tall(l, r, lo)
  }
  /** One step on the way there. All take the same share of their way, so the sum stays what it is. Returns whether there is more to come. */
  function step(dt, share = 1 - Math.exp(-9 * dt)) {
    let more = false
    for (const r of rows) for (const l of r.lines) {
      l.cap += (l.goal - l.cap) * share
      if (Math.abs(l.goal - l.cap) > 0.05) more = true; else l.cap = l.goal
      if (l === rows[0].lines[0]) continue
      setLine(l.el, width, l.cap, l.min)
      if (l.words) open(l)
    }
    drive(dt)
    return more
  }
  /** The picture stands in the gap between the two words. It is gone when the gap is. */
  function open({ el, cap, min, words }) {
    const [a, b] = words.map(w => inkOf(w, cap)), air = Math.max(TIGHT, cap * 0.1), space = Math.max(0, width - a - b - 2 * air)
    const shut = air + space / 2 * (1 - clamp((1 - cap / min) / SLIT * 1.5 - 0.5))
    el.style.setProperty('--left', (a + shut - parseFloat(el.style.marginInlineStart)).toFixed(1) + 'px')
    el.style.setProperty('--right', (b + shut).toFixed(1) + 'px')
  }
  /** The robot, and the title it pushes together. */
  function drive(dt) {
    const l = rows[0].lines[0]
    if (!l) return false
    const x = robot.nose(come, width, l.cap, out), size = setWord(l.el, Math.min(width, x - (NEEDS * l.cap - (width - robot.nose(1, width, l.cap, out)))), l.cap)
    return robot.set(x, l.el.offsetTop + size * 0.711, l.cap, dt)
  }

  return {
    measure(vh) {
      width = list.clientWidth; out = root.clientWidth - width - list.offsetLeft + 60
      const space = (el, side) => parseFloat(getComputedStyle(el)[side]) || 0, gaps = rows.length - 1
      list.style.rowGap = ''
      const gap = space(list, 'rowGap')
      room = vh - list.offsetTop - space(root, 'paddingBottom') - gap * gaps
      for (const r of rows) {
        const title = [...r.a.children].find(el => el.offsetParent) // one line on wide screens, two on phones
        r.lines = title ? [...title.querySelectorAll('.fit')].map(el => { const [min, max] = range(el.dataset.word, width); return { el, min, max, cap: 0, goal: 0 } }) : []
        if (title) room -= space(title, 'rowGap') * (r.lines.length - 1)
      }
      const l = rows[0].lines[0]
      if (l) for (const k of ['min', 'max']) l[k] /= 1 + l[k] / width * NEEDS // its title has to do with less of the line
      const over = rows.reduce((s, r) => r.lines.reduce((t, l) => t + l.min, s), 0) * LINE - Math.floor(room), give = Math.min(Math.max(0, over), Math.max(0, gap - TIGHT) * gaps)
      if (give) { list.style.rowGap = gap - give / gaps + 'px'; room += give }
      low = over > give
      for (const r of rows.slice(1)) {
        const words = r.lines.length === 1 ? r.lines[0].el.dataset.word.split(' ') : []
        if (low && words.length === 2) r.lines[0].words = words
        r.a.classList.toggle('is-open', !!r.lines[0]?.words)
      }
      room = Math.floor(room) / LINE
      aim(); step(0, 1) // at once: everything below is placed from the height of this section
      fetchPics()
      moving = true
    },
    /** `e`: how far the robot has come in, 0–1. `busy`: the page is on its way; rows that only pass under the pointer stay as they are. */
    frame(dt, e = 1, busy = false) {
      if (wish !== up && !busy) lift(wish)
      const lid = robot.lid(rows[0].w > 1, dt, list.offsetTop - BAR)
      if (e !== come) { come = e; seen = true }
      if (moving) moving = step(dt)
      else if (seen || lid) seen = drive(dt)
    },
  }
}
