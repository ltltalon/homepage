// The deck: seven sheets on one pinned screen. A sheet is three boards, and from one sheet to the next they slide past each other in their rails:
// drawings go up, pictures go down (one above the other on phones, and the other way round, so that the picture stays under the finger), and the band
// with the title comes in from the right and squeezes the old title against the edge. The three arrive together.
// All of it follows from the scroll position alone, so it can be dragged, stopped and turned back at any point.
import { clamp, lerp } from '../gl/engine.js'
import { range, setWord } from '../ui/word.js'
import { LINE } from './wall.js'

const GAP = 7, ABOVE = 13, BELOW = 24 // px between two lines of a title, over it and under it, as in the styles

/** `cover`: the picture that follows the last sheet. It arrives cut into three boards, like everything else in the deck. */
export function createDeck(root, cover) {
  const pin = root.querySelector('.deck-pin'), N = pin.children.length
  if (cover) pin.append(cut(cover))
  const sheets = [...pin.children].map(el => ({
    el, id: el.dataset.work, ink: el.dataset.ink.split(' '),
    draw: el.querySelector('.sh-draw > *'), view: el.querySelector('.sh-view > *'), band: el.querySelector('.sp'), meta: el.querySelector('.sp-meta'), title: el.querySelector('.sp-title'),
    pics: [...el.querySelectorAll('img')], lines: [], h: 0, b: 0, on: null,
  }))
  let vw = 1, vh = 1, gut = 0, head = 0, step = 1, start = 0, was = null, near = null

  /** Three windows on one picture: what the drawing, the photo and the band of this sheet would cover. */
  function cut(picture) {
    const el = document.createElement('div')
    el.className = 'sheet is-cover'; el.dataset.ink = picture.dataset.nav; el.ariaHidden = 'true'
    el.innerHTML = '<div class="sh-draw"><div class="sh-board"></div></div><div class="sh-view"><div class="sh-board"></div></div><div class="sp"></div>'
    for (const box of el.querySelectorAll('.sh-board, .sp')) { const copy = picture.cloneNode(true); copy.removeAttribute('data-nav'); box.append(copy) }
    return el
  }

  const move = (el, x, y) => { el.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0)` }

  /** Sets a title in `width` × `height`. Below the narrowest letters the font has, the rest is plain squeezing. */
  function squeeze(s, width, height) {
    const k = (height - GAP * (s.lines.length - 1)) / s.caps
    s.title.style.opacity = width < 4 ? 0 : '' // still there for the Tab key, which leads on to it
    if (width < 4) return
    for (const l of s.lines) {
      const cap = l.cap * k, set = Math.max(width, l.least * cap)
      setWord(l.el, set, cap)
      l.el.style.transform = set > width ? `scaleX(${(width / set).toFixed(4)})` : ''
    }
  }

  /** Has the pictures of sheet `k` ready to be drawn, so that its boards never come in empty. */
  function ready(k) {
    for (const i of sheets[k]?.pics ?? []) { i.loading = 'eager'; i.decode().catch(() => {}) }
  }

  /** Puts sheet `k` where it belongs at deck position `u`: 0 is the first sheet, 1 the second, −1 the moment before the first comes in. */
  function place(k, u) {
    const s = sheets[k], d = k - u, on = Math.abs(d) < 1.6
    if (on !== s.on) { s.on = on; s.el.style.visibility = on ? 'visible' : 'hidden' }
    if (!on) return
    // Gone for good: out of all three windows, not just behind the sheet on top, whose band may shrink. Still painted, in case we turn back.
    if (d <= -1) { move(s.draw, 0, -vh); move(s.view, 0, vh); move(s.band, -vw, 0); return }
    const out = clamp(-d), wait = clamp(d) // how far it has left, how far it still has to come
    // a board that waits its turn comes out from behind the band of the sheet before it, or, if there is none, from under the edge of the screen
    const last = d < 1 && sheets[k - 1] || { h: vh, b: s.b }, next = sheets[k + 1] ?? s
    if (head) { move(s.draw, 0, (out - wait) * head); move(s.view, 0, wait * (last.h - head) - out * (s.h - head)) }
    else { move(s.draw, 0, wait * last.h - out * s.h); move(s.view, 0, out * next.h - wait * (s.h + 1)) }
    const b = d < 0 ? lerp(s.b, next.b, out) : lerp(s.b, last.b, wait)
    s.band.style.height = b.toFixed(2) + 'px'
    move(s.band, wait * vw, 0)
    if (s.lines.length) squeeze(s, vw * (1 - wait - out) - gut * 2, b - s.b + s.tall)
  }

  return {
    /** Scroll from one sheet to the next, in px: as far as the boards travel, so that a finger moves them one to one. */
    get step() { return step },
    get length() { return vh + step * sheets.length },
    measure(size) {
      ({ vw, vh, gut } = size)
      const many = size.phone, width = vw - gut * 2
      pin.style.setProperty('--w', vw + 'px'); pin.style.setProperty('--split', Math.round(vw * 0.44) + 'px')
      for (const s of sheets) {
        s.lines = [...s.el.querySelectorAll(many ? '.many .fit' : '.one .fit')].map(el => {
          const [low, high] = range(el.dataset.word, width)
          return { el, cap: clamp(vh * (many ? 0.085 : 0.145), low, high), least: width / high }
        })
        s.caps = s.lines.reduce((sum, l) => sum + l.cap, 0)
        s.tall = s.caps + GAP * Math.max(0, s.lines.length - 1)
        s.b = s.meta ? Math.round(s.meta.offsetTop + s.meta.offsetHeight + ABOVE + s.tall * LINE + BELOW) : 0 // whole pixels, or a line of the sheet below shines through
      }
      if (cover) sheets[N].b = sheets[N - 1].b
      for (const s of sheets) s.h = vh - s.b
      head = many ? Math.round(vh * 0.31) : 0
      pin.style.setProperty('--head', head + 'px')
      for (const s of sheets) s.el.style.setProperty('--h', s.h.toFixed(2) + 'px')
      const mean = sheets.reduce((sum, s) => sum + s.h, 0) / sheets.length
      step = Math.round(mean - head)
      was = null
    },
    /** `top`: where on the page the pinned screen takes hold. The first sheet comes in over whatever is behind it. */
    from(top) { start = top },
    stops: time => sheets.slice(0, N).map((s, k) => ({ id: s.id, y: start + step * (k + 1), time })),
    frame(y) {
      if (y > start - vh * 5) { const k = Math.round((y - start) / step) - 1; if (k !== near) { near = k; for (const d of [0, 1, 2, -1]) ready(k + d) } }
      let u = clamp((y - start) / step - 1, -1, sheets.length - 1)
      if (Math.abs(u - Math.round(u)) * step < 1.5) u = Math.round(u) // the browser rounds scroll positions; at rest everything has to sit exactly
      if (u === was) return
      was = u
      for (let k = 0; k < sheets.length; k++) place(k, u)
      // the ink of the top bar changes when the edge of a board passes underneath it
      const i = Math.floor(u), f = u - i, at = 34 / (head || vh), a = sheets[i]?.ink ?? ['dark', 'dark'], b = sheets[i + 1]?.ink ?? a
      pin.style.setProperty('--nav', `${(f > (head ? at : 1 - at) ? b : a)[0]} ${(f > at ? b : a).at(-1)}`)
    },
    /** True once a sheet covers the whole screen, so that nothing behind it has to be drawn. */
    covers: y => y >= start + step - 1,
  }
}
