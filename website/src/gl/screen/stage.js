// The four problems again, as large as the window; the small ones run on the monitor (index.js). The robot stays where it is.
// Each problem lies on the next one like a sheet of paper, and the strip at its foot is the edge: scrolling pulls it up over the whole picture,
// and below the strip it is already the next problem. One line, which can be moved, divides all of them into before and now.
import * as THREE from 'three'
import { calm, clamp } from '../engine.js'
import { get } from '../../content/index.js'
import { lang } from '../../ui/lang.js'
import { range, setWord, unset } from '../../ui/word.js'
import { breakWell } from '../../sub/lines.js'
import { buildCast } from './cast.js'
import { createLine } from './line.js'
import { FILES, fonts } from './page.js'
import { ASK, BEAT, FRAMES, FROZEN } from './robot.js'
import { band, film } from './strip.js'

const REACH = 0.35 // how far the robot reaches to either side, in heights
const FIRST = { tangents: 0.8, mips: 3.4, frame: (FRAMES - 1) * BEAT, matcap: 0 } // where the clock of a problem starts when it comes into view
const STILL = { tangents: ASK + 7, mips: 5, frame: 0, matcap: 0 } // the moment shown to those who want no motion
const BAR = 54 // the top bar
const CAPS = 0.711 // height of a capital, in em

