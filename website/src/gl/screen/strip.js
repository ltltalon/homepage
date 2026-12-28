// The strip under the picture: what went on behind it. Frame times, the copies of a texture, the first frames, or the ball the shading comes from.
import { get } from '../../content/index.js'
import { ASK, BEAT, CAP, FRAMES, FROZEN, HITCH, zoomed } from './robot.js'
import { INK, font } from './page.js'

const SPAN = 10 // seconds on the time axis
const seconds = (v, lang) => (lang === 'zh' ? `${v} 秒` : `${v} s`), millis = (v, lang) => (lang === 'zh' ? `${v} 毫秒` : `${v} ms`)

/** Where the pictures of the film are: eight in a row. */
export const film = (w, h, k, f, pad) => { const n = 8, gap = 10 * k, x0 = pad + f * 4.2; return { n, gap, x0, lane: (h - 54.6 * k) / 2, wide: (w - pad - x0 - gap * (n - 1)) / n } }

/** `g`: context of a canvas `w` × `h`. `k`: how much larger things are than on the wide screen, `f`: size of the writing, `pad`: room at both ends. `say`: a text from the content. */
const draw = {
  /* one bar per frame, as high as the frame was long */
  tangents(g, w, h, k, { clock, still, lang, say, f, pad, bars = 30 }) {
    const x0 = pad + f * 4.2, x1 = w - pad, gap = 22 * k, lane = (h - 46.8 * k - gap) / 2, per = (x1 - x0) / SPAN, t1 = still ? ASK + 7 : clock, ms = lane / 80
    const X = t => x1 - (t1 - t) * per
    for (const [i, before] of [true, false].entries()) {
      const base = 20.8 * k + lane * (i + 1) + (i ? gap : 0), done = t1 - ASK, busy = before ? FROZEN : HITCH
      g.font = font('text', f, 800); g.fillStyle = before ? INK.bad : INK.mint; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillText(say(before ? 'before' : 'now'), pad, base - 3 * k)
      g.fillStyle = 'rgba(159, 208, 180, .28)'; g.fillRect(x0, base, x1 - x0, 2 * k)
      g.fillStyle = before ? INK.bad : INK.mint
      const calm = (a, b) => { a = Math.max(x0, a); b = Math.min(x1, b); if (b > a) for (let x = b; x > a; x -= per / bars) g.fillRect(x - per / bars + 1, base - 16.7 * ms, Math.max(1, per / bars - 1.4), 16.7 * ms) }
      calm(x0, X(ASK))
      if (done <= 0) continue
      const a = Math.max(x0, X(ASK)), b = Math.min(x1, X(ASK + busy)), high = before ? lane : 50 * ms
      if (b > x0) g.fillRect(a, base - high, Math.max(b - a, before ? 0 : 6 * k), high)
      calm(Math.max(x0, X(ASK + busy)), x1)
      if (before) {
        const text = seconds(done < FROZEN ? done.toFixed(1) : FROZEN, lang); g.font = font('text', f * 1.42, 800); const wide = g.measureText(text).width
        if (b - a > wide + 30 * k) { g.fillStyle = INK.back; g.fillText(text, a + 16 * k, base - high / 2 + f * 0.5) } else { g.textAlign = 'right'; g.fillText(text, a - 12 * k, base - high / 2 + f * 0.5) }
      } else if (a > x0) { g.font = font('text', f, 800); g.textAlign = 'right'; g.fillText(millis(50, lang), a - 10 * k, base - 16.7 * ms - f * 0.28) }
    }
  },
  /* the texture and its smaller copies, all drawn at the same size, and how far down the row each version goes while it zooms out */
  mips(g, w, h, k, { clock, still, copies, say, f, pad, level = zoomed(clock, still).level, air = 3.6 }) {
    const x0 = pad + f * 4.2, cell = (w - pad * 0.6 - x0) / copies.length, s = Math.min(cell - 14 * k, h - f * air), y = (h - s) / 2
    const X = l => x0 + (l + 0.5) * cell, from = X(0) - s / 2
    g.imageSmoothingEnabled = false
    copies.forEach((c, i) => { g.globalAlpha = i > CAP && i > level + 0.9 ? 0.4 : 1; g.drawImage(c, X(i) - s / 2, y, s, s) }); g.globalAlpha = 1
    for (const before of [true, false]) {
      const to = X(before ? level : Math.min(level, CAP)), at = before ? y / 2 : h - y / 2
      g.font = font('text', f, 800); g.fillStyle = before ? INK.bad : INK.mint; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(say(before ? 'before' : 'now'), pad, at)
      g.fillRect(from, at - 3 * k, Math.max(0, to - from), 6 * k); g.beginPath(); g.arc(to, at, 13 * k, 0, 7); g.fill()
    }
    g.fillRect(X(CAP + 0.5) - 3 * k, y - 6 * k, 6 * k, h - y) // the end of the row, now
  },
  /* the first eight frames */
  frame(g, w, h, k, { clock, still, film: pictures, say, f: size, pad }) {
    const { n, gap, x0, lane, wide } = film(w, h, k, size, pad), step = still ? n - 1 : Math.floor(clock / BEAT) % FRAMES
    for (const [i, before] of [true, false].entries()) {
      const y = 20.8 * k + i * (lane + 13 * k)
      g.font = font('text', size, 800); g.fillStyle = before ? INK.bad : INK.mint; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(say(before ? 'before' : 'now'), pad, y + lane / 2)
      for (let f = 0; f < n; f++) {
        const x = x0 + f * (wide + gap), blank = !before && f < 3
        if (blank) { g.setLineDash([8 * k, 7 * k]); g.strokeStyle = 'rgba(159, 208, 180, .5)'; g.lineWidth = 2 * k; g.strokeRect(x + k, y + k, wide - 2 * k, lane - 2 * k); g.setLineDash([]) }
        else if (f <= step) g.drawImage(pictures[before ? Math.min(f, 3) : 4], x, y, wide, lane)
        else { g.fillStyle = 'rgba(159, 208, 180, .1)'; g.fillRect(x, y, wide, lane) }
        if (before && f < 3 && f <= step) { g.fillStyle = INK.bad; g.fillRect(x, y + lane - 7 * k, wide, 7 * k) }
        if (f === Math.min(step, n - 1)) { g.strokeStyle = '#fff'; g.lineWidth = 5 * k; g.strokeRect(x, y, wide, lane) }
      }
    }
  },
  /* the same ball in both lights, one on each side of the line */
  matcap(g, w, h, k, { ball, at }) {
    const r = h * 0.4, y = h / 2, off = r + 46 * k
    for (const side of [-1, 1]) {
      const x = Math.max(r + 20, Math.min(w - r - 20, at * w + side * off))
      g.save(); g.beginPath(); g.arc(x, y, r, 0, 7); g.clip()
      if (side < 0) { g.fillStyle = '#fff'; g.fillRect(x - r, y - r, r * 2, r * 2) } else g.drawImage(ball, x - r, y - r, r * 2, r * 2)
      g.restore()
    }
  },
}

