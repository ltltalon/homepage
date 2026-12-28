// One gesture, one step.
// The page keeps a real scroll position; this module decides where it comes to rest. A flick of the wheel, a swipe or an arrow key
// travels to the next stop in one designed movement. Another flick on the way adds a step, turning back turns back at once.
// After the last stop, and inside a stop that is taller than the screen, the page scrolls freely.
import { find, hold } from './anchor.js'

/** Places along a stretch of scroll. `lens[i]`: distance from the stop before it, in screens (the first is 0). */
export function createTrack(lens) {
  const at = []
  lens.reduce((sum, l) => (at.push(sum + l), sum + l), 0)
  const total = at.at(-1)
  return {
    at, total,
    /** Scroll progress 0–1 → which stop we are past (`i`), how far on the way to the next one (`f`), and both as one number (`u`). */
    read(p) {
      const s = Math.min(total, Math.max(0, p * total))
      let i = 0
      while (i < at.length - 2 && s >= at[i + 1]) i++
      const f = at.length < 2 ? 0 : (s - at[i]) / (at[i + 1] - at[i])
      return { i, f, u: i + f }
    },
  }
}

/**
 * A heavy board on a rail: a push, then it coasts, and friction brings it to a stop. It is still moving a moment before it stands still,
 * which is what makes the stop feel definite. The curve is of fifth degree, so it can take over whatever speed there already is.
 * From `from` to `to` in `T` seconds, `v` is the speed it has now, per second. `step(dt)` moves it on and says whether it has arrived.
 */
export function glide(from, to, T, v = 0) {
  const h = to - from
  if (v * h < 0) v *= 0.2 // turned round: the hand has caught the board and pushes it back
  else if (v * T / h > 2) { T = Math.max(0.25, 2 * h / v); v = Math.min(Math.abs(v), 2 * Math.abs(h) / T) * Math.sign(h) } // a fast swipe needs no push, and must not run past
  const r = Math.max(0, v * T / h / 2) // 0: from standing still, 1: only friction from here on
  const vt = v * T, a0 = h * (12 - 14 * r), a1 = h * (r - 3)
  const c = [from, vt, a0 / 2, 10 * h - 6 * vt - 1.5 * a0 + 0.5 * a1, -15 * h + 8 * vt + 1.5 * a0 - a1, 6 * h - 3 * vt - 0.5 * a0 + 0.5 * a1]
  let t = 0
  return {
    to, v, now: from,
    step(dt) {
      t = Math.min(T, t + dt)
      const x = t / T, over = t >= T
      this.v = (c[1] + x * (2 * c[2] + x * (3 * c[3] + x * (4 * c[4] + x * 5 * c[5])))) / T
      this.now = over ? to : c[0] + x * (c[1] + x * (c[2] + x * (c[3] + x * (c[4] + x * c[5]))))
      return over
    },
  }
}

const PAUSE = 130 // ms without a wheel event that end a gesture
const PUSH = [14, 5] // px of scrolling that count as meant: from rest, and while the page is moving
const NOTCH = 32 // ms after which a lone event must have been one click of a mouse wheel; a trackpad would have sent more
const LONG = 420 // px of steady scrolling, after a step, that ask for one more

/**
 * Tells one gesture on a wheel or trackpad from the next.
 * A trackpad goes on sending for a second or more after the fingers have left it, weaker and weaker. All of that is one gesture, and one step.
 * A new one begins after a pause, in the other direction, or when the stream has faded and swells again.
 * Speeds are compared rather than sizes, because a busy browser hands over several events as one.
 */
export function createWave() {
  return {
    t: -1e9, dir: 0, speed: 0, peak: 0, low: Infinity, sum: 0, fading: false, lone: false, lean: false,
    /** It has had its effect: what is still to come of it does nothing. */
    spent: false,
    /** Takes in an event, and returns how far it wants to scroll. */
    feel(e) {
      const d = e.deltaY * (e.deltaMode === 1 ? 18 : e.deltaMode === 2 ? innerHeight : 1), dir = Math.sign(d), size = Math.abs(d)
      const dt = Math.max(1, e.timeStamp - this.t), fresh = dt > PAUSE || dir !== this.dir
      this.speed = fresh ? size / 40 : this.speed + (size / dt - this.speed) * (1 - Math.exp(-dt / 40)) // px per ms, over the last 40 ms or so
      this.peak = fresh ? this.speed : Math.max(this.speed, this.peak * Math.exp(-dt / 1000))
      if (fresh || this.speed > this.low * 1.6 + 0.3) { this.sum = 0; this.spent = false; this.peak = this.speed; this.low = Infinity }
      this.fading = this.speed < this.peak / 2
      if (this.fading) this.low = Math.min(this.low, this.speed)
      this.lone = dt > PAUSE && size > 3.9 // the slowest click of a wheel on a Mac is 4 px
      this.t = e.timeStamp; this.dir = dir; this.sum += size
      return d
    },
    spend() { Object.assign(this, { sum: 0, spent: true, lone: false, lean: false }) },
    /** Spent, but the hand simply goes on scrolling. `busy`: what it has set off is still under way. */
    insists(busy) {
      if (busy || this.fading) this.sum = 0
      return this.sum > LONG
    },
  }
}
/** Whether an event of the wheel is about scrolling up or down at all. */
export const upright = e => !e.ctrlKey && !!e.deltaY && Math.abs(e.deltaX) <= Math.abs(e.deltaY)

