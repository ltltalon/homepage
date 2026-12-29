// Puts the parts of the home page together: one engine, one scroll, one loop.
import './styles/noto.css'
import './styles/base.css'
import './styles/desk.css'
import './styles/opening.css'
import './styles/work.css'
import './styles/hall.css'
import './styles/cards.css'
import './styles/arch.css'
import './styles/about.css'
import './styles/sub.css'
import './styles/tech.css'
import Lenis from 'lenis'
import { calm, createEngine } from './gl/engine.js'
import { onward } from './lib/onward.js'
import { LOW, PHONE, is } from './lib/screen.js'
import { blocks } from './scroll/anchor.js'
import { createSteps } from './scroll/steps.js'
import { createSub } from './sub/shell.js'
import { createBar } from './ui/bar.js'
import { lang, remember, saved, setLang } from './ui/lang.js'
import { forget } from './ui/word.js'
import { createWork } from './work/index.js'

const $ = s => document.querySelector(s)

/** `parts`: { desk, hall, arch, about }, each the module of a part, or missing. `only`: names of the pieces on the desk, or of the rooms in the exhibition, to load; all of them if left out. */
export function start({ desk, hall, arch, about }, { only } = {}) {
  const engine = createEngine(), steps = createSteps({ calm, onTurn: follow })
  const lenis = calm ? null : new Lenis({ lerp: 0.12, virtualScroll: d => !(d.event.type === 'wheel' && steps.wheel(d.event)) })
  steps.use(lenis)
  steps.onPage = () => engine?.letGo()

  const nav = $('.nav')
  // On a phone the browser's own bar comes and goes while the page scrolls. The page is laid out for the height that is always there, or it would jump each time.
  const tall = document.createElement('div'); tall.className = 'tall'; document.body.append(tall)
  const size = () => ({ vw: document.documentElement.clientWidth, vh: tall.offsetHeight, gut: parseFloat(getComputedStyle(nav).paddingLeft), phone: is(PHONE), low: is(LOW) })
  let table = null, shows = null, rooms = null
  const site = {
    engine, steps, lenis, lang, size, only,
    card: id => shows?.card(id) ?? table?.card(id) ?? rooms?.card(id) ?? null, dive: on => { table?.dive(on); shows?.dive(on); rooms?.dive(on) },
    /** The home page is somewhere else at once, while a project page covers it. */
    goTo({ at, past = 0 }) { steps.go(at, { instant: true, past }); for (const p of parts) p.frame(steps.y, 0) },
  }
  const sub = site.sub = createSub($('dialog.sub'), site)
  table = desk?.createDesk(site) ?? null; shows = createWork(site); rooms = hall?.createHall(site) ?? null
  const parts = [table, shows, rooms, arch?.createArch(site), about?.createAbout(site)].filter(Boolean)

  let was = null, sent = !engine || !!navigator.connection?.saveData
  function measure() {
    const s = was = size()
    for (const p of parts) p.measure(s)
    engine?.measure()
    lenis?.resize() // by itself it only looks a quarter of a second later, and would not go further down than before
    steps.set(parts.flatMap(p => p.stops()), blocks([...document.querySelectorAll('.wall-list li, .ab-photo, .ab-lead, .ab-row li, .ab-mail, .end')], scrollY), s.vh)
    sub.measure()
  }

  /* ---------- links and language ---------- */

  const PLACES = { top: 'intro', work: 'desk', ...(!rooms && { arch: 'index' }) }, stopOf = name => steps.stops.find(s => s.id === (PLACES[name] ?? name))?.id
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]')
    if (!a || a.hash.startsWith('#/')) return
    e.preventDefault()
    const name = a.hash.slice(1), id = stopOf(name), to = document.getElementById(name === 'work' ? 'top' : name === 'arch' && !rooms ? 'index' : name)
    if (id) steps.go(id, { time: calm ? undefined : 1.6 }); else to?.scrollIntoView()
    if (!e.detail && to && name !== 'top') { to.tabIndex = -1; to.focus({ preventScroll: true }) } // with the keyboard, the next Tab goes on from there
  })
  // What gets the focus comes into the picture: the camera flies to the card, the deck turns to the sheet. The browser has jumped there already, so the page first goes back to where it was.
  const here = { y: 0, at: null }
  $('main').addEventListener('focusin', e => {
    const at = e.target.matches(':focus-visible') && e.target.closest('[data-at]')?.dataset.at.split(' '), s = at && steps.stops.find(s => s.id === stopOf(at[0]))
    if (!s || at.includes(here.at) || (at.includes(steps.at) && (s.end > s.y || s === steps.stops.at(-1)))) return // where the page scrolls freely, the browser has found the right place
    if (!steps.moving) scrollTo(0, here.y)
    steps.go(s.id)
  })
  // And it does not stay behind when the page moves on, or Enter would open what is no longer there; nor on a card that Tab had asked for, when the camera turned back half way. With the arrow keys it goes along, else it is let go.
  function follow(id, keys) {
    shows?.turn(id)
    const el = document.activeElement, from = $('main').contains(el) && el.closest('[data-at], [data-stop]'), names = e => (e.dataset.at ?? e.dataset.stop).split(' ')
    if (!from || names(from).includes(id)) return
    const to = keys && $(`[data-at~="${id}"], [data-stop="${id}"]`), links = to ? to.querySelectorAll('a') : []
    if (!to) return el.blur()
    if (links.length !== 1) to.tabIndex = -1 // a part of the page the next Tab goes on from
    ;(links.length === 1 ? links[0] : to).focus({ preventScroll: true })
  }
  document.addEventListener('click', e => {
    if (!e.target.closest('.lang')) return
    const l = lang() === 'en' ? 'zh' : 'en'
    setLang(l); remember(l); measure(); sub.lang()
  })

  // A picture that did not arrive is asked for again, after 1.5, 4.5 and 13.5 seconds. Its place stays empty meanwhile, and closes if it never comes.
  document.addEventListener('error', e => {
    const i = e.target
    if (i.tagName !== 'IMG') return
    const n = i.dataset.missing = +(i.dataset.missing ?? -1) + 1
    if (n < 3) setTimeout(() => { if (i.isConnected) i.src = i.src }, 1500 * 3 ** n)
  }, true)
  document.addEventListener('load', e => { delete e.target.dataset?.missing }, true)

  setLang(saved())
  document.documentElement.classList.add('is-live')
  let dense = devicePixelRatio
  addEventListener('resize', () => { const s = size(); if (s.vw !== was.vw || s.vh !== was.vh || devicePixelRatio !== dense) { dense = devicePixelRatio; measure() } })
  document.fonts.ready.then(() => { forget(); measure() })
  measure()

  // Back where the visitor was, after a reload. Or at the address: a project opens at once, with the desk behind it already in the right place.
  const home = history.state?.home, id = stopOf(location.hash.replace(/^#\/?/, ''))
  if (home) steps.go(home.at, { instant: true, past: home.past }); else if (id) steps.go(id, { instant: true })
  sub.sync()

  const bar = createBar(nav, $('main'))
  let last = performance.now(), seen = 0, still = 0
  const began = last
  requestAnimationFrame(function tick(now) {
    requestAnimationFrame(tick) // first of all, so that a fault in one part does not stop the page for good
    const dt = Math.min(0.1, (now - last) / 1000); last = now
    lenis?.raf(now)
    const home = here.y = steps.frame(dt), top = sub.frame(now, dt); here.at = steps.at
    if (!sub.covers) { for (const p of parts) p.frame(home, dt); bar() }
    // Once things have come to rest, the place is noted for a reload. A phone may throw the page away in the background, without a word.
    if (Math.abs((top ?? home) - seen) > 0.5) { seen = top ?? home; still = 0 } else if (still < 0.3 && (still += dt) >= 0.3 && !steps.moving) sub.sign()
    if (!sent && !sub.isOpen && steps.stops.findIndex(s => s.id === steps.at) > 1 && engine.stages.some(s => s.view)) { sent = true; onward(site) } // at the third stop somebody is on the way down, and not only having a look
    engine?.frame((now - began) / 1000, dt, { home: sub.covers ? null : home, top })
  })
  return Object.assign(site, { measure, parts })
}
