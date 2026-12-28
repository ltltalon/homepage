// One project page as it lies in the dialog: its markup, its stages, and whatever moves on it.
// The one being read scrolls with the dialog. Any other lies still in front of the window, out of sight until a movement shows it, with a scroll position of its own:
// it is laid out and its first picture is drawn, so that it can come without anybody waiting.
import { blocks, find, hold } from '../scroll/anchor.js'
import { createBar } from '../ui/bar.js'
import { createExhibits } from '../ui/exhibit.js'
import { fitAll } from '../ui/type.js'
import { createEntry } from './entry.js'

/** What a page is made of, as far as reading goes (scroll/anchor.js). */
const READS = '.stage, .tech-top, .tech-body, .tech-list > h3, .fix, .dt-head, .dt-pic, .dt-next, .sub-next'
const AHEAD = 4 // screens: how far ahead the stages of the page being read are built

/** Where a picture begins, from the top, 0–1. */
function crown(canvas) {
  const g = Object.assign(document.createElement('canvas'), { width: 32, height: 32 }).getContext('2d')
  g.imageSmoothingQuality = 'high'; g.drawImage(canvas, 0, 0, 32, 32)
  const at = g.getImageData(0, 0, 32, 32).data.findIndex((v, i) => i % 4 === 3 && v > 40)
  return at < 0 ? 0 : Math.floor(at / 128) / 32
}

/** `host`: { box, bar, site }. `into`: where it is put. `foot`: the way to the next page, as HTML. */
export function createLeaf({ box, bar, site }, into, { id, page, bg, fg, foot = '' }) {
  const { engine } = site, el = document.createElement('div')
  el.className = 'sub-in is-off'; el.inert = true
  el.style.setProperty('--bg', bg); el.style.setProperty('--fg', fg)
  el.innerHTML = page.html(id) + foot
  into.append(el)

  let off = true, marks = null, size = null
  /** The scroll of this page, wherever it lies. */
  const view = {
    get scrollTop() { return off ? el.scrollTop : box.scrollTop },
    getBoundingClientRect: () => ({ top: el.getBoundingClientRect().top + (off ? 0 : box.scrollTop) }),
    scrollTo: to => box.scrollTo(to),
  }
  const stages = Object.entries(page.stages ?? {}).flatMap(([name, make]) => [...el.querySelectorAll(`[data-stage="${name}"]`)]
    .map(section => engine?.add({ section, canvas: section.querySelector('canvas.gl'), build: make(), root: view, preload: 0 }))).filter(Boolean)
  const first = stages[0], entry = first && createEntry(first)
  for (const s of stages) s.at = null
  const live = page.mount?.(el, site, view) ?? {}, words = createExhibits(el, view)

  const leaf = {
    id, page, el, view, entry, first, y: 0,
    /** Its bar: what is under the top of the window on this page decides about the ink. */
    bar: createBar(bar, el),
    /** The number of its entry in the history, and how far down it was read there (shell.js). */
    n: 0, goal: 0,
    /** Nothing is missing on the first screen, and it has been drawn. */
    get ready() { return !first || first.failed || (!!first.view && first.state.t > 0) },
    get off() { return off },
    /** Reads the layout again. Whatever was being read stays where it is on the screen: returns where to scroll to for that. */
    measure(now) {
      const held = marks && hold(marks, leaf.y, size.vh)
      size = now; leaf.width = now.vw
      if (off) el.style.width = now.vw + 'px'
      fitAll(el, now); words.measure(now); live.measure?.(now); engine?.measure()
      marks = blocks([...el.querySelectorAll(READS)], -el.getBoundingClientRect().top + (off ? el.scrollTop : 0))
      return find(held, marks, now.vh) ?? leaf.y
    },
    /** Builds what stands on the first stage, and draws it once: the first picture is the one that takes long. */
    async draw() {
      if (!first || first.view) return
      await engine.ensure(first)
      if (first.gone || !off || leaf.up) return
      first.at = 0
      await new Promise(requestAnimationFrame); await new Promise(requestAnimationFrame)
      if (first.view && first.canvas.width) entry.crown(crown(first.canvas))
      if (off && !leaf.up) first.at = null
    },
    /** Shows it in front of the window, scrolled to `y`. */
    show(y = 0) {
      leaf.up = true; el.classList.add('is-up'); el.scrollTop = y; leaf.y = el.scrollTop
      for (const s of stages) s.at = s.view ? leaf.y : null // what is not there yet is not built while something moves
    },
    /** Out of sight again. */
    hide() {
      leaf.up = false; el.classList.remove('is-up')
      for (const s of stages) s.at = null
    },
    /** From now on it is the page being read. */
    settle(y = leaf.y) {
      off = leaf.up = false; el.inert = false
      el.classList.remove('is-off', 'is-up'); el.style.width = el.style.transform = ''
      for (const s of stages) { s.at = undefined; s.preload = AHEAD }
      leaf.y = y
    },
    /** While the page opens or closes, its stages rest unless they are there already. `but`: the first one is needed now. */
    pause(on, but) { for (const s of stages) s.at = on && !s.view && !(but && s === first) ? null : undefined },
    frame(y, dt) { leaf.y = y; words.frame(y); live.frame?.(y, dt) },
    lang() { live.lang?.() },
    destroy() { for (const s of stages) engine.remove(s); live.destroy?.(); el.remove() },
  }
  return leaf
}
