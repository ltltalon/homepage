// The type on a stage follows the scroll: the giant word is tall on arrival and low once the object takes over; notes come and go.
import { clamp, easeIO, lerp, span } from '../gl/engine.js'
import { setWord } from './word.js'

/** Every `.ex` inside `root`. `scroller`: the element that scrolls, or nothing for the page itself. */
export function createExhibits(root, scroller) {
  const list = [...root.querySelectorAll('.ex')].map(section => ({ section, word: section.querySelector('.word'), notes: [...section.querySelectorAll('[data-in]')], top: 0, height: 1, p: -1, text: '' }))
  const flat = document.documentElement.classList.contains('no-gl') // a printed page: nothing on it moves
  let vh = 1, vw = 1, gut = 24, low = false
  return {
    list,
    measure(size) {
      ({ vh, vw, gut, low } = size)
      for (const e of list) {
        const r = e.section.getBoundingClientRect()
        e.top = r.top + (scroller ? scroller.scrollTop - scroller.getBoundingClientRect().top : scrollY); e.height = r.height; e.p = -1
        if (flat) setWord(e.word, vw - gut * 2, vh * 0.3)
      }
    },
    frame(y) {
      if (!flat) for (const e of list) {
        if (y + vh * 2 < e.top || y > e.top + e.height) continue
        const p = clamp((y - e.top) / Math.max(1, e.height - vh)), text = e.word.dataset.word
        if (p === e.p && text === e.text) continue
        e.p = p; e.text = text
        setWord(e.word, vw - gut * 2, lerp(vh * (low ? 0.42 : 0.56), vh * (+e.word.dataset.low || 0.12), easeIO(span(p, 0.06, 0.3))))
        for (const n of e.notes) n.classList.toggle('on', p >= +n.dataset.in && p < +n.dataset.out)
      }
    },
  }
}
