// The first thing on the page that runs. The big word fills with white from the left while the room is on its way. When all of it is there, the floor plan is drawn and rises, and the picture of the room takes its place: so nothing else has to be done while that moves.
// It knows nothing of the rest, and there is no three in it. vite.config.js puts it into the page itself.
// The drawing is made in a worker, which is given this same text: so it moves on evenly while the page is busy building the room. The page takes over from here in index.js.
import { front } from '../desk/front.js'
import { fetched } from '../lib/fetched.js'
import { small } from '../lib/small.js'
import { forget, setWord } from '../ui/word.js'
import { play } from './play.js'

const $ = s => document.querySelector(s)

/** What has been fetched, for lib/keep.js, which puts a null where it has been faster. */
const files = {}
/** The models and pictures in the first view of the room. */
const FIRST = ['models/figure.glb', 'models/desk/wardrobe.glb', 'models/relief-far.webp', 'models/keychain-bag-far.glb', 'models/rushmore-far.glb', 'stickers/art-small.webp', 'stickers/cut.webp']
/**
 * Sends for them, and for the programs of the pieces (PIECES, from vite.config.js), as soon as the page's own program is here: earlier they would only take the line away from it, and it asks for them later, bit by bit.
 */
function send() {
  const program = $('script[type=module][src]'), main = program?.src, link = o => document.head.append(Object.assign(document.createElement('link'), { crossOrigin: 'anonymous', ...o }))
  const go = () => { watch.disconnect(); PIECES.forEach(href => link({ rel: 'modulepreload', href })); for (const path of FIRST.map(small)) if (!(path in files)) files[path] = fetched('./' + path) }
  const watch = new PerformanceObserver(list => { if (list.getEntries().some(e => e.name === main)) go() }); watch.observe({ type: 'resource', buffered: true })
  program?.addEventListener('error', () => self.opening?.end()) // it does not come: then the page is one of text, and the word is whole
}

/** The page comes in English. Somebody who has chosen Chinese before finds the words of the first screen in Chinese at once; ui/lang.js does the rest. ZH: { key: text }, from vite.config.js. */
function speak() {
  try { if (localStorage['talon.lang'] !== 'zh') return } catch { return }
  document.documentElement.lang = 'zh-CN'
  for (const key in ZH) for (const el of document.querySelectorAll(`[data-t="${key}"]`)) el.innerHTML = ZH[key]
  for (const b of document.querySelectorAll('.lang b')) b.classList.toggle('on', b.dataset.l === 'zh')
}

const LIMIT = 10 // seconds: nobody waits longer than this for the room
const ENOUGH = 7 // from here on what is still missing is not waited for any more
const PACE = 0.36, FULL = 0.25 // how much of the word fills in a second, and how long the last of it takes, once everything is there
const TOUCHED = 1.5 // and whoever touches the page has the picture this soon, or the page without it
const SIGNS = ['pointerdown', 'wheel', 'touchmove', 'keydown']