export const buildCompare = () => async ({ renderer, env, stage }) => {
  const { section, canvas } = stage, $ = s => section.querySelector(s), all = (s, el = section) => [...el.querySelectorAll(s)]
  const [cast] = await Promise.all([buildCast({ renderer, env, canvas }), fonts(lang())])
  const line = createLine($, { calm, words: () => ['before', 'now'].map(w => get('viewer.screen.' + w, lang())) })
  const N = FILES.length, traces = $('.ba-trace'), bar = $('.ba-top'), sides = all('.ba-side'), sheets = all('.ba-one').map((el, i) => {
    const strip = el.querySelector('.ba-strip'); strip.style.zIndex = 5 + N - i // the edge of the upper sheet lies on the lower one
    return { id: FILES[i].id, low: el.querySelector('.ba-low'), high: el.querySelector('.ba-high'), say: el.querySelector('.ba-say'), word: el.querySelector('.ba-word'), code: el.querySelector('.ba-code'), strip, g: strip.getContext('2d'), clock: FIRST[FILES[i].id], lift: 0, cut: '', seen: false }
  })
  let W = 1, H = 1, S = 1, k = 1, dwell = 1, gut = 0, tall = 1, tint = [], spoken = '', traced = -1, nav = '', wide = true, low = false, solid = false
  const sizes = () => ({ k: (S * k) / 236, f: (low ? 12 : 15) * k, pad: gut * k, air: low ? 3.2 : wide ? 5 : 4, bars: [30, 20].find(n => W / n > 38) ?? 10 }) // in the strip

  /** Two numbers stand on either side of the robot. A conclusion belongs to the new side as a whole: in two lines if there is room for them above the program, else in one. On a phone each is one line above the robot. */
  function type() {
    const zh = spoken === 'zh', em = zh ? 0.94 : CAPS // Chinese letters reach further up and down than capitals
    breakWell(sheets.map(s => s.say))
    for (const s of sheets) {
      const spans = all('span', s.word), pair = s.word.classList.contains('is-pair'), below = [H - S, s.code.offsetHeight && s.code.offsetTop, pair && s.say.offsetTop].filter(Boolean)
      const room = wide ? Math.min(...below) - s.word.offsetTop - 28 : H, two = wide && !pair && room > H * 0.2, list = two || (wide && pair) ? spans : [s.word]
      s.word.classList.toggle('is-apart', wide && pair); s.word.classList.toggle('is-two', two)
      for (const el of [s.word, ...spans]) { unset(el); el.dataset.word = el.textContent.trim() }
      const free = wide ? W / 2 - tall * REACH - gut : W - gut * 2, fits = list.map(el => range(el.dataset.word, free)[1])
      const most = Math.min(H * (two ? 0.13 : wide ? 0.2 : 0.1), ((two ? (room - 14) / 2 : room) * CAPS) / em), cap = two && !zh ? most : Math.min(most, ...fits)
      for (const el of list) {
        const size = setWord(el, free, cap), k = cap / CAPS / size
        if (k < 1) { el.style.fontSize = (size * k).toFixed(1) + 'px'; el.style.marginInlineStart = (parseFloat(el.style.marginInlineStart) * k).toFixed(1) + 'px' } // too short to fill the room at this height
      }
    }
  }
  function resize(st) {
    W = st.w; H = st.h; low = st.low; S = sheets[0].strip.offsetHeight; k = canvas.width / W; spoken = lang(); gut = sheets[0].word.offsetLeft
    dwell = (section.offsetHeight - H * N) / N
    wide = getComputedStyle(section).getPropertyValue('--wide') === '1'; solid = bar.offsetHeight > 0
    let top = low ? 40 : 64, foot = H - S - (low ? 12 : 30); const code = Math.max(...sheets.map(s => s.code.offsetWidth))
    tall = Math.min(foot - top, code && wide ? (W / 2 - gut - code - 12) / REACH : 9999); top = foot - tall
    section.style.setProperty('--say', wide ? `${W / 2 - tall * REACH - gut - 8}px` : ''); type() // beside the robot
    if (!wide) { // between the giant line and the sentence
      top = Math.max(...sheets.map(s => s.word.offsetTop + s.word.offsetHeight)) + 6; foot = Math.min(...sheets.map(s => s.say.offsetTop)) - 14
      tall = Math.min(foot - top, (W - 24) / 2 / REACH); top = foot - tall
    }
    line.resize(W, H - S)
    const { k: q, f, pad } = sizes(), cell = film(W * k, S * k, q, f, pad); cast.resize({ w: W, h: H, mid: (top + foot) / 2, tall }, [cell.wide, cell.lane])
    traces.width = canvas.width; traces.height = canvas.height; traced = -1
    const base = $('.pin').getBoundingClientRect()
    tint = all('.duo, .ba-code span, .ba-trace').map(el => { const r = el.getBoundingClientRect(); return { el, x: r.left - base.left, y: r.top - base.top + r.height / 2, w: r.width, was: null } })
    for (const s of sheets) { s.strip.width = Math.round(W * k); s.strip.height = Math.round(S * k) }
    fonts(spoken)
  }

  /** Everything is drawn in `update`; the engine only gets to copy it. */
  const blank = new THREE.Scene(); let auto = true
  blank.onBeforeRender = () => { auto = renderer.autoClear; renderer.autoClear = false }
  blank.onAfterRender = () => { renderer.autoClear = auto }

  return {
    scene: blank, camera: new THREE.Camera(), resize,
    press: line.press, release: line.release, tap: line.tap,
    update(st) {
      const dt = Math.min(st.dt, 0.1), y = st.p * (section.offsetHeight - H)
      if (lang() !== spoken) resize(st)
      sheets.forEach((s, i) => { s.lift = i < N - 1 ? clamp((y - dwell * (i + 1) - H * i) / H) : 0 })
      const top = sheets.findIndex(s => s.lift < 1), { lift } = sheets[top], main = lift > 0.5 ? top + 1 : top

      sheets.forEach((s, i) => {
        s.seen = i === top || (lift > 0 && i === top + 1)
        if (calm) { s.clock = STILL[s.id]; return }
        if (!s.seen) { s.clock = FIRST[s.id]; return }
        const go = (i === top ? 1 - lift : lift) * st.enter > 0.6
        if (s.id === 'frame' && !go && Math.floor(s.clock / BEAT) % FRAMES === FRAMES - 1) return // while the strip passes, the opening is over and stays so
        const was = s.clock; if (go || was > FIRST[s.id]) s.clock += dt
        if (s.id === 'tangents') { if (was <= ASK && s.clock > ASK) cast.hold(); if (s.clock > ASK + FROZEN + 4) s.clock = 0 }
      })
      cast.step(dt, st.t, sheets[main].id)
      line.update(st, dt)

      /* every jump leaves its trace on the old side */
      const opening = sheets.find(s => s.id === 'frame')
      if (opening.seen) {
        const n = calm ? 3 : Math.min(3, Math.floor(opening.clock / BEAT) % FRAMES)
        if (n < traced) { traced = -1 }
        if (traced < 0) { traces.getContext('2d').clearRect(0, 0, traces.width, traces.height); traced = 0 }
        while (traced < n) cast.trace(traces.getContext('2d'), traced++)
      }

      /* the page: what the strip has passed belongs to the next sheet */
      const cut = H - lift * H - S / 2, gone = st.leave > 0 ? st.leave * H + BAR : 0 // on the way out the text ends at the top bar
      for (const t of tint) { const v = clamp(line.at(t.y) - t.x, 0, t.w); if (v !== t.was) { t.was = v; t.el.style.setProperty('--x', v.toFixed(1) + 'px') } }
      sheets.forEach((s, i) => {
        const c = !s.seen ? 'inset(100% 0 0)' : i > top ? `inset(${cut}px 0 0)` : lift || gone ? `inset(${gone}px 0 ${lift ? H - cut : 0}px)` : 'none'
        if (c !== s.cut) s.cut = s.low.style.clipPath = s.high.style.clipPath = c
        s.strip.style.transform = `translateY(${-s.lift * H}px)`; s.strip.style.visibility = s.seen ? '' : 'hidden'
      })
      for (const el of sides) { const c = gone > el.offsetTop ? `inset(${gone - el.offsetTop}px 0 0)` : ''; if (el.style.clipPath !== c) el.style.clipPath = c }
      if (solid) bar.style.transform = gone ? `translateY(${gone - BAR}px)` : ''
      const under = H - S - (lift + st.leave) * H, covered = solid || (under < BAR / 2 && under + S > BAR / 2), x = line.at(BAR / 2 + st.leave * H), ink = [covered || x > gut + 24, covered || x > W - gut - 24].map(d => (d ? 'light' : 'dark')).join(' ')
      if (ink !== nav) section.style.setProperty('--nav', nav = ink)

      cast.paint([[sheets[top], 0, cut], ...(lift > 0 ? [[sheets[top + 1], cut, H - S / 2]] : [])], line, H - S)
      for (const s of sheets) if (s.seen) band(s.g, s.strip.width, s.strip.height, s.id, { from: s === sheets[top] ? Math.max(0, BAR - under) * k : 0, clock: s.clock, still: calm, lang: spoken, at: line.tip / W, ball: cast.ball, copies: cast.copies, film: cast.film, level: cast.level(s.clock), ...sizes() })
    },
    dispose() { cast.dispose() },
  }
}
