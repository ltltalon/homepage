// The desk's part of the home page, as behaviour: which card is up, what the pointer is on, when to open a project, and whether it is day or night.
import { get } from '../content/index.js'
import { calm } from '../gl/engine.js'
import { createOpening } from '../opening/index.js'
import { createInk } from '../ui/ink.js'
import { createTag } from '../ui/tag.js'
import { setWord } from '../ui/word.js'
import { BLINK, inside } from './flight.js'
import { createHours } from './hours.js'
import { OPENS, STOPS, TRACK } from './layout.js'
import { slim } from './room/plan.js'
import { createRoom } from './scene.js'
import { createPaper } from './paper.js'

/** `site`: { engine, steps, sub, lang(), only? } */
export function createDesk(site) {
  const { engine, steps, sub } = site
  const section = document.querySelector('.desk'), end = document.querySelector('.end')
  const big = section.querySelector('.desk-word'), word = big.querySelector('.fit'), tag = createTag(section), ink = createInk(section)
  const blocks = [...section.querySelectorAll('[data-stop]')].map(el => ({ el, i: STOPS.findIndex(s => s.id === el.dataset.stop), on: null }))
  const hours = createHours(), paper = createPaper(section, hours), button = section.querySelector('.hour')
  const card = id => section.querySelector(`.card[data-stop="${id}"]`), hero = section.querySelector('.hero-copy'), all = section.querySelector('.desk-all')
  section.style.setProperty('--long', TRACK.total)

  const sizes = {}
  const page = {
    only: site.only, diving: false, hours,
    /** The room the words of a stop take from the picture, in px: flight.js. */
    card: id => sizes[id],
    /** Where the page is, or is going. */
    at: () => steps.at,
    go: id => steps.go(id),
    open: id => sub.open(id),
    onHover(id, any, ending, lead, head) {
      section.classList.toggle('is-pointing', any)
      const to = !gone && (lead ?? OPENS[id])
      tag.say(to ? get(to + '.name', site.lang()) : '', lead ? head : 0)
    },
  }
  const room = createRoom(page)
  const stage = engine?.add({ section, canvas: section.querySelector('.gl'), build: room.top, lit: true })
  const opening = page.opening = createOpening(stage)
  if (!engine) section.dataset.solid = '' // a page of text passes under the bar, not through it
  if (end) {
    engine?.add({ section: end, canvas: end.querySelector('.gl'), build: room.end, lit: true })
    new IntersectionObserver(seen => end.classList.toggle('on', seen.at(-1).isIntersecting)).observe(end) // the names behind the room only run while somebody can see them
  }

  let top = 0, foot = 0, vh = 1, u = -1, fast = false, gone = false, late = false, dim = false
  button.addEventListener('click', e => { hours.press(); if (e.detail) button.blur() }) // the mouse gives the keys back to the page
  button.addEventListener('keydown', e => { // scroll/steps.js leaves a button all of its keys, and this one has no use for these
    const way = !calm && { ArrowDown: 1, PageDown: 1, ArrowUp: -1, PageUp: -1 }[e.code]
    if (way && steps.step(way, 0, true)) e.preventDefault()
  })
  return {
    room, hours,
    /** The card a project page grows out of, and shrinks back into. */
    card,
    /** The camera leans in while a project page opens. */
    dive(on) { page.diving = on; ink.again() },
    measure(size) {
      vh = size.vh; top = section.getBoundingClientRect().top + scrollY; foot = top + section.offsetHeight; u = -1; ink.again()
      setWord(word, size.vw - size.gut * 2, vh * 0.265); big.classList.add('is-set')
      for (const el of section.querySelectorAll('.card')) sizes[el.dataset.stop] = [el.offsetWidth + size.gut, el.offsetHeight + 26]
      sizes.intro = [big.offsetTop + big.offsetHeight, vh - hero.offsetTop]
      section.style.setProperty('--foot', sizes.intro[0] + 'px'); section.style.setProperty('--hero', hero.offsetTop + 'px')
      sizes.desk = size.low ? [all.offsetWidth + size.gut] : [0, all.offsetTop + all.offsetHeight]
      all.classList.toggle('on-blue', !size.low && slim(size.vw, vh))
      opening?.measure()
    },
    stops() {
      if (engine) return STOPS.map((s, i) => ({ id: s.id, y: top + TRACK.at[i] * vh, time: s.time })).filter((s, i) => !STOPS[i].pass)
      // without 3D this is a plain page: the opening, and the cards below it
      const cards = card(OPENS.relief).getBoundingClientRect().top + scrollY - 84
      return [{ id: 'intro', y: top }, { id: 'desk', y: cards, end: Math.max(cards, top + section.offsetHeight - vh) }]
    },
    frame(y, dt) {
      if (!engine) return
      const at = TRACK.read((y - top) / (TRACK.total * vh)).u, now = calm ? Math.round(at) : at, step = Math.abs(now - u), was = fast, left = gone
      fast = step < 1 && step / Math.max(dt, 0.004) > 1.7 // on the way to somewhere further off: no card comes up for what it only passes
      gone = y > top + (TRACK.total + 0.06) * vh // the room scrolls away; its last card would run into the bar
      opening?.at(now, gone)
      const going = hours.going; hours.step(dt)
      if (hours.night !== late) { late = hours.night; button.setAttribute('aria-pressed', late); ink.again() }
      paper.frame(y < foot - 1)
      ink.frame(step < 0.004 && !going && !stage.view?.state.turning, u > 0.9 && !gone, dt)
      const dark = section.dataset.hour === 'night', turned = dark !== dim; dim = dark
      if (now === u && !was && gone === left && !turned) return
      u = now
      big.classList.toggle('is-gone', u > BLINK) // behind his eyes there is only the room
      section.dataset.nav = stage.view && inside(u) && !dark ? 'dark' : 'light' // on the way, or while there is only the blue page; at rest ui/ink.js looks at the picture itself
      for (const b of blocks) {
        const on = !fast && !gone && Math.abs(u - b.i) < ([0.05, 0.16][b.i] ?? 0.34)
        if (on === b.on) continue
        b.on = on; b.el.classList.toggle('on', on)
        if (!on && b.el.contains(document.activeElement) && steps.at !== b.el.dataset.stop) document.activeElement.blur() // the camera has gone on, and the focus stays behind
        if (on && b.el.classList.contains('card')) sub.warm(b.el.dataset.stop)
      }
    },
  }
}
