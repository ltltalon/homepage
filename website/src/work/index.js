// The six projects between the room and the exhibition, as behaviour: where they stop, what their stages are told, and which of those are made ready or put to rest.
import { calm, clamp } from '../gl/engine.js'
import { idle } from '../gl/turns.js'
import { createDeck } from './deck.js'
import { SHOWS, staged } from './stage.js'

const INK = { keycap: 'light', graffiti: 'light' } // of the top bar; the other screens are pale
const NEAR = [1.4, 3.2], FAR = [2.6, 3.6] // screens: how far behind and ahead of the visitor a stage is made ready, and where it is given up again

/** `site`: { engine, steps, sub }. Without 3D there is nothing here: then the room is printed as six cards. */
export function createWork({ engine, steps, sub }) {
  const section = document.querySelector('.works')
  if (!engine || !section) return null
  const pin = section.firstElementChild, plain = document.createElement('div')
  const screens = [...pin.children].map(el => ({ id: el.dataset.work, el, ...SHOWS[el.dataset.work], link: el.querySelector('.cap-r'), now: { d: 9, t: 0, fresh: true, pull: 0, dive: 0, x: 0, y: 0, turn: 0, own: 1, get under() { return sub.isOpen } } })), N = screens.length
  plain.className = 'work work-plain'; pin.append(plain)
  const deck = createDeck(screens, plain)
  for (const s of screens) {
    s.stage = engine.add({ section: s.el, canvas: s.el.querySelector('.gl'), build: staged(s.id, s.now, () => deck.word(s)) })
    s.stage.off = s.stage.asleep = true; s.stage.state.show = s.now
    fingers(s)
  }

  /** Straight up or down a finger turns the page, wherever it began. What it takes sideways, or after resting on it for a moment, it keeps. `own`: 1 the finger may take things, -1 it turns the page, 0 not known yet. */
  function fingers({ el, stage, now }) {
    let from = null
    el.addEventListener('pointerdown', e => { if (e.isPrimary) from = e; now.own = +(e.pointerType === 'mouse' || !e.isPrimary) }, true) // two fingers never turn it
    el.addEventListener('pointermove', e => {
      if (now.own || !from || !e.isPrimary) return
      const dx = Math.abs(e.clientX - from.clientX), dy = Math.abs(e.clientY - from.clientY)
      if (Math.hypot(dx, dy) >= 7) now.own = dx >= dy || e.timeStamp - from.timeStamp > 250 ? 1 : -1
    }, true)
    el.addEventListener('touchmove', e => { if (now.own > 0 && stage.view?.holds?.()) e.stopPropagation() }, { passive: true })
  }

  let top = 0, vh = 1, more = 0, way = 1, diving = false, rest = null
  /** Which screen is there, and how far on the way to the next. The browser rounds scroll positions, and at rest everything has to sit exactly. */
  function place(y) {
    const v = (y - top) / vh, u = clamp(v > N - 1 ? Math.max(N - 1, v - more / vh) : v, -1, N), n = Math.round(u)
    return Math.abs(u - n) * vh < 1.5 ? n : calm ? clamp(n, 0, N - 1) : u
  }

  /**
   * Makes the stages ready that come next, one after the other, and gives up those far away.
   * Each of them stops the page for a moment. That happens while it stands still and the show is over, and only what the very next gesture will need does not wait.
   */
  function prepare(u) {
    if (!idle() || screens.some(s => s.stage.loading)) return
    const busy = steps.moving || screens.some(s => !s.now.d && s.now.t < s.over), far = s => (screens.indexOf(s) - u) * way, late = s => Math.abs(far(s) - 0.3)
    const gone = !busy && screens.find(s => s.stage.view && (far(s) < -FAR[0] || far(s) > FAR[1]))
    if (gone) { engine.rest(gone.stage); gone.warm = null; return }
    const s = screens.filter(s => s.warm !== true && !s.stage.failed && (busy ? late(s) < 0.8 : far(s) > -NEAR[0] && far(s) < NEAR[1])).sort((a, b) => late(a) - late(b))[0]
    if (!s) return
    if (!s.stage.view) return void engine.ensure(s.stage)
    s.now.t = 99; s.warm ??= engine.warm(s.stage) // as it is when the show is over: then everything is in the picture
    if (s.warm.next().done) s.warm = true
    s.now.t = 0; s.now.fresh = true
  }

  return {
    /** What a project page grows out of, and shrinks back into. */
    card: id => (steps.at?.startsWith('work-') ? screens.find(s => s.id === id)?.link : null),
    /** A project page opens: its stage goes to the first picture of that page. When it closes, the show begins again. */
    dive(on) { diving = on; if (!on) for (const s of screens) s.now.t = 0 },
    /** The page sets out for another stop. */
    turn(id) {
      const k = screens.findIndex(s => 'work-' + s.id === id), { y } = steps.stops.find(s => s.id === id)
      way = y < steps.y ? -1 : 1
      deck.turn(place(steps.y), k >= 0 ? k : y < top ? -1 : N)
    },
    measure(size) {
      vh = size.vh; more = plain.offsetHeight - vh + 2 // when a phone's own bar has gone, the screen is that much higher. The exhibition waits below it, or it would look in under the last project
      section.style.height = (N + 1) * vh + more + 'px'
      top = Math.ceil(section.getBoundingClientRect().top + scrollY); deck.measure(size) // Safari stops at whole pixels only, and a hair too early the page shows above the first screen
    },
    stops: () => screens.map((s, k) => ({ id: 'work-' + s.id, y: top + k * vh, time: k ? 1.1 : 2 })),
    frame(y, dt) {
      const pull = deck.frame(place(y), dt), under = deck.at(34)
      for (const s of screens) {
        const { now, stage } = s, seen = Math.abs(now.d) < 1
        stage.off = !seen; stage.top = y; stage.height = vh
        now.pull = pull; now.dive = clamp(now.dive + (diving && !now.d ? dt : -dt) / 0.5)
        s.link.classList.toggle('on', !now.d)
        if (!seen) { now.t = 0; now.fresh = true; if (!stage.asleep) engine.sleep(stage); continue }
        if (stage.view) s.warm = true
        if (calm) now.t = 99; else if (stage.view && (now.t || Math.abs(now.d) < 0.2)) now.t += dt
      }
      prepare((y - top) / vh)
      if (!steps.moving && steps.at !== rest) {
        rest = steps.at
        if (rest?.startsWith('work-')) { sub.warm(rest.slice(5)); for (const s of engine.stages) if (s.view && !s.root && (s.top >= y + vh || s.top + s.height <= y)) engine.sleep(s) } // the room and the exhibition are the largest there are
      }
      pin.style.setProperty('--nav', INK[under?.id] ?? (under?.now ? 'dark' : 'light'))
    },
  }
}
