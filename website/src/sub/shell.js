// The project pages, on top of the home page. One lies open in the dialog, the next one waits behind it, and whatever leads from one to the other,
// or out of the home page and back, is one movement that follows the hand.
//
// Where things should be is what the address says. A click, the browser's Back and Forward, Esc and "Close" change the address and nothing else; `sync` sets off for it.
// So there is either rest, or one movement (`run`) between two places, each of them a page or the home page:
//
//   at rest   the address changes                                    → set off
//   moving    it names the place this comes from, or leads to        → turn round, or go on
//             it names a third place                                 → hurry to the nearer end, and set off again from there
//             the hand pushes back (wheel, finger, arrow keys, Esc)  → turn round, and once that has landed the address follows (`amend`)
//             the window or the language changes                     → be there at once
//   landing   the page that scrolls, the lock on the home page and its place, the focus, the title and the ink of the bar change here, all in one go
//
// While something moves nothing else is taken in, and what is left of the gesture, the key or the double click that set it off does nothing to the page it leads to.
import Lenis from 'lenis'
import { calm } from '../gl/engine.js'
import { get } from '../content/index.js'
import { WORKS, nameOf } from '../content/works.js'
import { fit, plain, t } from '../lib/html.js'
import { langButton } from '../lib/frame.js'
import { insist, keeper } from '../lib/keep.js'
import { after, project } from '../projects.js'
import { createWave, glide, upright } from '../scroll/steps.js'
import { announce, lang } from '../ui/lang.js'
import { createLeaf } from './leaf.js'
import { alike, atFoot, atHead, createCover, createGrow, createLift, createSheet, createSlide, createStay } from './move.js'

/*
 * A project page is a module whose default export is
 *   { html(id)                the page as a string (printing helpers in lib/html.js are already set to the right language)
 *     colors(id)              → { bg, fg }; not needed for the six 3D projects, theirs are in projects.js
 *     stages                  { name: build } for every `<section class="stage" data-stage="name">` in the html
 *     warm(id)                optional: start loading models and pictures
 *     mount(el, site, view)   optional: → { measure(size), frame(y, dt), lang(), destroy() }. `view`: the scroll of the page, see leaf.js
 *     moves                   optional: movements of its own, see move.js: `rise` out of its sheet or its line in the index, `hang` out of a card, `turn` to the next page }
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
const nextOf = id => (project(id) ? after(id).id : work(id) ? WORKS[(WORKS.indexOf(work(id)) + 1) % WORKS.length].id : null)

const colors = id => project(id) ?? (work(id) ? { bg: work(id).c, fg: work(id).i } : { bg: '#dcd6c8', fg: '#120806' })
const inkOn = id => (parseInt(colors(id).fg.slice(1, 3), 16) > 128 ? 'light' : 'dark')
const plainPage = more => id => `<section class="soon" data-nav="${inkOn(id)}"><div class="soon-copy">${work(id) ? `<h2>${nameIn(id)}</h2>` : t(id + '.name', 'h2')}${more}</div></section>`
/** What opens while the script of a page is still on its way: its first screen, as far as that is known here. */
const WAIT = {
  html: id => (project(id) ? `
<section class="stage ex ex-${id} is-waiting" data-nav="${inkOn(id)}"><div class="pin">
  <p class="word" lang="en" data-word="${project(id).word}" aria-hidden="true">${project(id).word}</p>
  <div class="cap"><div class="cap-l">${t(id + '.name', 'h2')}${t(id + '.lead', 'p')}</div></div>
</div></section>` : plainPage('')(id)),
}
/** What it says when that script does not arrive at all. */
const LOST = { html: id => plainPage(t('lost', 'p'))(id) }

const PART = /^(hall|work)-/ // the exhibition and the overview stop at the same projects as the desk and the deck, under names of their own
const KEYS = { ArrowDown: 1, PageDown: 1, Space: 1, ArrowUp: 0, PageUp: 0 }
const idOf = leaf => leaf?.id ?? null

