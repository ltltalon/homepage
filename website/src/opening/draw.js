// The drawing of the opening on a 2D canvas: the floor plan, how it rises into the room, and then one thing after the other. Runs in a worker or on the page, see early.js.
import { FLOOR, STOPS } from '../desk/layout.js'
import { eye, scale } from '../gl/fit.js'
import { EDGE, LINES, SHEETS } from './lines.js'
import { reader } from './pack.js'
import { MASS, PLAN, WORDS } from './plan.js'

const clamp = x => Math.min(1, Math.max(0, x)), span = (x, a, b) => clamp((x - a) / (b - a)), ease = x => x * x * (3 - 2 * x), lerp = (a, b, k) => a + (b - a) * k
const CHALK = '#fff8ee', BLUE = '#002fa7', { look: LOOK, az: AZ, el: EL, fov: FOV } = STOPS[0], RAD = Math.PI / 180
const WIDE = [1.15, 0.75, 0.6, 0.55], TONE = [1, 0.8, 0.62, 0.6] // outlines, folds, colours, and what is inked on the cut

/* ---------- the lines ---------- */

/** Reads the lines of `text`: where each begins, `at`, and how many points it has, `n`; and all the points one after the other, [across, up, towards the camera]. */
function read(text, count) {
  const next = reader(text), starts = Array.from({ length: count }, () => [next(), next(), next()]), list = [], points = []
  let was = [0, 0, 0] // a line begins where the one before has ended, or so many steps from there. The ends are known only now, so the sums are made in one go
  for (const s of starts) {
    let p = was.map((v, i) => v + s[i]); const at = points.length / 3, more = next()
    points.push(...p); for (let k = 0; k < more; k++) { p = p.map(v => v + next()); points.push(...p) }
    list.push({ at, n: more + 1 }); was = p
  }
  return { list, points: Float32Array.from(points, (v, i) => v / (i % 3 < 2 ? 80 : 8)) }
}

/* ---------- the drawing ---------- */

const RISE = 1 // seconds from the plan to the room
/**
 * `spare`: makes another canvas and gives its context; finished lines are kept there. `brief`: for somebody who has been here before, all of it at once.
 * What it gives: `size(view)`, and `frame(t, p, here)`, which draws the moment `t`, in seconds, with `p` of everything loaded, 0–1, and the names of the things that are `here`: each is drawn when it is. That says 0 while it is under way, 1 when the picture may take its place, and 2 when nothing will change any more.
 */
