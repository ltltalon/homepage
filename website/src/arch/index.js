// The drawings, as behaviour: the index, the sandbox as number 0, the deck of sheets.
import { calm, span } from '../gl/engine.js'
import { insist } from '../lib/keep.js'
import { createExhibits } from '../ui/exhibit.js'
import { fitAll } from '../ui/type.js'
import { createDeck } from './deck.js'
import { createWall } from './wall.js'

const LONG = 2.2 // screens of scroll from the model to the plan

/** `site`: { engine, steps, sub } */
export function createArch({ engine, steps, sub }) {
  const index = document.querySelector('.wall'), arch = document.querySelector('.arch'), box = arch.querySelector('.ex-sandbox'), sheets = arch.querySelector('.deck')
  const cover = document.querySelector('.ab-photo')
  const wall = createWall(index), words = createExhibits(arch)
  const deck = calm ? null : createDeck(sheets, cover)
  if (deck) { arch.classList.add('is-stacked'); if (cover) arch.classList.add('has-cover') }
  else for (const el of sheets.querySelectorAll('.sheet')) el.dataset.nav = el.dataset.ink // one below the other: each tells the top bar its own ink
  const stage = engine?.add({ section: box, canvas: box.querySelector('.gl'), build: async ctx => (await insist(() => import('../gl/sandbox.js'))).buildSandbox()(ctx) })
  const RUN = engine ? LONG : 0 // without 3D there is no way from one to the other
  let at = { index: 0, indexEnd: 0, box: 0, run: 1, vh: 1 }, rest = null
  // The drawings of a building are fetched as soon as its title is pointed at, or its sheet has come to rest.
  index.addEventListener('pointerover', e => { const a = e.target.closest('a[href^="#/"]'); if (a) sub.warm(a.hash.slice(2)) })

  return {
    measure(size) {
      const { vh } = size, run = vh * RUN, top = el => el.getBoundingClientRect().top + scrollY
      wall.measure(vh)
      if (deck) {
        deck.measure(size)
        // The plan stays pinned until the first sheet has closed over it.
        box.style.height = vh + run + deck.step + 'px'
        sheets.style.height = deck.length + 'px'; sheets.style.marginTop = -(vh + deck.step) + 'px'
      }
      fitAll(sheets, size); words.measure(size)
      at = { index: top(index), indexEnd: top(index) + Math.max(0, index.offsetHeight - vh), box: top(box), run: deck ? run : box.offsetHeight - vh, vh }
      words.list[0].height = vh + at.run
      deck?.from(at.box + at.run)
    },
    stops: () => [
      { id: 'index', y: at.index, end: at.indexEnd, time: 1.4 },
      { id: 'sandbox', y: at.box + at.run * 0.06, time: 1.1 },
      ...(engine ? [{ id: 'sandbox-plan', y: at.box + at.run, time: 1.6 }] : []),
      ...(deck ? deck.stops(1) : [...sheets.querySelectorAll('.sheet')].map(el => ({ id: el.dataset.work, y: el.getBoundingClientRect().top + scrollY, time: 1 }))),
    ],
    frame(y, dt) {
      words.frame(y); deck?.frame(y)
      if (!steps.moving && steps.at !== rest) { rest = steps.at; if (sheets.querySelector(`[data-work="${rest}"]`)) sub.warm(rest) }
      // the robot comes in over the second half of the way from the exhibition, and is off again before the sandbox is there
      if (y > at.index - at.vh && y < at.box) wall.frame(dt, calm ? 1 : span(y, at.index - at.vh * 0.6, at.index) * (1 - span(y, at.indexEnd, at.indexEnd + (at.box - at.indexEnd) * 0.6)), steps.moving)
      if (stage && deck) { stage.height = at.vh + at.run; stage.top = deck.covers(y) ? 1e9 : at.box }
    },
  }
}