function open(text) {
  const home = history.state?.home, seen = (() => { try { return !!localStorage['talon.seen'] } catch { return false } })()
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !/^(#top)?$/.test(location.hash) || (home && home.at !== 'intro') || !self.WebGL2RenderingContext) return
  const root = document.documentElement, big = $('.desk-word'), word = big.firstElementChild, hero = $('.desk .hero-copy'), pin = $('.desk .pin'), gl = $('.desk .gl')
  root.classList.add('is-opening'); send()

  /* ---------- the big word: an outline that fills from the left ---------- */

  const full = document.createElement('span'), inner = document.createElement('span'), copy = word.cloneNode(true)
  full.className = 'full'; inner.append(copy); full.append(inner); big.append(full)
  /** The way of its edge: [how much is filled, when], from one point to the next. Two movements that cancel each other: so it goes on by itself, whatever the page is doing. */
  let way = [[0, 0]], moves = []
  const edge = (now = performance.now()) => { const i = way.findIndex(([, t]) => t > now); if (i < 1) return way.at(i)[0]; const [a, t] = way[i - 1], [b, u] = way[i]; return a + (b - a) * (now - t) / (u - t) }
  function glide(...steps) {
    const now = performance.now(); let t = now; way = [[edge(now), now], ...steps.map(([f, time]) => [f, t += time * 1000])]
    const frames = k => way.map(([f, u]) => ({ transform: `translateX(${(k * (1 - f) * 100).toFixed(2)}%)`, offset: (u - now) / (t - now) }))
    const was = moves; moves = [[full, -1], [inner, 1]].map(([el, k]) => el.animate(frames(k), { duration: t - now, fill: 'forwards' })); for (const m of was) m.cancel()
  }
  /** Evenly on to `f`, and from there slowly a little further: it never stands still. */
  const fill = f => { const from = edge(), more = Math.max(f, from); glide([more, Math.max(0.05, (more - from) / PACE)], [Math.min(0.97, more + 0.12), 3]) }

  /* ---------- the drawing ---------- */

  let canvas, tell = () => {}, view = null, p = 0, begins = null, begun = false, worker = null, late = 0, tried, drawn, url // `begins`: with which things it does, once it does
  const done = new Promise(ok => { drawn = ok }), trial = new Promise(ok => { tried = ok }), here = [], how = () => ({ view, brief: seen, trial: begun && !begins, go: begins })
  const free = () => { URL.revokeObjectURL(url); url = '' }, hear = what => { if (what === 'seen') { clearTimeout(late); free() } else if (what === 'tried') tried(); else drawn() }
  // the worker is called at once, while the page has nothing else to do; its canvas comes with the size of the word
  try {
    url = URL.createObjectURL(new Blob([text], { type: 'text/javascript' }))
    worker = new Worker(url); worker.onerror = () => { if (view) alone(); else { worker = null; free() } }
    worker.onmessage = e => hear(e.data)
  } catch {}
  function measure() {
    const w = root.clientWidth, h = pin.offsetHeight, gut = parseFloat(getComputedStyle($('.nav')).paddingLeft)
    setWord(word, w - gut * 2, h * 0.265); copy.style.cssText = word.style.cssText; big.classList.add('is-set')
    const at = front({ w, h, portrait: w / h < 0.85 }, [big.offsetTop + big.offsetHeight, h - hero.offsetTop])
    view = { ...at, w, h, px: Math.min(devicePixelRatio || 1, 2, Math.sqrt(4e6 / w / h)), words: w > 500 ? 11 : 7.5 }
    tell({ view })
  }
  const sheet = () => { canvas?.remove(); canvas = document.createElement('canvas'); canvas.className = 'lines'; canvas.style.opacity = begins ? 1 : 0; gl.before(canvas) }
  /** Without a worker it is drawn here. */
  const alone = () => { clearTimeout(late); worker?.terminate(); worker = null; free(); if (gone) return; sheet(); tell = play(canvas, how(), hear) }
  function start() {
    measure(); fill(p)
    sheet()
    try {
      const off = canvas.transferControlToOffscreen()
      worker.postMessage({ canvas: off, ...how() }, [off]); tell = news => worker.postMessage(news)
      late = setTimeout(alone, 1500) // no picture from there
    } catch { alone() }
  }
  // the size of the word depends on its font, which is asked for in the head of the page
  const font = document.fonts.load('1000 40px "RF Display"').catch(() => {})
  const ready = Promise.race([font, new Promise(ok => setTimeout(ok, 700))]).then(() => gone || start())
  /** Everything is there: the word fills up, and then the drawing begins. The trial is made only now: as long as the shaders of the room are being compiled, a stroke of a new kind would have to wait for them, and the whole screen with it. */
  async function begin() {
    if (begun) return
    begun = true; await ready; if (skipped || gone) return drawn()
    const last = seen ? FULL / 2 : FULL
    until = Math.max(until, spent + 5); glide([1, last]); tell({ trial: true }); await Promise.all([trial, new Promise(ok => setTimeout(ok, last * 1000))])
    if (skipped || gone) return drawn()
    begins = here; canvas.style.opacity = 1; tell({ go: here })
  }
  document.fonts.ready.then(() => { forget(); if (on && view) measure() })

  /* ---------- how long it may take ---------- */

  // All of this is up to nobody but this script: the page's own program may still be on its way, or never come.
  let on = true, gone = false, skipped = false, spent = 0, last = performance.now(), until = LIMIT, hurry, over
  const hurried = new Promise(ok => { hurry = ok }), ended = new Promise(ok => { over = ok })
  const skip = () => { if (skipped) return; skipped = true; until = Math.min(until, spent + TOUCHED); hurry(); if (begun) drawn() }
  for (const e of SIGNS) addEventListener(e, skip, { capture: true, passive: true })
  const clock = setInterval(() => {
    const now = performance.now(); if (!document.hidden) spent += Math.min(0.25, (now - last) / 1000) // a tab in the background is not waited for by anybody
    last = now; if (spent > ENOUGH) hurry(); if (spent > until) end()
  }, 100)

  /** Takes the drawing away, in `time` seconds. */
  function clear(time) {
    if (gone) return
    gone = true; clearTimeout(late); canvas?.animate([{ opacity: 0 }], { duration: time * 1000, fill: 'forwards' })
    setTimeout(() => { if (worker) worker.terminate(); else tell({ stop: true }); worker = null; tell = () => {}; if (url) free(); canvas?.remove() }, time * 1000 + 50)
  }
  /** It is over: the drawing goes, if it has not gone yet, and the word is a word again. The filled one was a hair wider, and goes softly. */
  function end(time = 0.3) {
    if (!on) return
    on = false; clearInterval(clock); for (const e of SIGNS) removeEventListener(e, skip, { capture: true })
    clear(time); root.classList.remove('is-opening'); try { localStorage['talon.seen'] = 1 } catch {}
    if (!root.classList.contains('is-live')) hero.classList.add('on') // the page's program is not here yet, which would show these words
    full.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, fill: 'forwards' }); setTimeout(() => full.remove(), 320)
    over()
  }

  self.opening = {
    brief: seen, drawn: done, files, skip, clear, end,
    /** Whether it is still going on, and a promise of its end. */
    get on() { return on }, ended,
    /** Somebody has had enough of it. */
    get skipped() { return skipped },
    /** Resolves when it is enough to have the room, whatever is still missing: for that reason, or because it has taken long already. */
    hurried,
    /** The layout has changed. */
    measure() { if (view) measure() },
    /** How much has been loaded, 0–1, and which thing is there now. */
    say(now, id) { if (id) here.push(id); if (now > p) { p = now; if (view && !begun) fill(p) } },
    begin,
    /** The picture is coming to light, in `time` seconds. */
    enter(time) { until = spent + time + 1; if (skipped) glide([1, time]) },
  }
}

if (typeof document === 'undefined') {
  let take = null
  self.onmessage = e => { if (e.data.canvas) take = play(e.data.canvas, e.data, what => postMessage(what)); else take?.(e.data) }
} else { speak(); try { open(document.currentScript.textContent) } catch { document.documentElement.classList.remove('is-opening') } }