export function createDrawing(ctx, spare, brief) {
  const { list, points } = read(LINES, Object.values(SHEETS).flat().reduce((a, b) => a + b)), edge = read(EDGE, 1)
  const sa = Math.sin(AZ * RAD), ca = Math.cos(AZ * RAD), se = Math.sin(EL * RAD), ce = Math.cos(EL * RAD)
  // what is drawn on its own: the walls, the roof that comes down on them, what is inked on the cut, and then the things
  const parts = []
  { let i = 0
    for (const [name, counts] of Object.entries(SHEETS)) {
      const kinds = counts.map(n => list.slice(i, (i += n)))
      if (name === 'room') parts.push({ name: 'walls', kinds: [kinds[0], kinds[1], [], []], spread: 0.12, takes: 0.2 }, { name: 'room', kinds: [[], [], kinds[2], kinds[3]] })
      else parts.push({ name, kinds })
    } }
  const [walls, cut, roof, ...rest] = parts, things = [cut, ...rest], falls = brief ? null : roof // the roof comes down in one piece
  for (const p of parts) { p.from = Infinity; p.spread ??= 0.25; p.takes ??= 0.35; p.of = p.name === 'chair' ? 'room' : p.name } // the chair comes with the room
  // from left to right through the room
  for (const l of list) { const [a, b, c] = points.subarray(l.at * 3); l.u = (LOOK[0] + ca * a - sa * se * b + sa * ce * c + 14) / 32 }
  if (brief) { for (const p of parts) { p.spread = 0.1; p.takes = 0.24 } things.forEach((p, i) => { p.from = 0.02 + i * 0.008 }); walls.from = roof.from = 0 }

  let view = null, kept = null, px = new Float32Array(points.length / 3 * 2), rim = [], up = brief ? -9 : Infinity, plan = 0, was = 0

  function size(v) {
    view = v
    const W = Math.round(v.w * v.px), H = Math.round(v.h * v.px)
    if (ctx.canvas.width !== W || ctx.canvas.height !== H) { ctx.canvas.width = W; ctx.canvas.height = H }
    if (!kept || kept.canvas.width !== W || kept.canvas.height !== H) kept = spare(W, H); else kept.clearRect(0, 0, W, H)
    const k = scale(v.h, FOV) * v.px, x = (v.w / 2 + v.sx) * v.px, y = (v.h / 2 + v.sy) * v.px, flat = (from, to) => { for (let i = 0, j = 0; i < from.length; i += 3) { const near = k / (v.d - from[i + 2]); to[j++] = x + from[i] * near; to[j++] = y - from[i + 1] * near } }
    flat(points, px); flat(edge.points, rim)
    view.unit = k / v.d // px for one unit in the middle of the room
    for (const p of parts) p.kept = false
  }
  /** Points of the room, on the way from straight above, 0, to where the camera of the first picture is, 1. */
  function look(k) {
    const at = eye(LOOK, AZ * RAD * k, lerp(90, EL, k) * RAD, view.d, scale(view.h, FOV) * view.px), x = (view.w / 2 + view.sx) * view.px, y = (view.h / 2 + view.sy) * view.px
    return (p, lift, out) => { at(p[0], FLOOR + (p[1] - FLOOR) * lift, p[2], out); out[0] += x; out[1] += y; return out }
  }

  const pen = () => { ctx.lineCap = ctx.lineJoin = 'round'; ctx.strokeStyle = CHALK }
  const stroke = (w, a, path) => { ctx.lineWidth = w * view.px; ctx.globalAlpha = a; ctx.beginPath(); path(); ctx.stroke() }
  /** A chain of points, from its beginning to `f` of its way. */
  function chain(l, f) {
    if (f <= 0) return
    const n = l.n - 1, to = f >= 1 ? n : f * n, last = Math.floor(to); let i = l.at * 2
    ctx.moveTo(px[i], px[i + 1])
    for (let k = 1; k <= last; k++) { i += 2; ctx.lineTo(px[i], px[i + 1]) }
    if (last < n) ctx.lineTo(lerp(px[i], px[i + 2], to - last), lerp(px[i + 1], px[i + 3], to - last))
  }
  const o = [0, 0], q = [0, 0]
  /** The same for the plan and the volumes, whose points have to be looked at first. */
  function line(put, lift, p, f = 1) {
    if (f <= 0) return
    const n = p.length - 1, to = f >= 1 ? n : f * n, last = Math.floor(to)
    ctx.moveTo(...put(p[0], lift, o))
    for (let k = 1; k <= last; k++) ctx.lineTo(...put(p[k], lift, o))
    if (last < n) { put(p[last], lift, o); put(p[last + 1], lift, q); ctx.lineTo(lerp(o[0], q[0], to - last), lerp(o[1], q[1], to - last)) }
  }
  const [PLANS, MASSES] = [PLAN, MASS].map(all => [...new Set(all.map(l => l.w))].map(w => [w, all.filter(l => l.w === w)]))
  const masses = (put, lift, a) => { for (const [w, list] of MASSES) stroke(w, a * (w < 0.65 ? 0.6 : 0.9), () => { for (const l of list) line(put, lift, l.p) }) }

  /** All lines of one part. `f`: how far each has come. */
  const part = (p, f, a = 1) => p.kinds.forEach((lines, i) => lines.length && stroke(WIDE[i], TONE[i] * a, () => { for (const l of lines) chain(l, f(l)) }))
  const over = (p, t) => t >= p.from + p.spread + p.takes

  function frame(t, p, here) {
    if (!view) return 0
    const { width: W, height: H } = ctx.canvas, dt = Math.max(0, t - was); was = t
    // the plan goes on as fast as a pen does, but only half of it before anything has been loaded; and it does not rise before the rest is well on its way
    if (!brief) { plan = Math.max(plan, Math.min(plan + dt / 0.8, 0.5 + 0.5 * clamp(p / 0.15))); if (up > t && plan > 0.92 && p >= 0.22) up = t }
    const there = up + RISE; if (walls.from > there) walls.from = roof.from = there
    things.forEach((s, i) => { if (s.from === Infinity && t >= there + i * 0.02 && (p >= 1 || here.has(s.of))) s.from = t })

    pen(); ctx.clearRect(0, 0, W, H)
    const k = up > t ? 0 : ease(span(t, up, there))
    if (k < 1) {
      const put = look(k), lift = k && ease(span(t, up + 0.1, there)), a = 1 - k
      for (const [w, list] of PLANS) stroke(Math.max(0.5, w), a * (w < 0.5 ? 0.6 : 1), () => { for (const l of list) line(put, lift, l.p, span(plan * 1.25, l.from, l.from + 0.25)) })
      ctx.fillStyle = CHALK; ctx.globalAlpha = a * span(plan, 0.6, 1) * 0.9; ctx.font = `500 ${view.words * view.px}px ui-sans-serif, system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      for (const [text, at, upright] of WORDS) { put(at, lift, o); ctx.save(); ctx.translate(...o); if (upright) ctx.rotate(-Math.PI / 2); ctx.fillText(text, 0, 0); ctx.restore() }
      if (lift > 0) masses(put, lift, Math.min(1, lift * 4))
      return 0
    }
    // The room stands. What is behind it goes out of sight, the roof comes down, and the volumes give way to what they stand for.
    const down = brief ? 1 : 1 - (1 - span(t, there, there + 0.4)) ** 3
    ctx.globalAlpha = down; ctx.fillStyle = BLUE; ctx.beginPath(); for (let i = 0; i < rim.length; i += 2) ctx.lineTo(rim[i], rim[i + 1]); ctx.fill()
    for (const p of parts) if (!p.kept && (p === falls ? down === 1 : over(p, t))) keep(p)
    ctx.globalAlpha = 1; ctx.drawImage(kept.canvas, 0, 0)
    for (const p of parts) {
      if (p.kept) continue
      if (p === falls) { ctx.save(); ctx.translate(0, (down - 1) * 5 * ce * view.unit); part(p, () => 1, span(down, 0, 0.6)); ctx.restore() } else if (t > p.from) part(p, l => span(t, p.from + l.u * p.spread, p.from + l.u * p.spread + p.takes))
    }
    const left = brief ? 0 : 1 - span(t, there, there + 0.3); if (left > 0) masses(look(1), 1, left)
    return parts.every(p => p.kept) ? 2 : t > Math.max(...things.map(s => s.from)) + 0.32 ? 1 : 0
  }
  /** A finished part needs to be drawn only once more, on the canvas for those. */
  function keep(p) {
    const page = ctx; ctx = kept; pen()
    part(p, () => 1)
    ctx = page; p.kept = true
  }
  return { size, frame }
}