/** Draws the strip into the lower part of the canvas, and the two words that go along with the line into the upper part. */
export function drawStrip(g, l, w, id, data) {
  const h = l.bar, top = l.tag * 1.7, k = h / 236, say = path => get('viewer.screen.' + path, data.lang)
  g.clearRect(0, 0, w, top + h)
  g.font = font('text', l.tag, 800); g.textBaseline = 'middle'
  const pill = (text, left) => { const p = l.tag * 0.45, wide = g.measureText(text).width + p * 2, x = left ? w / 2 - l.tag * 0.5 - wide : w / 2 + l.tag * 0.5; g.fillStyle = left ? INK.bad : INK.back; g.fillRect(x, 4, wide, l.tag * 1.5); g.fillStyle = left ? INK.back : INK.mint; g.textAlign = 'left'; g.fillText(text, x + p, 4 + l.tag * 0.79) }
  pill(say('before'), true); pill(say('now'), false)
  g.save(); g.translate(0, top); g.beginPath(); g.rect(0, 0, w, h); g.clip()
  g.fillStyle = 'rgba(10, 30, 23, .88)'; g.fillRect(0, 0, w, h)
  draw[id](g, w, h, k, { ...data, say, f: l.mark, pad: 26 * k })
  g.restore()
}
/** Only what went on, on a canvas `w` × `h` of its own. `data` as above, with `k`, `f` and `pad`. Nothing is drawn above `from`. */
export function band(g, w, h, id, { k, from = 0, ...data }) {
  g.clearRect(0, 0, w, h)
  if (from >= h) return
  g.save(); g.beginPath(); g.rect(0, from, w, h); g.clip()
  draw[id](g, w, h, k, { ...data, say: path => get('viewer.screen.' + path, data.lang) })
  g.restore()
}
/** Whether the strip changes by itself while a problem is up. */
export const moving = { tangents: true, mips: true, frame: true, matcap: false }

/** The texture and its smaller copies: each half the size of the one before. */
export function shrink(image, n = 7) {
  const list = []
  let from = image, s = 512
  for (let i = 0; i < n; i++, s /= 2) {
    const c = document.createElement('canvas'), q = Math.max(1, s / 2); c.width = c.height = q
    const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(from, 0, 0, q, q); list.push(c); from = c
  }
  return list
}
