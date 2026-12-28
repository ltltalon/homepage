// Six screens on one pinned screen. The next one comes up over the last like a board in a rail, and pushes its giant word against the ceiling:
// the letters get lower and wider until nothing is left of them, while those of the new word are let go and stretch.
// All of it follows from the scroll position alone, so it can be dragged, stopped and turned back at any point.
// The things in front have a weight. The old one sinks away behind the new board; the new one rides on it as on a spring: pressed down when the board sets off, a little too high when it stops.
import { calm, clamp, ease, lerp, span } from '../gl/engine.js'
import { range, setWord } from '../ui/word.js'

const GAP = 13 // px between the edge of a board and a word that touches it
const TALL = [0.56, 0.42] // how much of the screen a word takes, as far as its letters stretch, and on a phone held sideways: as on the project's page
const SPRING = 130, DAMP = 12 // what the things ride on

/** `screens`: [{ el, now, lead, low }], see stage.js. `plain`: a board in the colour of the page. */
export function createDeck(screens, plain) {
  const N = screens.length, blank = { el: plain }, boards = [...screens, blank]
  for (const s of screens) Object.assign(s, { word: s.el.querySelector('.word'), text: '', least: 1, most: 1, cap: 1, shift: 0, set: '' })
  let vw = 1, vh = 1, gut = 0, top = 0, tall = 1
  let off = 0, speed = 0, was = null // how far a thing is from its place on the board, in screens, how fast it moves, and where the deck was a moment ago
  /** On the way to somewhere further off the screens in between stay out of it: six colours in half a second would only flicker. `lo`, `hi`: the two it leads from and to; −1 is what comes before the first screen and N what follows the last, both are the plain page. Or `over`: one that comes up over whatever is there, because the way was changed half way. */
  let way = null

  /** `d`: how far a board is from its place. One that is out of sight stays there unseen, so that it can take the focus without the browser scrolling to it. */
  function show(s, d, over = false) {
    const on = Math.abs(d) < 1, edge = on ? Math.max(0, Math.round(d * vh * devicePixelRatio) / devicePixelRatio) : null // whole pixels, or the edge stays blurred when it stops
    if (on !== s.on) { s.on = on; s.el.classList.toggle('on', on) }
    if (edge !== s.edge) { s.edge = edge; s.el.style.transform = edge ? `translate3d(0, ${edge.toFixed(2)}px, 0)` : '' }
    if (over !== s.over) { s.over = over; s.el.style.zIndex = over ? 1 : '' }
  }

  /** Sets a word `s.cap` px tall and `s.shift` px lower. Below the lowest letters the font has, the rest is plain squeezing. */
  function type(s) {
    const text = s.word.dataset.word
    if (text !== s.text) { s.text = text; [s.least, s.most] = range(text, vw - gut * 2) }
    const cap = Math.min(s.cap, s.most), set = Math.max(cap, s.least), flat = cap / set, key = `${text} ${set.toFixed(1)} ${flat.toFixed(4)} ${s.shift.toFixed(2)}`
    if (key === s.set) return
    s.set = key; setWord(s.word, vw - gut * 2, set)
    s.word.style.transform = s.shift || flat < 1 ? `translateY(${s.shift.toFixed(2)}px) scaleY(${flat.toFixed(4)})` : ''
  }

  function place(s, d, over) {
    const { now, lead = 0, up = 0, turn = [-0.7, 0.5], low } = s, come = clamp(d), gone = clamp(-d)
    now.d = d
    show(s, s === screens[0] ? Math.min(d, 0) : d, over) // the first one lies still: the page itself brings it up
    if (Math.abs(d) >= 1) return
    const rest = Math.max(s.least, low ? lerp(tall, low[0] * vh, ease(span(now.t, low[1], low[2])) * (1 - ease(now.dive))) : tall)
    if (d < 0) { s.cap = clamp(vh * (1 - gone) - top - GAP, 0, rest); s.shift = 0 } else { s.cap = lerp(rest, s.least, ease(come)); s.shift = (GAP - top) * ease(come) }
    type(s)
    now.y = vh * (d < 0 ? 0.24 * gone * gone + off * (1 - gone) : off - lead * ease(come)) - (vw > vh ? up * vh * (1 - ease(now.dive)) : 0)
    now.turn = d < 0 ? turn[1] * gone * gone : turn[0] * come
  }

  function ride(u, dt) {
    const still = calm || was === null || Math.abs(u - was) > 0.5, board = still ? 0 : (was - u) / Math.max(dt, 1e-3), h = Math.min(dt, 0.05) / 4
    was = u
    if (still) off = speed = 0
    for (let i = 0; i < 4; i++) { speed += (-SPRING * off - DAMP * (speed - board)) * h; off += (speed - board) * h }
    if (!board && Math.abs(off) < 1e-4 && Math.abs(speed) < 1e-3) off = speed = 0
    return -board
  }

  return {
    /** The page sets out from `u` for screen `to`. */
    turn(u, to) {
      const still = !way && Math.abs(u - Math.round(u)) < 0.01, a = Math.round(u)
      if (calm || (way ? [way.lo, way.hi, way.over].includes(to) : Math.abs(to - u) < (still ? 1.5 : 2.5))) return
      way = still ? { from: u, lo: Math.min(a, to), hi: Math.max(a, to) } : { from: u, over: to }
    },
    measure(size) {
      ({ vw, vh, gut } = size); tall = vh * TALL[+size.low]; was = null
      for (const s of boards) { s.text = s.set = s.edge = s.on = undefined; if (s.word) top = s.word.offsetTop }
    },
    /** `u`: 0 is the first screen, 1 the second; −1 … 0 the first is coming up, N − 1 … N the last is being covered. Returns how fast it goes, in screens per second. */
    frame(u, dt) {
      const pull = ride(u, dt)
      if (way) {
        way.off ||= Math.abs(u - way.from) > 0.01
        if (way.off && [way.lo, way.hi, way.over].includes(u)) way = null
      }
      if (!way) { screens.forEach((s, k) => place(s, k - u)); show(blank, 9) }
      else if (way.over === undefined) {
        const f = span(u, Math.max(way.lo, 0), Math.min(way.hi, N - 1))
        screens.forEach((s, k) => place(s, k === way.lo ? -f : k === way.hi ? 1 - f : k < u ? -9 : 9))
        show(blank, way.hi === N && way.lo >= 0 ? 1 - f : 9)
      } else {
        const to = clamp(way.over, 0, N - 1), d = 1 - clamp((u - way.from) / (to - way.from || 1e-3))
        if (screens[way.over]) place(screens[way.over], d, true); else show(blank, d, true)
      }
      return pull
    },
    word: type,
    /** The board that is `y` px from the top, if there is one. */
    at: y => boards.reduce((best, s) => (s.on && s.edge <= y && (s.over || !best?.over) ? s : best), null),
  }
}
