// A project page opens on top of the home page. It grows out of the card, sheet or line that was clicked, in the project's colour,
// and shrinks back into it. The address bar keeps up, so every project can be linked to, and back, forward and a reload lead to where things were.
import Lenis from 'lenis'
import { calm } from '../gl/engine.js'
import { get } from '../content/index.js'
import { WORKS, nameOf } from '../content/works.js'
import { fit, plain, t } from '../lib/html.js'
import { langButton } from '../lib/frame.js'
import { insist, keeper } from '../lib/keep.js'
import { after, project } from '../projects.js'
import { blocks, find, hold } from '../scroll/anchor.js'
import { createBar } from '../ui/bar.js'
import { createExhibits } from '../ui/exhibit.js'
import { announce, lang, setLang } from '../ui/lang.js'
import { fitAll } from '../ui/type.js'

/*
 * A project page is a module whose default export is
 *   { html(id)          the page as a string (printing helpers in lib/html.js are already set to the right language)
 *     colors(id)        → { bg, fg }; not needed for the six 3D projects, theirs are in projects.js
 *     stages            { name: build } for every `<section class="stage" data-stage="name">` in the html
 *     warm(id)          optional: start loading models, called while the camera rests at the project
 *     mount(root, site) optional: → { measure(size), frame(y, dt), lang(), destroy() } }
 */
const PAGES = {
  relief: () => import('./relief.js'),
  rushmore: () => import('./rushmore.js'),
  viewer: () => import('./viewer.js'),
  keycap: () => import('./keycap.js'),
  keychain: () => import('./keychain.js'),
  graffiti: () => import('./graffiti.js'),
  sandbox: () => import('./sandbox.js'),
  ...Object.fromEntries(WORKS.map(w => [w.id, () => import('./drawings.js')])),
}
const work = id => WORKS.find(w => w.id === id)
const nameIn = id => plain(work(id) ? nameOf(work(id)) : get(id + '.name', lang()))
/** The first words of the page, as its description. */
const about = id => (work(id) ? work(id).text[lang() === 'en' ? 1 : 0] : get(id + '.lead', lang()))

/** What opens when the script of a page does not arrive: its name, and what to do. */
const LOST = {
  colors: id => work(id) && { bg: work(id).c, fg: work(id).i },
  html: id => `<section class="soon" data-nav="${parseInt((project(id) ?? { fg: work(id)?.i ?? '#120806' }).fg.slice(1, 3), 16) > 128 ? 'light' : 'dark'}"><div class="soon-copy">${work(id) ? `<h2>${nameIn(id)}</h2>` : t(id + '.name', 'h2')}${t('lost', 'p')}</div></section>`,
}

const OPEN = { duration: 760, easing: 'cubic-bezier(.62, 0, .1, 1)', fill: 'both' }
const SHUT = { duration: 560, easing: 'cubic-bezier(.5, 0, .1, 1)', fill: 'both' }
const FULL = 'inset(0px 0px 0px 0px round 0px)'
const clip = r => `inset(${r.top}px ${innerWidth - r.right}px ${innerHeight - r.bottom}px ${r.left}px round 14px)`
const pause = ms => new Promise(done => setTimeout(done, ms))
/** What a page is made of, as far as reading goes (scroll/anchor.js). */
const READS = '.stage, .tech-top, .tech-body, .tech-list > h3, .fix, .dt-head, .dt-pic, .dt-next, .sub-next'

