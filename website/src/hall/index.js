// The exhibition's part of the home page, as behaviour: which card is up, what the pointer is on, when to open a project.
import { get } from '../content/index.js'
import { WORKS, nameOf } from '../content/works.js'
import { calm } from '../gl/engine.js'
import { insist } from '../lib/keep.js'
import { createInk } from '../ui/ink.js'
import { createTag } from '../ui/tag.js'
import { range, setWord } from '../ui/word.js'
import { DOWN, compose } from './flight.js'
import { STOPS, TRACK } from './layout.js'

/** The ink of the top bar while the camera moves: light on the sky and on the cut, dark under the pale ceilings upstairs, and downstairs the ink that goes with the room. On an upright screen the bar lies on a band in the room's colour. */
const inkAt = (u, upright) => {
  const { room } = STOPS[Math.round(u)]
  if (u < 0.6 || (!upright && u > DOWN + 0.2 && u < DOWN + 0.88)) return 'light'
  return (room.up && !upright) || parseInt(room.i.slice(1, 3), 16) < 128 ? 'dark' : 'light'
}

/** How fast the line is, in KB a second, as far as the larger files can tell that are here already: what they weigh, by the time in which any of them was on its way. */
function line() {
  let kb = 0, time = 0, end = 0
  for (const { transferSize: size, startTime, responseEnd } of performance.getEntriesByType('resource')) if (size > 5e4) { kb += size / 1000; time += Math.max(0, responseEnd - Math.max(end, startTime)) / 1000; end = Math.max(end, responseEnd) }
  return kb ? kb / time : Infinity
}

