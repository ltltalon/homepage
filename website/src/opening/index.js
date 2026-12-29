// The opening, from the side of the page: it hears how much has been loaded, says when the drawing can begin, and lets the finished picture take its place. How long all that may take is not decided here: early.js.
import { pose } from '../desk/flight.js'
import { STOPS } from '../desk/layout.js'
import { ROOM } from '../desk/room/plan.js'
import { clamp, ease, lerp, span } from '../gl/engine.js'
import { eye, scale } from '../gl/fit.js'

const { look, az, el, fov } = STOPS[0], RAD = Math.PI / 180
const L = ROOM.left - 0.3, R = ROOM.right + ROOM.wall + 0.2, B = ROOM.back - ROOM.wall - 0.2, Z = ROOM.front + 0.2, LOW = -9.6, HIGH = 17.4 // the space the model takes

/** The outline of some points, all the way round. */
function hull(points) {
  points.sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const half = list => { const s = []; for (const p of list) { while (s.length > 1 && (s.at(-1)[0] - s.at(-2)[0]) * (p[1] - s.at(-2)[1]) - (s.at(-1)[1] - s.at(-2)[1]) * (p[0] - s.at(-2)[0]) <= 0) s.pop(); s.push(p) } s.pop(); return s }
  return [...half(points), ...half(points.reverse())]
}

/**
 * `stage`: the one the room is on. Nothing if there is no opening, or none any more: on another part of the page, with reduced motion, without WebGL, or when this program has come too late for it.
 * back: { on, brief, job(weight, id), hurried, over, measure(), at(u, gone) }
 */
export function createOpening(stage) {
  const early = self.opening
  if (!early?.on) return null
  if (!stage) { early.end(0); return null }

  let total = 0, done = 0, passed = false, pictures = 0, still = null, began = 0, long = 0, drawn = false
  early.say(0.12) // this code is here
  early.drawn.then(() => { drawn = true; next() })
  early.ended.then(() => { stage.reveal = still = null; stage.rests = false })

  /* ---------- the picture takes over ---------- */

  /** What of the screen lies below a level cut through the room at the height `h`, and that cut itself. */
  function cut(ctx, h, a) {
    const st = stage.state, p = pose(STOPS[0], st), k = ctx.canvas.width / st.w, of = eye(look, az * RAD, el * RAD, p.d, scale(st.h, fov)), at = (...q) => { const [x, y] = of(...q, [0, 0]); return [(x + st.w / 2 + p.sx) * k, (y + st.h / 2 + p.sy) * k] }
    const path = points => { ctx.beginPath(); for (const q of points) ctx.lineTo(...q); ctx.closePath() }
    return {
      below() { path(hull([L, R].flatMap(x => [B, Z].flatMap(z => [LOW, h].map(y => at(x, y, z)))))) },
      level() {
        const z = lerp(ROOM.front, ROOM.eave, ease(span(h, -2, -0.6))), [l, r, b] = [ROOM.left, ROOM.right + ROOM.wall, ROOM.back - ROOM.wall]
        path([[l, b], [r, b], [r, z], [l, z]].map(([x, z]) => at(x, h, z)))
        ctx.strokeStyle = ctx.fillStyle = '#fff8ee'; ctx.lineWidth = 1.6 * k; ctx.globalAlpha = a; ctx.stroke(); ctx.globalAlpha = a * 0.1; ctx.fill(); ctx.globalAlpha = 1
      },
    }
  }
  /** Called for every picture of the room instead of copying it: gl/engine.js. The first ones take long, and nobody sees them. One is kept, and until the opening is over no other is made: nothing in the room moves, and the drawing has the card to itself. */
  stage.reveal = (ctx, picture) => {
    if (++pictures === 3) { still = Object.assign(document.createElement('canvas'), { width: picture.width, height: picture.height }); still.getContext('2d').drawImage(picture, 0, 0); stage.rests = true; early.begin() }
    paint(ctx, picture)
  }
  /** Goes on with the one that was kept, as long as nobody scrolls. */
  const next = () => { if (!early.on || early.skipped) { stage.rests = false; return } paint(stage.ctx, still); requestAnimationFrame(next) }
  function paint(ctx, picture) {
    const now = performance.now(), { width: W, height: H } = ctx.canvas
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.clearRect(0, 0, W, H)
    if (!drawn) return
    if (!began) { began = now; long = early.skipped ? 0.3 : early.brief ? 0.5 : 0.8; early.enter(long) }
    const f = clamp((now - began) / 1000 / (early.skipped ? 0.3 : long))
    if (f >= 1) { ctx.drawImage(picture, 0, 0, W, H); early.end(); return }
    if (early.skipped) { ctx.globalAlpha = ease(f); ctx.drawImage(picture, 0, 0, W, H); ctx.globalAlpha = 1; return }
    const { below, level } = cut(ctx, lerp(LOW, HIGH, ease(f)), 0.95 * Math.min(1, (1 - f) * 6))
    ctx.save(); below(); ctx.clip(); ctx.drawImage(picture, 0, 0, W, H); ctx.restore(); level()
  }

  return {
    get on() { return early.on },
    /** Somebody has been here before, and the browser still has what the card once made. */
    brief: early.brief,
    /** Something that has to be loaded, and how much it weighs; `id`: what is drawn when it is there. What it gives is told how far that is, 0–1. */
    job(weight, id) { let had = 0; total += weight; return (f = 1) => { f = clamp(f); if (f <= had) return; done += (f - had) * weight; had = f; early.say(0.12 + 0.86 * done / total, f === 1 && id) } },
    /** Resolves when it is enough to have the room, whatever is still missing. */
    hurried: early.hurried,
    /** Resolves when the picture has taken over, or when nobody waits for it any more. */
    over: early.ended,
    measure() { if (!early.on) return; early.measure(); pictures = Math.min(pictures, 2); stage.rests = false }, // and it needs another picture
    /** Where the page is, in stops: the drawing has only the one view. `gone`: the room is out of sight, and nobody would see it take over. */
    at(u, gone) {
      if (!early.on) return
      if (u > 0.01 && !passed) { passed = true; early.skip(); early.clear(0.25) }
      if (stage.failed || gone) early.end()
    },
  }
}
