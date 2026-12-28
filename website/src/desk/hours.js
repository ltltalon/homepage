// The time of day in the room, as one number: 0 is an afternoon, 1 the night after it, and 2 the next afternoon, which is the first one again.
// The sun, the page, the chalk on it, the screen and the lamp all look at that number, so that none of them gets ahead of the others;
// and whoever presses the button half way sends the time back the way it came.
import { calm, clamp, damp, ease, lerp } from '../gl/engine.js'
import { BLINK } from './flight.js'
import { STOPS } from './layout.js'

const DUSK = 1.7, DAWN = 1.5 // how long they take, in seconds

/* ---------- lines ---------- */

/** A smooth line through [when, value], …. It is level at both ends and wherever it turns, and goes no higher or lower than it was told. */
function line(...keys) {
  const slope = keys.slice(1).map(([x, y], i) => (y - keys[i][1]) / (x - keys[i][0]))
  const m = keys.map((_, i) => { const a = slope[i - 1], b = slope[i]; return i && i < keys.length - 1 && a * b > 0 ? 2 * a * b / (a + b) : 0 })
  return at => {
    let i = 0
    while (i < keys.length - 2 && at > keys[i + 1][0]) i++
    const [x0, y0] = keys[i], [x1, y1] = keys[i + 1], h = x1 - x0, t = clamp((at - x0) / h), s = 1 - t
    return y0 * s * s * (1 + 2 * t) + y1 * t * t * (3 - 2 * t) + h * t * s * (m[i] * s - m[i + 1] * t)
  }
}
/** The same for something that jumps: straight from one to the next. */
const jumps = (...keys) => at => { const i = keys.findIndex(k => k[0] >= at); return i < 0 ? keys.at(-1)[1] : i ? lerp(keys[i - 1][1], keys[i][1], (at - keys[i - 1][0]) / (keys[i][0] - keys[i - 1][0])) : keys[0][1] }
/** A line of colours: [when, r, g, b], …. */
const tones = (...keys) => { const c = [1, 2, 3].map(i => line(...keys.map(k => [k[0], k[i]]))); return at => c.map(f => f(at)) }

/* ---------- a day ---------- */

// The sun goes down on the right, where it always stands, and shines straight in as it does. It comes up again on the left and goes over the whole room.
const height = line([0, 56.74], [0.26, 38], [0.56, 3]), side = line([0, 41.99], [0.56, 57])
const climb = line([1.26, 2], [1.56, 36], [2, 56.74]), round = line([1.26, -66], [1.62, 14], [2, 41.99])
const sun = line([0, 4.4], [0.24, 4.3], [0.44, 3], [0.575, 0], [1.26, 0], [1.42, 2.6], [1.7, 4.3], [2, 4.4])
const heat = tones([0, 1, 0.905, 0.776], [0.24, 1, 0.75, 0.42], [0.44, 1, 0.42, 0.13], [0.575, 0.9, 0.2, 0.08], [1.26, 1, 0.42, 0.3], [1.44, 1, 0.66, 0.42], [1.7, 1, 0.86, 0.68], [2, 1, 0.905, 0.776])
// The moon takes its place, a little lower at first.
const moon = line([0.6, 0], [1, 1], [1.06, 1], [1.24, 0]), rising = line([0.6, 38], [1, 56.74])
// What comes in from the sky: how much of it is night, and its tint on the way.
const sky = line([0.08, 0], [0.64, 1], [1.08, 1], [1.74, 0]), blush = tones([0.05, 1, 1, 1], [0.36, 1, 0.74, 0.52], [0.68, 1, 1, 1], [1.1, 1, 1, 1], [1.4, 1, 0.76, 0.72], [1.85, 1, 1, 1])
// The page sinks from blue to ink, and the chalk with it.
const ink = line([0.14, 0], [0.68, 1], [1.14, 1], [1.72, 0])
// The screen is there first. The lamp comes last, all at once, and thinks about it for a moment; in the morning it is the first to go.
const screen = line([0.34, 0], [0.5, 1], [1.08, 1], [1.4, 0])
const lamp = jumps([0.8, 0], [0.812, 1.12], [0.834, 0.2], [0.866, 0.16], [0.876, 1.08], [0.9, 0.62], [0.926, 1], [1.012, 1], [1.05, 0.2], [1.12, 0])
/** The lamp lifts its head before it lights up. */
const awake = line([0.4, 0], [0.78, 1], [1.1, 1], [1.5, 0])
const breeze = line([0.1, 0], [0.4, 0.55], [0.9, 0], [1.2, 0], [1.5, 0.4], [1.9, 0])

export function createHours() {
  let from = 0, q = 0, on = false, speed = 0 // it is on the way from `from`, 0 or 1, to what comes after; `q`: how far; `on`: forwards
  const going = () => (on ? q < 1 : q > 0)
  const now = { p: 0, dark: 0, ink: 0, moon: false }
  function read() {
    const p = from + q === 2 ? 0 : from + q
    now.p = p
    now.moon = p > 0.58 && p < 1.25
    now.az = now.moon ? null : p < 1 ? side(p) : round(p); now.el = now.moon ? rising(p) : p < 1 ? height(p) : climb(p)
    now.sun = sun(p); now.heat = heat(p); now.light = moon(p)
    now.dark = sky(p); now.blush = blush(p); now.ink = ink(p)
    now.screen = screen(p); now.lamp = lamp(p); now.awake = awake(p); now.breeze = calm ? 0 : breeze(p)
    now.rest = !going()
  }
  read()
  return {
    now,
    /** Whether it is night, or on the way there. */
    get night() { return on ? from === 0 : from === 1 },
    get going() { return going() },
    press() {
      if (going()) on = !on
      else { from = +this.night; q = 0; on = true }
      if (calm) { q = +on; read() }
    },
    step(dt) {
      if (!going()) return
      speed = damp(speed, (on ? 1 : -1) / (from ? DAWN : DUSK), 16, dt)
      q = clamp(q + speed * dt)
      if (!going()) speed = 0
      read()
    },
    /** Straight to some moment. */
    set(p) { from = +(p > 1); q = p - from; on = true; speed = 0; read() },
  }
}