/** `site`: { engine, steps, sub, lang(), only? }. Without 3D there is no exhibition, only the drawings that come after it. */
export function createHall(site) {
  const { engine, steps, sub } = site
  const section = document.querySelector('.hall')
  if (!engine) return null
  const band = section.querySelector('.hall-band'), big = section.querySelector('.hall-word'), [one, ...two] = big.querySelectorAll('.fit'), hero = section.querySelector('.hero-copy'), tag = createTag(section), ink = createInk(section)
  const blocks = [...section.querySelectorAll('[data-stop]')].map(el => ({ el, i: STOPS.findIndex(s => s.id === el.dataset.stop), id: el.querySelector('a')?.hash.slice(2), on: null }))
  section.style.setProperty('--long', TRACK.total)

  const sizes = {}
  const page = {
    only: site.only, diving: false, away: true, // `away`: none of it is in the picture
    /** The room the words of a stop take from the picture, in px; for the whole building, how it is composed: flight.js. */
    card: id => sizes[id],
    /** At which stop the page is, or is going to be. */
    at: () => Math.max(0, STOPS.findIndex(s => s.id === steps.at)),
    go: id => steps.go(id),
    open: id => sub.open(id),
    onHover(room, any) {
      section.classList.toggle('is-pointing', any)
      tag.say(room ? (room.n ? nameOf(WORKS[room.n - 1]) : get('sandbox.name', site.lang())) : '')
    },
    /** The model of a room did not come, or has come after all. */
    missing: (room, on) => section.querySelector(`[data-stop="hall-${room.id}"]`).classList.toggle('is-bare', on),
  }
  const stage = engine.add({ section, canvas: section.querySelector('.gl'), build: async ctx => (await insist(() => import('./scene.js'))).buildHall(page)(ctx), preload: 4, lit: true }) // the rooms are far down the page: what draws them comes later

  // It takes a moment to make. So that happens while the visitor looks at something and the page stands still, and not when the camera is already on its way here.
  // First everything in the first picture has to be there. On a slow line the exhibition waits until the visitor has set off as well: whoever only looks in does not pay for it.
  let quiet = navigator.connection?.saveData ? -Infinity : 0, seen = 0, slow = null
  function prepare(y, dt) {
    const ready = engine.stages.some(s => s.view) && !engine.stages.some(s => s.loading || s.view?.busy)
    if (ready) slow ??= line() < 600
    quiet = y === seen && ready && !(slow && y < vh / 2) ? quiet + dt : Math.min(quiet, 0); seen = y
    if (quiet > 2) engine.ensure(stage)
  }

  let top = 0, vh = 1, u = -1, away = null, fast = false, upright = false, way = 0, far = 0
  return {
    /** The card a project page grows out of, and shrinks back into. */
    card: id => blocks.find(b => b.on && b.id === id)?.el ?? null,
    /** The camera leans in while a project page opens. */
    dive(on) { page.diving = on; ink.again() },
    measure(size) {
      vh = size.vh; top = section.getBoundingClientRect().top + scrollY; u = -1; ink.again()
      // On an upright screen the giant word stands in two lines. The page sets it, and the camera puts the building in front of its feet: both by the same sum.
      const view = { w: size.vw, h: vh, portrait: upright = size.vw / vh < 0.85 }, lines = view.portrait ? two : [one], width = size.vw - size.gut * 2, gap = view.portrait ? size.vw * 0.022 : 0
      const most = lines.map(l => range(l.dataset.word, width)[1]), full = most.reduce((a, b) => a + b) + gap * (lines.length - 1)
      band.style.setProperty('--high', document.querySelector('.nav').offsetHeight + 'px')
      big.classList.toggle('in-two', view.portrait); big.style.marginTop = ''
      const made = compose(view, big.offsetTop, vh - hero.offsetTop, full), share = (made.tall - gap * (lines.length - 1)) / (full - gap * (lines.length - 1))
      lines.forEach((l, i) => { setWord(l, width, most[i] * share); l.style.marginTop = i ? gap + 'px' : '' })
      big.style.marginTop = made.drop + 'px'; big.classList.add('is-set')
      for (const el of section.querySelectorAll('.card')) sizes[el.dataset.stop] = [el.offsetWidth + size.gut, el.offsetHeight + 26]
      sizes.arch = [made.k, made.ground]
    },
    stops: () => STOPS.map((s, i) => ({ id: s.id, y: top + TRACK.at[i] * vh, time: s.time })),
    frame(y, dt) {
      if (!stage.view && !stage.loading) prepare(y, dt)
      const at = TRACK.read((y - top) / (TRACK.total * vh)).u, now = calm ? Math.round(at) : at, step = Math.abs(now - u), out = page.away = y < top - vh * 0.06 || y > top + (TRACK.total + 0.06) * vh
      const was = fast
      fast = step < 1 && step / Math.max(dt, 0.004) > 1.7 // on the way to somewhere further off: no card comes up for what it only passes
      ink.frame(step < 0.004, u > 0.9 && !out && !upright, dt)
      if (now === u && !was && out === away) return
      // Which way the camera goes, and how far it has come that way. A finger on the screen trembles, so going back is a turn only after a fiftieth of the way.
      if (u < 0) far = now
      if (!way || (now - far) * way > 0 || Math.abs(now - far) > 0.02) { way = Math.sign(now - far); far = now }
      u = now; away = out
      big.classList.toggle('is-gone', u > 0.9)
      section.dataset.nav = stage.view || upright ? inkAt(u, upright) : 'light' // on the way, or while there is only the blue page; at rest ui/ink.js looks at the picture itself
      band.classList.toggle('on', upright && u > 0.6); if (u > 0.6) band.style.backgroundColor = STOPS[Math.round(u)].room.c
      for (const b of blocks) {
        const on = !fast && !out && Math.abs(far - b.i) < (!b.i ? 0.07 : (far - b.i) * way > 0 ? 0.03 : upright ? 0.3 : 0.14) // a card goes at once and comes late, for the robot passes behind it; on an upright screen it lies below the floor and hides nothing
        if (on === b.on) continue
        b.on = on; b.el.classList.toggle('on', on)
        if (!on && b.el.contains(document.activeElement) && steps.at !== b.el.dataset.stop) document.activeElement.blur() // the camera has gone on, and the focus stays behind
        if (on && b.id) sub.warm(b.id)
      }
    },
  }
}