/** `onTurn(id, keys)`: the page sets out for another stop. */
export function createSteps({ calm = false, onTurn = () => {} } = {}) {
  let lenis = null
  let stops = [] // { id, y, end, time }: [y, end] scrolls freely, `time` is the length of the movement from the stop before it, in seconds
  let marks = [], high = innerHeight // what there is to read where the page scrolls freely (anchor.js), and the height of the screen
  let move = null // the movement under way
  let held = false
  let y = scrollY

  const read = () => (move ? move.now : lenis?.isScrolling === 'smooth' ? lenis.animatedScroll : scrollY)
  const write = v => { y = v; if (lenis) lenis.scrollTo(v, { immediate: true, force: true }); else scrollTo(0, v) }
  const inside = v => stops.length > 1 && v < stops.at(-1).y - 1
  /** The stop next to `v` in one direction, or -1. */
  const beyond = (v, dir) => (dir > 0 ? stops.findIndex(s => s.y > v + 2) : stops.findLastIndex(s => (s.end > s.y ? s.end : s.y) < v - 2))
  const nearest = v => stops.reduce((best, s, i) => (gap(s, v) < gap(stops[best], v) ? i : best), 0)
  const gap = (s, v) => Math.max(s.y - v, v - s.end, 0)
  const last = s => s === stops.at(-1)
  /** The free stretch `v` lies in, as long as there is some of it left in that direction. */
  const free = (v, dir) => {
    const s = stops.find(s => s.end > s.y && v > s.y - 2 && v < s.end + 2) ?? (v > stops.at(-1).y - 2 ? { y: stops.at(-1).y, end: Infinity } : null)
    return s && (dir > 0 ? v < s.end - 2 : v > s.y + 2) ? s : null
  }

  /* ---------- movement ---------- */

  /** How long it takes to get from `a` to `b`: with the same push, time grows with the root of the distance. Between two stops it is exactly `time`. */
  function span(a, b) {
    if (a > b) [a, b] = [b, a]
    let sum = 0
    for (let k = 1; k < stops.length; k++) {
      const lo = stops[k - 1].end, hi = stops[k].y, part = Math.min(b, hi) - Math.max(a, lo)
      if (part > 0 && hi > lo) sum += part / (hi - lo) * stops[k].time ** 2
    }
    return Math.min(2.4, Math.max(0.3, Math.sqrt(sum)))
  }

  function travel(i, { from = read(), v = move?.v ?? 0, time, keys = false } = {}) {
    const to = move && i === move.i ? move.to : from > stops[i].end ? stops[i].end : stops[i].y
    move?.done()
    if (Math.abs(to - from) < 0.5) { move = null; write(to); return Promise.resolve() }
    return new Promise(done => {
      move = Object.assign(glide(from, to, time ?? span(from, to), v), { i, done })
      onTurn(stops[i].id, keys)
    })
  }

  function advance(dt) {
    if (!move) return
    const m = move, over = m.step(dt)
    write(m.now)
    if (over) { move = null; m.done() }
  }

  /** One stop on, or back. False when there is none, so the page may scroll on its own. `speed`: how fast the hand is, in px per second. `keys`: it was a key that asked for it. */
  function step(dir, speed = 0, keys = false) {
    const v = read()
    const i = move ? Math.min(stops.length - 1, Math.max(0, Math.sign(move.to - move.now) === dir ? move.i + dir : beyond(v, dir))) : beyond(v, dir)
    if (i < 0 || !stops[i]) return false
    travel(i, { keys, ...(!move && { v: dir * Math.min(speed, Math.abs(stops[i].y - v) * 0.6) }) })
    return true
  }

  /* ---------- wheel and trackpad ---------- */

  const wave = createWave()
  /** True when the event was used here. */
  function wheel(e) {
    if (calm || !stops.length || !upright(e)) return false
    const w = wave, d = w.feel(e), dir = w.dir
    if (held) { w.lone = false; return false }
    const v = read()
    if (!move && !w.spent) {
      const s = free(v, dir)
      if (s) { // scroll, but stop at its edge
        w.lone = false
        const goal = (lenis?.targetScroll ?? v) + d
        if (goal >= s.y && goal <= s.end) return false
        e.preventDefault(); w.spent = true
        lenis?.scrollTo(dir > 0 ? s.end : s.y, { force: true })
        return true
      }
    }
    e.preventDefault()
    if (!move && beyond(v, dir) < 0) { w.lone = false; return true }
    if (w.spent) {
      w.lone = false
      if (!w.insists(!!move)) return true // only scrolling that goes on and on, after the step has landed, asks for another one
    } else if (w.sum < PUSH[+!!move]) {
      if (!move && w.sum > 2) { write(v + d); w.lean = true } // not enough to go, but the page gives way under the fingers at once
      return true
    }
    push(dir)
    return true
  }
  function push(dir) {
    wave.spend()
    step(dir, wave.speed * 1000)
  }
  /** What the wheel leaves to be settled a moment later. */
  function rest(now) {
    if (wave.lone && now - wave.t > NOTCH) push(wave.dir)
    else if (wave.lean && now - wave.t > PAUSE) { wave.lean = false; if (!move && !touch) travel(nearest(read())) }
  }

  /* ---------- touch: the page follows the finger and leaves with its speed ---------- */

  let touch = null
  let fingers = 0, coast = null // a free stretch is left to the browser's own scrolling; `coast` is the stretch a finger has set going
  function start(e) {
    const p = e.touches[0]
    fingers = e.touches.length; coast = null
    touch = held || calm || fingers > 1 || !stops.length ? null : { id: p.identifier, x: p.clientX, y: p.clientY, at: read(), axis: null, py: p.clientY, pt: e.timeStamp, v: 0 }
  }
  function drag(e) {
    if (!touch) return
    const p = [...e.changedTouches].find(q => q.identifier === touch.id)
    if (!p) return
    const dt = Math.max(1, e.timeStamp - touch.pt)
    touch.v += ((touch.py - p.clientY) / dt * 1000 - touch.v) * (1 - Math.exp(-dt / 30)) // px per second, over the last 30 ms or so
    touch.py = p.clientY; touch.pt = e.timeStamp
    if (!touch.axis) {
      const dx = Math.abs(p.clientX - touch.x), dy = touch.y - p.clientY, v = read(), dir = Math.sign(dy)
      if (Math.hypot(dx, dy) < 7) return
      if (dx >= Math.abs(dy)) { touch.axis = 'x'; return }
      if (!move && (free(v, dir) || beyond(v, dir) < 0)) { coast = free(v, dir); touch = null; return }
      Object.assign(touch, { axis: 'y', at: v, y: p.clientY, next: move && Math.sign(move.to - v) === dir ? stops[move.i + dir] && move.i + dir : null })
      move?.done(); move = null
      api.onPage?.()
    }
    if (touch.axis !== 'y') return
    if (e.cancelable) e.preventDefault()
    write(Math.max(0, touch.at + touch.y - p.clientY))
  }
  function end(e) {
    fingers = e.touches.length
    if (coast && !fingers) { const v = read(); if (v < coast.y - 1 || v > coast.end + 1) { land(v, pace, v < coast.y ? coast.y : coast.end); coast = null } }
    if (!touch || ![...e.changedTouches].some(q => q.identifier === touch.id)) return
    const { axis, at, pt, next } = touch, v = touch.v * Math.exp(-Math.max(0, e.timeStamp - pt - 20) / 30) // a finger that rests before it lifts throws nothing
    touch = null
    if (axis !== 'y') return
    if (next != null && (stops[next].y - at) * v > 0 && Math.abs(v) > 150) travel(next, { v }) // thrown on while it was still under way
    else land(read(), v, at)
  }
  /** Comes to rest at the stop before or the one after. A fifth of the way is enough, or of a screen where it is further than that, counted from where the throw (`v`) would carry the page. */
  function land(now, v, at) {
    const b = stops.findIndex(s => s.y > now), a = b < 0 ? stops.length - 1 : b - 1
    const dir = Math.sign(Math.abs(v) > 150 ? v : now - at)
    if (a < 0 || now <= stops[a].end) { if (Math.abs(v) > 150 && stops[a + dir]) travel(a + dir, { v }); return }
    if (b < 0) return
    const lo = stops[a].end, hi = stops[b].y, goal = now + v * 0.3, enough = Math.min(hi - lo, high) * 0.2
    travel(dir > 0 ? (goal > lo + enough ? b : a) : dir < 0 ? (goal < hi - enough ? a : b) : nearest(now), { v })
  }

  /* ---------- keys ---------- */

  function key(e) {
    if (held || calm || e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented) return
    if (e.target.closest?.('input, textarea, select, button, [contenteditable]')) return
    const dir = { ArrowDown: 1, PageDown: 1, ArrowUp: -1, PageUp: -1 }[e.code] ?? (e.code === 'Space' ? (e.shiftKey ? -1 : 1) : 0)
    if (!dir || !stops.length || (!move && (free(read(), dir) || beyond(read(), dir) < 0))) return
    if (e.repeat && move) { e.preventDefault(); return }
    if (step(dir, 0, true)) e.preventDefault()
  }

  addEventListener('touchstart', start, { passive: true })
  addEventListener('touchmove', drag, { passive: false })
  addEventListener('touchend', end)
  addEventListener('touchcancel', end)
  addEventListener('keydown', key)

  let still = 0, seen = scrollY, pace = 0 // px per second the page is really moving at
  const api = {
    wheel, step,
    /** Called when a vertical swipe takes over, so that a 3D object can let go. */
    onPage: null,
    use(l) { lenis = l },
    /**
     * Tell where the stops are, and what there is to read where the page scrolls freely. `tall`: height of the screen.
     * If the layout has changed, the page goes to where it was: the same stop, or the same words under the eye.
     */
    set(list, reads = [], tall = innerHeight) {
      const was = stops.length ? stops[move ? move.i : nearest(y)] : null, free = was && !move && (last(was) || was.end > was.y) && y > was.y + 1
      const held = free ? hold(marks, y, high) : null
      stops = list.map(s => ({ time: 1, ...s, end: s.end ?? s.y })); marks = reads; high = tall
      if (!was || touch) return
      const s = stops.find(s => s.id === was.id), to = find(held, marks, high) ?? (s && !(free && last(s)) && gap(s, y) > 1 ? s.y : y)
      if (Math.abs(to - y) > 1) { move?.done(); move = null; write(to) }
    },
    /** Travel to a stop by name, or be there at once and `past` px further on. Resolves on arrival, or when something else takes over. */
    go(id, { instant = calm, time, past = 0 } = {}) {
      const i = stops.findIndex(s => s.id === id), s = stops[i]
      if (!s) return Promise.resolve()
      if (instant) { move?.done(); move = null; write(s.y + (last(s) ? past : Math.min(past, s.end - s.y))); onTurn(id); return Promise.resolve() }
      return travel(i, { time })
    },
    /** Where the page is, in a form that `go` understands. */
    get place() {
      if (!stops.length) return null
      const s = stops[move ? move.i : nearest(read())]
      return { at: s.id, past: move ? 0 : Math.max(0, Math.round(read() - s.y)) }
    },
    /** While something else is open on top, the page neither steps nor scrolls. It goes on watching the wheel: what is left of a gesture that was meant for the other thing does not count here either. */
    hold(on) { held = on; wave.spend() },
    get y() { return read() },
    /** Name of the stop the page rests at or is travelling to. */
    get at() { return stops.length ? stops[move ? move.i : nearest(read())].id : null },
    get moving() { return !!move || !!touch },
    get stops() { return stops },
    frame(dt) {
      rest(performance.now())
      advance(dt)
      let v = read()
      if (coast && !fingers && !move && (v < coast.y || v > coast.end)) { write(v = v < coast.y ? coast.y : coast.end); coast = null } // the throw ends at the edge of the stretch
      pace += ((v - seen) / Math.max(dt, 0.004) - pace) * 0.5
      // Left between two stops by the scroll bar or by a search in the page: come to rest at the nearest one.
      still = Math.abs(v - seen) < 0.5 && !move && !touch && !fingers ? still + dt : 0
      seen = y = v
      if (still > 0.4 && !calm && !held && inside(v) && gap(stops[nearest(v)], v) > 2) { still = 0; travel(nearest(v)) }
      return v
    },
  }
  return api
}