/** `site`: { engine, steps, size(), card(id) → element, dive(on), goTo(place) } */
export function createSub(box, site) {
  const { engine, steps } = site
  let now = null // { id, page, live, stages, lenis, bar, words, y, vh, marks }
  let busy = Promise.resolve(), clicked = null, going = false
  const keep = keeper()
  const load = id => keep(id, () => insist(() => PAGES[id]().then(m => m.default), 2, 700))
  const wanted = () => { const id = location.hash.startsWith('#/') ? location.hash.slice(2) : ''; return PAGES[id] ? id : null }

  /* ---------- the history ---------- */

  const note = more => {
    history.scrollRestoration = 'manual' // we do that ourselves. Safari wants to hear it again for every entry
    history.replaceState({ ...history.state, ...more }, '')
  }
  /** Notes in this entry of the history how far down things are. */
  const sign = () => note(box.open ? { read: box.scrollTop } : { home: steps.place })
  /** The home page goes to where it was when this page was opened first. Returns whether it had to move. */
  function behind() {
    const was = history.state?.home, here = steps.place
    if (!was) note({ home: here })
    if (!was || !here || (was.at === here.at && Math.abs(was.past - here.past) < 2)) return false
    site.goTo(was)
    return true
  }

  /* ---------- a page ---------- */

  /** The shape a page grows out of: what was clicked, else the project's card, else a line at the bottom edge. */
  function shape(id) {
    const el = clicked?.isConnected ? clicked : site.card(id), r = el?.getBoundingClientRect()
    if (r && r.width && r.bottom > 0 && r.top < innerHeight && (el === clicked || el.classList.contains('on'))) return r
    return { left: 0, right: innerWidth, top: innerHeight - 1, bottom: innerHeight }
  }
  const next = id => {
    const p = project(id) && after(id)
    return p ? `<a class="sub-next" href="#/${p.id}" style="--bg:${p.bg};--fg:${p.fg}" data-nav="dark">${t('next')}${fit(p.word === '20°' ? 'VIEWER' : p.word, 'data-cap="0.3"')}</a>` : ''
  }
  const label = id => { box.setAttribute('aria-label', nameIn(id)); announce(`${nameIn(id)} | Talon`, about(id)) }

  function build(id, page) {
    const { bg, fg } = project(id) ?? page.colors?.(id) ?? { bg: '#fff', fg: '#120806' }
    box.style.setProperty('--bg', bg); box.style.setProperty('--fg', fg)
    box.innerHTML = `<div class="sub-in"><div class="sub-bar" data-mark="dark" data-menu="dark"><button class="sub-close" type="button">${t('close')}</button>${langButton()}</div>${page.html(id)}${next(id)}</div>`
    setLang(lang(), box); label(id)
  }
  function wire(id, page) {
    const stages = Object.entries(page.stages ?? {}).flatMap(([name, make]) => [...box.querySelectorAll(`[data-stage="${name}"]`)]
      .map(section => engine?.add({ section, canvas: section.querySelector('canvas.gl'), build: make(), root: box, preload: 4 }))).filter(Boolean)
    const live = page.mount?.(box, site) ?? {}
    const lenis = calm ? null : new Lenis({ wrapper: box, content: box.firstElementChild, lerp: 0.12 })
    now = { id, page, live, stages, lenis, bar: createBar(box.querySelector('.sub-bar'), box), words: createExhibits(box, box), y: 0, vh: 1, marks: null }
    measure()
  }
  function unwire() {
    if (!now) return
    now.stages.forEach(s => engine.remove(s)); now.live.destroy?.(); now.lenis?.destroy(); now = null
  }
  function scrollTo(y) { now.y = y; if (now.lenis) now.lenis.scrollTo(y, { immediate: true, force: true }); else box.scrollTop = y }
  /** Reads the layout again. Whatever was being read stays where it is on the screen. */
  function measure() {
    if (!now) return
    const size = site.size(), held = now.marks && hold(now.marks, now.y, now.vh)
    fitAll(box, size); now.words.measure(size); now.live.measure?.(size); engine?.measure()
    now.marks = blocks([...box.querySelectorAll(READS)], box.scrollTop - box.getBoundingClientRect().top); now.vh = size.vh
    const y = find(held, now.marks, now.vh)
    if (y !== null && Math.abs(y - now.y) > 1) { now.lenis?.resize(); scrollTo(y) }
  }

  /* ---------- opening and closing ---------- */

  async function show(id) {
    const page = await load(id).catch(err => { console.error('[page]', id, err); return LOST })
    if (wanted() !== id) return
    const over = box.open, read = history.state?.read ?? 0
    if (behind() && !over) await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))) // the card has to be up before a page can grow out of it
    const from = shape(id)
    unwire(); build(id, page)
    if (!over) { box.showModal(); box.classList.add('is-growing'); steps.hold(true); site.dive(true) }
    box.scrollTop = 0
    box.focus({ preventScroll: true }) // or the browser picks "Close", and the space bar shuts the page instead of scrolling it
    wire(id, page)
    if (read) { now.lenis?.resize(); scrollTo(read) }
    if (!over && !calm) await box.animate([{ clipPath: clip(from) }, { clipPath: FULL }], OPEN).finished.catch(() => {})
    box.getAnimations().forEach(a => a.cancel())
    box.classList.remove('is-growing')
  }
  /** The page shrinks to where it came from, and is gone. */
  async function shut() {
    const id = now?.id
    box.classList.add('is-growing'); site.dive(false)
    if (!calm) await box.animate([{ clipPath: FULL }, { clipPath: clip(shape(id)) }], SHUT).finished.catch(() => {})
    unwire(); box.close(); box.innerHTML = ''
    box.getAnimations().forEach(a => a.cancel()); box.classList.remove('is-growing')
    announce()
    clicked = null; steps.hold(false); settle(id)
  }
  /** Closing hands the focus back to the link the page was opened with. If the home page has moved on since, it goes to the link that is there now. */
  function settle(id) {
    const on = a => { const r = a.getBoundingClientRect(); return r.width > 0 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth && !a.closest('.card:not(.on)') && getComputedStyle(a).visibility === 'visible' }
    const a = document.activeElement, links = [...document.querySelectorAll(`main a[href="#/${id}"]`)]
    if (links.includes(a) && on(a)) return
    const to = links.find(on)
    if (to) to.focus({ preventScroll: true }); else a?.blur()
  }
  const run = what => (busy = busy.then(what).catch(err => console.error('[page]', err)))
  const sync = () => run(async () => {
    const id = wanted()
    if (id === (now?.id ?? null)) return
    if (id) await show(id); else if (box.open) await shut()
  })

  /** From one 3D project to the next: back to the desk, along with the camera, and into the next page. */
  async function travel(id) {
    if (going) return // the second click of a double click
    going = true
    history.pushState(null, '', '#/' + id)
    await run(async () => {
      await shut()
      await steps.go(id)
      await pause(calm ? 0 : 260)
      if (wanted() !== id) return
      // Whoever turns round on the way stays at the desk. (Without 3D there is no way to go, only the page.)
      if (steps.stops.some(s => s.id === id) && (steps.at !== id || steps.moving)) history.replaceState(null, '', location.pathname + location.search)
      else await show(id)
    })
    going = false
  }
  const leave = () => { if (!wanted()) return; sign(); history.pushState(null, '', location.pathname + location.search); sync() }

  document.addEventListener('click', e => {
    const a = e.target.closest?.('a[href^="#/"]')
    if (!a) return
    if (box.open) sign()
    if (!box.contains(a)) clicked = a.closest('.card, .sp, .wall-list a') ?? a
  }, true)
  box.addEventListener('click', e => {
    if (e.target.closest('.sub-close')) leave()
    const a = e.target.closest('.sub-next')
    if (a && project(a.hash.slice(2))) { e.preventDefault(); travel(a.hash.slice(2)) }
  })
  box.addEventListener('cancel', e => { e.preventDefault(); leave() })
  addEventListener('hashchange', sync)
  addEventListener('popstate', sync)

  return {
    sync, measure, sign,
    open(id) { clicked = null; if (wanted() !== id) location.hash = '#/' + id; else sync() },
    /** The camera rests at this project: fetch its page and models, so that opening it does not wait. If that fails, opening it tries again. */
    warm(id) { load(id).then(p => p.warm?.(id)).catch(() => {}) },
    lang() { if (!now) return; now.live.lang?.(); label(now.id); measure() },
    get id() { return now?.id ?? null },
    get isOpen() { return box.open },
    /** Covers the whole screen, so the home page behind it can rest. */
    get covers() { return box.open && !box.classList.contains('is-growing') },
    frame(time, dt) {
      if (!now) return null
      now.lenis?.raf(time)
      const y = now.y = now.lenis?.isScrolling === 'smooth' ? now.lenis.animatedScroll : box.scrollTop
      now.words.frame(y); now.live.frame?.(y, dt); now.bar()
      return y
    },
  }
}