/** `site`: { engine, steps, size(), card(id) → element, dive(on), goTo(place) } */
export function createSub(box, site) {
  const { engine, steps } = site
  box.innerHTML = `<div class="sub-all"><div class="sub-bar" data-mark="dark" data-menu="dark"><button class="sub-close" type="button">${t('close')}</button>${langButton()}</div><div class="sub-move" aria-hidden="true"></div></div>`
  const inner = box.firstElementChild, bar = inner.firstElementChild, layer = inner.lastElementChild
  // Pages are made ready while the dialog is still closed, and nothing in a closed dialog has a size: until then they lie here.
  const yard = document.createElement('div')
  yard.className = 'sub sub-yard'; yard.inert = true; yard.ariaHidden = 'true'; document.body.append(yard)

  let leaf = null // the page that is open
  let spare = null // another one, made ready and out of sight
  let run = null // the movement under way: { a, b, go, from, play, hand, kind }; `a` is where it is at 0 and `b` at 1, a page or null for the home page
  let lenis = null, clicked = null, landed = -1e9 // `clicked`: { el, id }, what the page was opened with
  const size = () => ({ ...site.size(), vw: (box.open ? box : yard).clientWidth })

  /* ---------- the scripts ---------- */

  const keep = keeper(), loaded = new Map()
  const load = id => keep(id, () => insist(() => PAGES[id]().then(m => m.default), 2, 700).then(page => (loaded.set(id, page), page)))
  /** The script of a page, and then the models and pictures it begins with. If that fails, opening it tries again. */
  const warm = id => load(id).then(p => p.warm?.(id)).catch(() => {})

  /* ---------- the history ---------- */

  const wanted = () => { const id = location.hash.startsWith('#/') ? location.hash.slice(2) : ''; return Object.hasOwn(PAGES, id) ? id : null }
  const note = more => {
    history.scrollRestoration = 'manual' // we do that ourselves. Safari wants to hear it again for every entry
    history.replaceState({ ...history.state, ...more }, '')
  }
  // Every entry has a number, so that it is known which of two lies further on. One made by an ordinary link has none yet.
  if (history.state?.n === undefined) note({ n: 0 })
  let n = history.state.n, home = n // of the entry we are in, and of the last one that was the home page
  function number() {
    if (history.state?.n === undefined) note({ n: n + 1 })
    return (n = history.state.n)
  }
  const push = hash => { sign(); history.pushState({ n: n + 1 }, '', hash); sync() }
  let amending = 0 // until when we wait for the browser to go back to the entry the hand has returned to
  function amend(to) {
    if (to === n) return
    amending = performance.now() + 600; history.go(to - n)
  }
  /** Notes in this entry of the history how far down things are. */
  function sign() { if (!run && !(performance.now() < amending)) note(leaf ? { read: Math.round(leaf.y) } : { home: steps.place }) }

  /* ---------- the home page behind ---------- */

  // It goes along: when the next project is opened, it is at the next project as well. That can wait until nothing moves any more.
  let behind = null, rest = 0, peek = 12 // where it still has to go; for how long nothing has moved; pictures of it to draw under cover, so that it is all there when it is needed
  function follow() {
    if (!behind) return
    const { at, past } = behind, here = steps.place
    behind = null
    if (here && here.at === at && Math.abs(here.past - (past ?? 0)) < 2) return
    site.goTo({ at, past }); peek = at.startsWith('work-') ? 40 : 12 // there the thing also has to turn to the first picture of the page
    for (const a of site.card(at.replace(PART, ''))?.getAnimations() ?? []) a.finish()
  }
  /** The place that goes with a page: the one noted in this entry, or where it was clicked, or else the stop of the project, if possible in the same part of the home page. */
  function placeOf(id) {
    const part = (behind?.at ?? steps.at)?.match(PART)?.[0] ?? '', names = clicked?.id !== id ? [part + id, id, 'hall-' + id] : steps.moving ? clicked.el.closest('[data-at]')?.dataset.at.split(' ') : null
    const at = names?.find(at => steps.stops.some(s => s.id === at)) // while the page moves, what was clicked may be on its way out of the picture: then it counts where that belongs, and not where the page is going
    return history.state?.home ?? (at ? { at, past: 0 } : steps.place)
  }

  /* ---------- the pages ---------- */

  function print(id, page = loaded.get(id) ?? WAIT) {
    const p = project(id) && after(id), made = createLeaf({ box, bar, site }, box.open ? inner : yard, {
      id, page, ...colors(id),
      foot: p ? `<a class="sub-next" href="#/${p.id}" style="--bg:${p.bg};--fg:${p.fg}" data-nav="dark">${t('next')}${fit(p.word === '20°' ? 'VIEWER' : p.word, 'data-cap="0.3"')}</a>` : '',
    })
    made.measure(size()); made.frame(0, 0)
    return made
  }
  const label = id => { box.setAttribute('aria-label', nameIn(id)); announce(`${nameIn(id)} | Talon`, about(id)) }

  // One page is made ready in advance: the next one, towards the end of this one, or the one whose card the pointer is on.
  const apart = !engine || engine.renderer.extensions.has('KHR_parallel_shader_compile') // else the browser stands still while a stage is built (Firefox), and that is only done when the stage is needed
  const blind = matchMedia('(hover: none)').matches // a finger gives no sign before it comes down: there the page of the card in the picture is made ready
  let wish = null, sought = null // the stop of the home page it was made ready at
  function prepare(id) {
    if (wish?.id === id || spare?.id === id || idOf(leaf) === id) return
    const w = wish = { id, ready: false }
    sought = steps.at
    warm(id).then(() => { w.ready = true })
  }
  function makeReady() {
    if (leaf && leaf.page !== WAIT && leaf.y > box.scrollHeight - box.clientHeight * 5.5) { const id = nextOf(leaf.id); if (id) prepare(id) }
    if (!wish?.ready || rest < 0.12) return
    if (spare?.id !== wish.id) { spare?.destroy(); spare = print(wish.id) } else { if (apart) spare.draw(); wish = null }
  }
  function drop() { spare?.destroy(); spare = wish = null }
  /** The page that was made ready, or a new one. */
  function take(id) {
    const got = spare
    wish = null // it is wanted now, or something else is
    if (got?.id !== id) return print(id)
    spare = null
    if (got.page !== WAIT || !loaded.has(id)) return got
    got.destroy(); return print(id)
  }
  function retire(old) {
    if (leaf && old?.off && old.id === nextOf(leaf.id)) { drop(); spare = old; old.hide() } else old?.destroy()
  }
  /** The script has arrived after its page was opened. */
  function fill() {
    const page = loaded.get(leaf.id)
    if (!page) return
    if (page === LOST) loaded.delete(leaf.id) // the next time it is asked for again
    const old = leaf, y = Math.max(leaf.y, leaf.goal) // the stand-in is too short to be scrolled that far
    leaf = print(leaf.id, page); leaf.n = old.n
    leaf.entry?.set(calm ? 0 : 1); leaf.entry?.to(0)
    old.destroy(); leaf.settle(y); scrollTo(y); leaf.frame(y, 0)
  }

  function scrollTo(y) {
    lenis?.resize()
    if (lenis) lenis.scrollTo(y, { immediate: true, force: true }); else box.scrollTop = y
    leaf.y = y
  }
  let stale = false
  function measure() {
    const now = size()
    if (run && ['vw', 'vh'].every(k => now[k] === run.size[k])) { stale = true; return } // a font has arrived: that can wait
    if (run) finish()
    drop(); stale = false
    if (!leaf) return
    const y = leaf.measure(size())
    if (Math.abs(y - leaf.y) > 1) scrollTo(y); else lenis?.resize()
  }

  /* ---------- setting off ---------- */

  /** Things are put where the address says, by a movement or at once. */
  function sync({ instant = false } = {}) {
    const id = wanted(), was = n, now = number()
    amending = 0
    if (!id) home = now
    if (run) {
      const end = [run.a, run.b].findIndex(p => idOf(p) === id)
      if (end >= 0) steer(end); else hurry()
      if (instant) finish()
      return
    }
    if (id === idOf(leaf)) { if (leaf && now !== was) leaf.n = now; return }
    setOff(id, calm || instant)
  }

  function setOff(id, instant) {
    const from = leaf, read = history.state?.read ?? 0
    if (id && !loaded.has(id)) load(id).then(() => warm(id), err => { console.error('[page]', id, err); loaded.set(id, LOST) })
    lenis?.stop(); wave.spend()
    if (!id) { // closing
      const to = history.state?.home
      follow()
      if (to) { behind = to; follow() } // the entry we go back to has a place of its own
      else note({ home: steps.place }) // and a new one gets it now: the page may be loaded again before all of this has landed
      if (instant) return land(null)
      return start({ kind: 'grow', a: null, b: from, from: 1, make: () => grow(from, source(from.id), false) })
    }
    if (!from) { // opening
      behind = placeOf(id); note({ home: behind })
      if (clicked?.id === id && behind.at !== steps.at) steps.go(behind.at) // it had set out for somewhere else, and comes back
      const card = !instant && behind.at === steps.place?.at ? source(id) : null, to = take(id)
      steps.hold(true); box.showModal(); inner.append(to.el); box.focus({ preventScroll: true })
      if (!calm) { lenis = new Lenis({ wrapper: box, content: inner, lerp: 0.12, virtualScroll: d => !d.event.defaultPrevented }); lenis.stop() }
      box.style.setProperty('--bg', colors(id).bg)
      to.n = n; to.goal = read; to.settle(read)
      if (box.clientWidth !== to.width) to.measure(size())
      box.scrollTop = read; to.frame(read, 0); to.bar()
      to.entry?.set(calm ? 0 : 1)
      if (instant) return land(to, read)
      return start({ kind: 'grow', a: null, b: to, from: 0, make: () => grow(to, card, true) })
    }
    // from page to page
    const to = take(id), later = n >= from.n, [a, b] = later ? [from, to] : [to, from]
    to.n = n; to.goal = read; note({ home: placeOf(id) })
    if (instant) return land(to, read)
    to.show(read); to.frame(to.y, 0)
    a.el.style.zIndex = 1; b.el.style.zIndex = 4
    if (later) to.entry?.set(1)
    start({ kind: 'turn', a, b, from: later ? 0 : 1, make: () => turn(a, b) })
  }
  function turn(a, b) {
    const s = { ...size(), vh: box.clientHeight }, ctx = { a, b, layer, bar, size: s }
    const pair = nextOf(a.id) === b.id && atFoot(a, b.id, s)
    if (pair && project(a.id) && atHead(b, s)) return createSheet(ctx)
    if (pair && work(a.id) && b.y < 2 && b.page.moves) return b.page.moves.turn(ctx)
    b.entry?.set(0)
    return createSlide({ ...ctx, roll: pair })
  }
  /** What a page grows out of, or shrinks back into: what was clicked, else the project's card, else its sheet in the deck or its line in the index. Only what can be seen counts. */
  function source(id) {
    const list = [clicked?.id === id && clicked.el.isConnected && clicked.el, site.card(id), steps.at === id && document.querySelector(`.sheet[data-work="${id}"] .sp`), steps.at === 'index' && document.querySelector(`.wall-list a[href="#/${id}"]`)]
    return list.find(el => {
      const r = el && el.getBoundingClientRect()
      return r && r.width && r.bottom > 0 && r.top < innerHeight && (!el.matches('.card, .cap-r') || el.classList.contains('on'))
    }) ?? null
  }
  function grow(page, card, opens) {
    const ctx = { box, leaf: page, layer, bar, size: { ...size(), vh: box.clientHeight }, card, opens }, screen = card?.closest('.work'), { rise, hang } = page.page.moves ?? {}
    if (screen) {
      const home = engine.stages.find(s => s.section === screen)
      return page.page !== WAIT && alike(page, home, ctx.size, opens) ? createStay({ ...ctx, home }) : createLift({ ...ctx, screen })
    }
    if (!card) return createLift(ctx)
    if (!card.matches('.card')) return rise ? rise(ctx) : createCover(ctx)
    if (page.y < 2 && hang) return hang(ctx)
    return project(page.id) && atHead(page, ctx.size) ? createGrow(ctx) : createCover(ctx)
  }

  /* ---------- on the way ---------- */

  /** `make` returns the movement. If it cannot, everything is where it belongs at once: a page that neither goes on nor closes would be the end of the visit. */
  function start({ make, kind, a, b, from }) {
    let play
    try { play = make() } catch (err) { console.error('[move]', err); layer.textContent = ''; return land(from ? a : b) }
    const time = play.time * (kind === 'grow' && from ? 0.72 : 1) // closing is quicker
    run = { kind, a, b, from, play, time, hand: false, size: size(), go: glide(from, 1 - from, time) }
    box.classList.add('is-moving'); grip(true); engine?.hush(!!from || !play.ready || !!b.first?.view)
    if (kind === 'grow') { box.classList.add('is-growing'); site.dive(!from); if (!from) b.pause(true, play.ready) }
    play.place(from)
  }
  /** Lets it run to one of its ends. `hand`: it was not the address that asked for it. */
  function steer(end, hand = false) {
    run.hand = hand
    if (run.go.to === end) return
    if (run.kind === 'grow') site.dive(!!end)
    const { now, v } = run.go
    run.go = glide(now, end, run.time * Math.sqrt(Math.max(0.12, Math.abs(end - now))), v)
  }
  function hurry() {
    const { now } = run.go
    run.hand = false; run.go = glide(now, Math.round(now), 0.16)
  }
  /** Be there at once. */
  function finish() { land(run.go.to ? run.b : run.a) }

  /* ---------- landing ---------- */

  function land(to, read = to?.y ?? 0) {
    const was = run, old = was ? (to === was.a ? was.b : was.a) : leaf, gone = idOf(old)
    was?.play.drop(!!to && to === was.b); run = null; engine?.hush(false)
    box.classList.remove('is-moving', 'is-growing')
    for (const p of [to, old]) if (p) p.el.style.zIndex = ''
    leaf = to; landed = performance.now(); rest = 0
    if (!was?.hasty) wave.spend()
    if (to) {
      retire(old)
      if (to.off) to.settle(read)
      to.pause(false); to.entry?.to(0)
      lenis?.start(); scrollTo(read); to.frame(read, 0); to.bar()
      box.style.setProperty('--bg', colors(to.id).bg); label(to.id)
      if (!bar.contains(document.activeElement)) box.focus({ preventScroll: true })
      if (to.id === wanted()) { behind = placeOf(to.id); note({ home: behind }); to.n = n }
      else if (!wanted() && !was?.hand) behind = placeOf(to.id) // "Close" on the way here: it goes on to the home page now, and that shows this project then
      if (gone && was?.kind !== 'grow') clicked = null
      steps.hold(true)
    } else {
      retire(old)
      lenis?.destroy(); lenis = null
      // The browser gives the focus back to the link the first page was opened with. The home page goes to whatever gets the focus, so it must not hear of that.
      const hide = e => e.stopPropagation()
      addEventListener('focusin', hide, true); box.close(); removeEventListener('focusin', hide, true)
      announce(); clicked = null; behind = null
      steps.hold(false); settle(gone)
    }
    if (!fingers) grip(false)
    if (stale) measure()
    if (idOf(leaf) !== wanted()) { if (was?.hand) amend(leaf ? leaf.n : home); else sync() }
  }
  /** Closing hands the focus back to the link the page was opened with. If the home page has moved on since, it goes to the link that is there now. */
  function settle(id) {
    const on = a => { const r = a.getBoundingClientRect(); return r.width > 0 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth && !(engine && a.closest(':is(.card, .work):not(.on)')) && getComputedStyle(a).visibility === 'visible' } // without 3D all cards are there, all the time
    const a = document.activeElement, links = [...document.querySelectorAll(`main a[href="#/${id}"]`)]
    if (links.includes(a) && on(a)) return
    const to = links.find(on)
    if (to) to.focus({ preventScroll: true }); else a?.blur()
  }

  /* ---------- the hand ---------- */

  /** Esc, or "Close": to the home page. */
  const leave = () => { if (wanted()) push(location.pathname + location.search) }

  /** Down goes on and up goes back, from page to page. While a page opens, down only means that nobody wants to wait. */
  const press = end => { if (run.kind === 'turn') steer(end, true); else if (end && run.go.to) run.hasty = true }
  const wave = createWave()
  box.addEventListener('wheel', e => {
    if (!upright(e)) { if (run && !e.ctrlKey) e.preventDefault(); return }
    wave.feel(e)
    if (run) {
      e.preventDefault()
      if (!wave.spent && wave.sum > 5) press(wave.dir > 0 ? 1 : 0)
    } else if (wave.spent) { if (wave.insists(false)) wave.spent = false; else e.preventDefault() }
  }, { capture: true, passive: false })

  let fingers = 0, down = null // how many there are, and where the first one came down, if something was moving by then
  const drag = e => {
    if (e.cancelable) e.preventDefault()
    const far = down === null ? 0 : down - e.touches[0].clientY
    if (run && Math.abs(far) > 10) press(far > 0 ? 1 : 0)
  }
  /** Only as long as it is needed: a page that listens to every touch scrolls less smoothly. */
  const grip = on => { if (on) box.addEventListener('touchmove', drag, { passive: false }); else box.removeEventListener('touchmove', drag) }
  box.addEventListener('touchstart', e => { fingers = e.touches.length; down = run ? e.touches[0].clientY : null }, { passive: true })
  for (const name of ['touchend', 'touchcancel']) box.addEventListener(name, e => { fingers = e.touches.length; if (!fingers && !run) grip(false) })

  const held = new Set() // keys that were down while something moved
  addEventListener('keyup', e => held.delete(e.code))
  addEventListener('keydown', e => {
    if (!box.open || e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return
    if (e.code === 'Escape') { // the browser would close the dialog without asking the second time
      e.preventDefault()
      if (!e.repeat) { if (!run) leave(); else if (idOf([run.a, run.b][run.go.to]) && run.go.to !== run.from) steer(run.from, true) }
      return
    }
    if (!run) { if (e.repeat && held.has(e.code)) e.preventDefault(); else held.delete(e.code); return }
    if (bar.contains(e.target) && !(e.code in KEYS && e.code !== 'Space')) return
    held.add(e.code)
    if (e.code in KEYS || e.code === 'Enter' || e.code === 'Tab') e.preventDefault()
    if (e.code in KEYS && !e.repeat) press(KEYS[e.code])
  })
  box.addEventListener('cancel', e => { e.preventDefault(); if (!run) leave() }) // the gesture for "back" on some phones
  box.addEventListener('close', () => { if (!box.open && (leaf || run)) { box.showModal(); if (!run) leave() } }) // and there are browsers that do not ask

  document.addEventListener('click', e => {
    const a = e.target.closest?.('a[href^="#/"]')
    if (!a || box.contains(a)) return
    sign()
    clicked = { el: a.closest('.card, .sp, .wall-list a, .cap-r') ?? a, id: a.hash.slice(2) }
  }, true)
  box.addEventListener('click', e => {
    if (bar.contains(e.target)) { if (e.target.closest('.sub-close')) leave(); return }
    const a = e.target.closest('a[href^="#/"]')
    // While it moves nothing is there to be clicked, and the second click of a double click was not meant for what has come up in the meantime.
    if (run || performance.now() < amending || (e.detail > 1 && performance.now() - landed < 500)) { e.preventDefault(); e.stopPropagation(); return }
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    e.preventDefault(); push(a.hash)
  }, true)
  // What the pointer is on is likely to be opened.
  const near = e => {
    if (box.open || !engine) return
    const id = e.target.closest?.('a[href^="#/"]')?.hash.slice(2) ?? e.target.closest?.('.card')?.querySelector('a')?.hash.slice(2) ?? (e.target.closest?.('.is-pointing') && steps.at)
    if (id && project(id)) prepare(id)
  }
  document.addEventListener('pointerover', near); document.addEventListener('focusin', near)

  addEventListener('hashchange', () => sync())
  addEventListener('popstate', e => sync({ instant: e.hasUAVisualTransition }))

  let begun = false
  return {
    sync() { const first = !begun; begun = true; sync({ instant: first }) },
    measure, sign, warm,
    open(id) { clicked = null; if (wanted() !== id) location.hash = '#/' + id; else sync() },
    lang() {
      if (run) finish()
      if (leaf) { leaf.lang(); label(leaf.id) }
      measure()
    },
    get id() { return idOf(leaf) ?? (run && idOf(run.b)) },
    get isOpen() { return box.open },
    /** Covers the whole screen, so the home page behind it can rest. */
    get covers() { return !!leaf && run?.kind !== 'grow' && !(peek && !run && rest > 0.4) },
    frame(time, dt) {
      if (run) {
        const { a, b, go, play } = run, over = go.step(dt)
        play.place(go.now)
        for (const p of [a, b]) p?.frame(p.y, dt)
        if (over) run.late = (run.late ?? 0) + dt
        if (over && (!go.to || !play.ready || run.hasty || run.late > 3 || play.ready(run.late))) land(go.to ? b : a)
        return (leaf ?? b).off ? null : (leaf ?? b).y
      }
      if (!leaf) {
        peek = 0; rest = steps.moving ? 0 : rest + dt
        if (blind && rest > 1.2 && project(steps.at)) prepare(steps.at)
        if (steps.at === sought) makeReady(); else if ((spare || wish) && rest > 1) drop() // the visitor has gone on
        return null
      }
      lenis?.raf(time)
      const y = lenis?.isScrolling === 'smooth' ? lenis.animatedScroll : box.scrollTop
      rest = Math.abs(y - leaf.y) > 0.5 ? 0 : rest + dt
      leaf.frame(y, dt); leaf.bar()
      if (leaf.page === WAIT) fill()
      if (rest > 0.5) follow()
      if (peek && rest > 0.4 && !engine?.stages.some(s => !s.root && s.loading)) peek--
      makeReady()
      return leaf.y
    },
  }
}
