// How a page of drawings comes and goes.
// Out of the deck, or the index: the title that was clicked is the upper edge of the page, and pulls it up behind it. Closing lets it down again.
// On to the next building: the boards of the deck once more. The left one goes up, the right one goes down, and the title crosses over,
// from the foot of one page to the head of the next.
import { setLine } from '../arch/line.js'
import { clamp, easeIO, lerp } from '../gl/engine.js'
import { glide } from '../scroll/steps.js'
import { fitAll } from '../ui/type.js'
import { setWord } from '../ui/word.js'

const TIME = 1 // seconds from one building to the next, the same as between two sheets of the deck
const SPLIT = 0.44 // where the boards are cut, as in the deck
const CAP = 0.711 // height of a capital, in em

const shift = (el, y) => { el.style.transform = `translate3d(0, ${y.toFixed(2)}px, 0)` }
/** The lines of a title that show (one on wide screens, several on phones), and how tall their letters are. */
const linesOf = el => [...el.querySelectorAll('.fit')].filter(f => f.offsetParent).map(el => ({ el, cap: parseFloat(getComputedStyle(el).fontSize) * CAP }))
const topOf = el => el.getBoundingClientRect().top

/* ---------- up out of the deck, and back down ---------- */

export function createRise(root, id) {
  const head = root.querySelector('.dt-head'), title = head.querySelector('.dt-title'), rest = [...root.querySelectorAll('.dt-grid, .dt-next')]
  let width = 0, lines = [], pad = 0, now = null
  root.firstElementChild.style.cssText = 'opacity:1;transition:none' // the shell hides a page while it grows; this one is there from the start

  /** What the page grows out of, or goes back to: the band of a sheet, a line of the index, or else just the place the shell has in mind. */
  function source(clip) {
    const top = parseFloat(clip.split('(')[1])
    const el = [document.querySelector(`.sheet[data-work="${id}"] .sp`), document.querySelector(`.wall-list a[href="#/${id}"]`)]
      .find(el => el && Math.abs(topOf(el) - top) < 60) // a line of the index may still be growing under the pointer
    const from = el ? linesOf(el) : []
    if (from.length !== lines.length) return { top, clip, pad, caps: lines.map(l => l.cap) }
    const r = el.getBoundingClientRect(), meta = el.querySelector('.sp-meta')
    return {
      top: r.top, pad: topOf(from[0].el) - r.top, caps: from.map(l => l.cap),
      clip: `inset(${r.top}px ${root.clientWidth - r.right}px ${innerHeight - r.bottom}px ${r.left}px)`,
      meta: meta && { el: meta.cloneNode(true), top: topOf(meta) - r.top },
    }
  }
  function begin(a) {
    if (now) tidy()
    const keys = a.effect.getKeyframes(), opens = !/^inset\(0px( 0px)*( round 0px)?\)$/.test(keys[0].clipPath)
    const src = source(keys[opens ? 0 : 1].clipPath), full = 'inset(0px 0px 0px 0px)'
    a.effect.setKeyframes((opens ? [src.clip, full] : [full, src.clip]).map(clipPath => ({ clipPath }))) // a sheet of paper has square corners
    if (src.meta) { src.meta.el.classList.add('dt-meta'); src.meta.el.style.top = src.meta.top + 'px'; head.append(src.meta.el) }
    // Closed from further down, where the title is out of sight: only the band comes back, from above, over whatever is there.
    const low = title.getBoundingClientRect().bottom, band = !opens && low < 20
    now = { a, opens, src, band: band && low - topOf(head) + 24, scroll: root.scrollTop }
    if (band) head.style.clipPath = `inset(0 0 ${head.offsetHeight - now.band}px)`
  }
  function tidy() {
    now.src.meta?.el.remove(); now = null
    for (const el of [head, ...rest]) el.style.transform = ''
    head.style.paddingTop = head.style.clipPath = ''
    for (const l of lines) setLine(l.el, width, l.cap)
  }
  return {
    measure({ vw, gut }) { width = vw - gut * 2; lines = linesOf(head); pad = parseFloat(getComputedStyle(head).paddingTop) },
    frame() {
      const a = root.classList.contains('is-growing') && root.getAnimations()[0]
      if (!a) return now && tidy()
      if (now?.a !== a) begin(a)
      const p = a.effect.getComputedTiming().progress ?? 0, k = now.opens ? p : 1 - p // 0: a band in the deck, 1: a page
      const { src, band, scroll } = now, edge = src.top * (1 - k), moved = root.scrollTop - scroll
      head.style.paddingTop = lerp(src.pad, pad, k).toFixed(2) + 'px'
      lines.forEach((l, i) => setLine(l.el, width, lerp(src.caps[i], l.cap, k))) // in a low window the two words of a line in the index stand apart
      if (src.meta) src.meta.el.style.opacity = clamp(1 - k * 5)
      shift(head, band ? edge + root.scrollTop - band * easeIO(clamp((k - 0.35) / 0.65)) : edge + root.scrollTop - scroll * k)
      for (const el of rest) shift(el, band ? edge + moved : edge + scroll * (1 - k) + moved)
    },
  }
}

/* ---------- on to the next one ---------- */

let carried = null // the boards that have just arrived: they stay on top until the page itself has its pictures

/** `next`: id of the next building; `print(id)`: its page as HTML; `warm(id)`: fetch what it shows first; `arrive(id, typed)`: turn to it for good. */
export function createTurn(root, { next, print, warm, arrive }) {
  const inner = root.firstElementChild, link = root.querySelector('.dt-next')
  let size = null, run = null, asked = false

  function begin() {
    const { vw, vh, gut } = size, r = link.getBoundingClientRect(), split = Math.round(vw * SPLIT)
    // what is on the screen now
    const old = document.createElement('div')
    for (const el of root.querySelectorAll('.dt-head, .dt-pic')) {
      const q = el.getBoundingClientRect()
      if (q.bottom < 0 || q.top > vh) continue
      const copy = el.cloneNode(true)
      copy.style.cssText += `;position:absolute;margin:0;left:${q.left}px;top:${q.top}px;width:${q.width}px`
      old.append(copy)
    }
    // what will be: the first screen of the next page
    const page = document.createElement('div')
    page.innerHTML = print(next)
    page.querySelector('.dt-next').remove()
    for (const row of [...page.querySelectorAll('.dt-row')].slice(3)) row.remove()
    page.className = 'turn-page'; page.style.cssText = link.style.cssText
    for (const img of page.querySelectorAll('img')) { img.loading = 'eager'; img.decoding = 'sync' }

    const el = document.createElement('div')
    el.className = 'turn'; el.ariaHidden = 'true'
    const rails = [[0, split, r.top], [split, vw - split, -vh]].map(([x, w, at]) => {
      const win = document.createElement('div'), rail = document.createElement('div'), next = page.cloneNode(true)
      win.style.cssText = `left:${x}px;width:${w}px`; rail.style.cssText = `left:${-x}px;width:${vw}px`; next.style.top = at + 'px'
      rail.append(old.cloneNode(true), next); win.append(rail); el.append(win)
      return rail
    })
    const band = link.cloneNode(true)
    band.removeAttribute('href'); band.className = 'turn-band'; band.style.height = r.height + 'px'
    el.append(band)
    for (const n of el.querySelectorAll('[data-nav]')) n.removeAttribute('data-nav')
    if (band.dataset.nav) delete band.dataset.nav
    inner.append(el)
    fitAll(el, size)

    const title = band.querySelector('.dt-title'), head = rails[0].querySelector('.turn-page .dt-title'), here = linesOf(link), there = linesOf(head)
    const at = [topOf(here[0].el) - r.top, topOf(there[0].el) - topOf(rails[0].querySelector('.turn-page'))]
    run = {
      el, rails, band, title, word: band.firstElementChild, top: r.top, tall: [r.height, at[1] + head.offsetHeight + 12], at, width: vw - gut * 2, vh,
      lines: linesOf(title).map((l, i) => ({ el: l.el, caps: [here[i].cap, there[i].cap] })), ink: [root.querySelector('.dt-head').dataset.nav, link.dataset.nav],
      go: glide(0, 1, TIME),
    }
    root.classList.add('is-turning')
    place(0)
  }

  function place(u) {
    const { rails, band, title, word, top, tall, at, lines, width, vh, ink } = run
    shift(rails[0], -top * u); shift(rails[1], vh * u)
    shift(band, top * (1 - u)); band.style.height = lerp(...tall, u).toFixed(2) + 'px'
    title.style.top = lerp(...at, u).toFixed(2) + 'px'
    word.style.opacity = clamp(1 - u * 5)
    for (const l of lines) setWord(l.el, width, lerp(...l.caps, u))
    // the two halves of the top bar take the ink of whatever has come up, or down, behind them
    const nav = `${ink[top * (1 - u) < 34 ? 1 : 0]} ${ink[vh * u > 34 ? 1 : 0]}`
    for (const s of root.querySelectorAll('[data-nav]')) s.style.setProperty('--nav', nav)
  }

  /** Forwards, or back to where it came from. */
  function turn(goal) {
    if (!run || run.go.to === goal) return
    run.go = glide(run.go.now, goal, TIME * Math.sqrt(Math.max(0.1, Math.abs(goal - run.go.now))), run.go.v)
  }
  function drop() {
    run.el.remove(); run = null
    root.classList.remove('is-turning')
    for (const s of root.querySelectorAll('[data-nav]')) s.style.removeProperty('--nav')
  }

  /* While it moves, whatever is asked for next either agrees with it or turns it round. */
  let finger = null
  const events = {
    click(e) {
      if (run && !e.target.closest('.sub-bar')) { e.preventDefault(); return }
      if (e.target.closest('.dt-next') !== link || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
      e.preventDefault(); e.stopPropagation(); begin(); run.typed = !e.detail
    },
    wheel(e) { if (run) { e.preventDefault(); e.stopPropagation(); if (Math.abs(e.deltaY) > 3) turn(e.deltaY > 0 ? 1 : 0) } },
    touchstart(e) { if (run) { e.stopPropagation(); finger = e.touches[0].clientY } },
    touchmove(e) { if (run) { e.stopPropagation(); if (e.cancelable) e.preventDefault(); const d = finger - e.touches[0].clientY; if (Math.abs(d) > 10) turn(d > 0 ? 1 : 0) } },
    keydown(e) {
      const dir = { ArrowUp: 0, PageUp: 0, Escape: 0, ArrowDown: 1, PageDown: 1, Space: 1 }[e.code]
      if (run && dir !== undefined) { e.preventDefault(); e.stopPropagation(); turn(dir) }
    },
    cancel(e) { if (run) { e.preventDefault(); e.stopPropagation(); turn(0) } },
  }
  for (const [name, on] of Object.entries(events)) root.addEventListener(name, on, { capture: true, passive: false })

  // The page this one has been turned to: the boards make way as soon as the pictures below them can be drawn.
  if (carried) {
    const el = carried, pics = [...root.querySelectorAll('.dt-row')].slice(0, 2).flatMap(r => [...r.querySelectorAll('img')])
    carried = null
    inner.append(el)
    for (const i of pics) { i.loading = 'eager'; i.decoding = 'sync' }
    Promise.race([Promise.allSettled(pics.map(i => i.decode())), new Promise(done => setTimeout(done, 400))]).then(() => requestAnimationFrame(() => requestAnimationFrame(() => el.remove())))
  }

  return {
    measure(s) { size = s; if (run) { const u = run.go.to; drop(); if (u) go() } },
    frame(y, dt) {
      if (!asked && y > root.scrollHeight - size.vh * 3.5) { asked = true; warm(next) }
      if (!run) return
      if (root.classList.contains('is-growing')) { drop(); return } // closed on the way
      const over = run.go.step(dt)
      place(run.go.now)
      if (over) run.go.to ? go() : drop()
    },
    destroy() {
      for (const [name, on] of Object.entries(events)) root.removeEventListener(name, on, { capture: true })
      root.classList.remove('is-turning')
    },
  }
  function go() { const { el = null, typed } = run ?? {}; carried = el; run = null; arrive(next, typed) }
}
