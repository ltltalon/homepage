// Delivery robot sandbox: the robots at work. At every gate they stand on top of each other, as many as that gate needs at dinner time, so the four piles are a chart of the answer.
// An order is a storey that turns orange. A robot leaves from under the pile, takes the shortest way, the storey goes white again, and it comes home. They keep their distance, queue, and make way for each other.
import * as THREE from 'three'
import { dice, spring } from '../../desk/craft.js'
import { clamp, damp } from '../../gl/engine.js'
import { stuff } from './shelf.js'
import { GATES, HOMES, WAIT, Y } from './sandbox-plan.js'
import { FLAG, LONG, ORANGE, SLOT, WIDE, flagShape, robotShape } from './sandbox-robot.js'

const ROAD = Y.ground + 0.006, DISC = Y.ground + 0.031, CLEAR = 0.5 // where the pile may come down behind one that leaves
const YAW = [0, 0.05, -0.04, 0.02, 0.07, -0.06, 0.03, -0.02, 0.06, -0.05, 0.01] // a pile made by hand; counted from the top, since they come and go at the bottom
const FAST = 3.2, SLOW = 1.15, UP = new THREE.Vector3(0, 1, 0)
const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), at = new THREE.Vector3(), size = new THREE.Vector3(), o = {}

/** A way with round corners that knows where one is after `s`. */
function lane(points, r = 0.26) {
  const p = [points[0]], far = [0], len = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1])
  for (let i = 1; i < points.length - 1; i++) {
    const [a, b, c] = [points[i - 1], points[i], points[i + 1]], u = Math.min(r / len(a, b), 0.5), w = Math.min(r / len(b, c), 0.5)
    for (let k = 0; k <= 5; k++) { const t = k / 5; p.push([0, 1].map(n => (b[n] + (a[n] - b[n]) * u) * (1 - t) ** 2 + 2 * b[n] * t * (1 - t) + (b[n] + (c[n] - b[n]) * w) * t * t)) }
  }
  p.push(points.at(-1)); for (let i = 1; i < p.length; i++) far.push(far[i - 1] + len(p[i - 1], p[i]))
  return {
    long: far.at(-1),
    /** writes the place into `out`, and the direction as [hx, hz] */
    at(s, out) { let i = 1; while (i < p.length - 1 && far[i] < s) i++; const l = far[i] - far[i - 1] || 1, t = clamp((s - far[i - 1]) / l), a = p[i - 1], b = p[i]; out.x = a[0] + (b[0] - a[0]) * t; out.z = a[1] + (b[1] - a[1]) * t; out.hx = (b[0] - a[0]) / l; out.hz = (b[1] - a[1]) / l; return out },
  }
}

/** The storeys that wait for a robot: a band of orange card around the house, one for every robot. */
function bands(orders) {
  const pos = [], nor = [], idx = [], parts = []; let n = 0
  for (const { outline, floor } of orders) {
    const from = n
    outline.forEach((b, i) => {
      const a = outline.at(i - 1), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, x = -(b[1] - a[1]) / l, z = (b[0] - a[0]) / l, e = 0.013, u = [(b[0] - a[0]) / l * e, (b[1] - a[1]) / l * e]
      for (const [p, k] of [[a, -1], [b, 1]]) for (let h = 0; h < 2; h++) { pos.push(p[0] + x * e + u[0] * k, 0, p[1] + z * e + u[1] * k); nor.push(x, 0, z) }
      idx.push(n, n + 2, n + 3, n, n + 3, n + 1); n += 4
    })
    parts.push({ from, to: n, y: Y.ground + (floor + 0.5) * Y.storey, up: spring(3.4, 0.5), was: -1 })
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx)
  const mesh = new THREE.Mesh(g, stuff('card', { color: ORANGE })), p = g.attributes.position; mesh.frustumCulled = false; mesh.receiveShadow = true
  return {
    mesh, parts,
    draw() { let any = false, dirty = false; for (const b of parts) { const h = Math.max(0, b.up.x) * Y.storey * 0.46; any ||= h > 0.001; if (h === b.was) continue; b.was = h; dirty = true; for (let i = b.from; i < b.to; i++) p.setY(i, b.y + (i % 2 ? h : -h)) } p.needsUpdate = dirty; mesh.visible = any },
  }
}

/** `turn`: see gl/turns.js. */
export async function createFleet(calm, turn) {
  const object = new THREE.Group(), r = dice(31), ways = HOMES.map(h => lane(h[3])), orders = [], robots = []
  // how far two ways from one gate are the same: robots on both of them are one queue, also round the corner
  const u = {}, w = {}, forks = ways.map((a, i) => ways.map((c, k) => { if (HOMES[i][0] !== HOMES[k][0]) return 0; if (i === k) return 99; let s = 0; while (s < Math.min(a.long, c.long) && (a.at(s, u), c.at(s, w), Math.hypot(u.x - w.x, u.z - w.z) < 0.2)) s += 0.05; return s })); ways.forEach((l, i) => { l.n = i })
  await turn()
  HOMES.forEach(([gate, need, floors, , outline], home) => {
    for (let k = 0; k < need; k++) {
      const floor = Math.floor(floors * (0.2 + 0.72 * (k + r(0.1, 0.9)) / need)), way = ways[home]
      robots.push({ i: robots.length, gate, way, order: orders.length, stop: Math.max(0.62, way.long - 0.12 - k * (LONG + 0.12)), end: 0 }); orders.push({ outline, floor, home })
    }
  })
  // four of them never go on the pile: they are out all day, one from each gate
  const day = GATES.map((_, gate) => ({ i: robots.length + gate, gate, day: true, end: WAIT[gate][0], aside: WAIT[gate][1], turn: 0, mine: robots.filter(b => b.gate === gate).filter((b, i, l) => l.findIndex(c => c.way === b.way) === i && b.way.long > 3).sort((a, b) => a.i * 7 % 11 - b.i * 7 % 11) }))
  const all = [...robots, ...day], open = bands(orders), gates = GATES.map(([x, z], i) => { const w = robots.find(b => b.gate === i).way.at(0, {}); return { x, z, hx: w.hx, hz: w.hz, lift: spring(3.6, 0.5), tall: spring(1.7, 0.4), pile: [], first: robots.filter(b => b.gate === i).sort((a, b) => b.stop - a.stop) } })
  const paint = stuff('card', { color: '#ffffff', shaded: true }), mesh = (g, n, shadow) => { const m = new THREE.InstancedMesh(g, paint, n); m.castShadow = shadow; m.receiveShadow = true; m.frustumCulled = false; m.count = 0; object.add(m); return m }, shape = robotShape()
  await turn()
  const piles = mesh(robotShape(false), robots.length, true), out = mesh(shape, all.length, false), flags = mesh(flagShape(), all.length + 4, false)
  const spots = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), blot(), all.length); spots.frustumCulled = false; spots.renderOrder = 1; object.add(spots, open.mesh) // those that drive have no real shadow: it would have to be worked out again in every frame
  let dinner = false, awake = false, near = false

  function home(b) { b.state = b.day ? 'wait' : 'home'; b.s = b.end; b.v = b.wait = b.stuck = 0; b.lat = b.day ? b.aside : 0; b.due = false; if (b.day) { b.way = b.mine[0].way; b.stop = b.way.long - 0.2; b.order = b.mine[0].order; b.wait = 0.2 + b.gate * 0.45 } b.a = null }
  function reset() { dinner = awake = false; all.forEach(home); gates.forEach(g => { g.pile = [...g.first]; g.lift.x = g.lift.v = g.lift.to = g.tall.x = g.tall.v = 0 }); open.parts.forEach(b => { b.up.x = b.up.v = b.up.to = 0 }) }
  /** where a robot is, which way it looks, and what it can see there */
  function locate(b, dt) {
    b.way.at(b.s, o); const back = b.state === 'back' ? -1 : 1; b.hx = o.hx * back; b.hz = o.hz * back
    b.x = o.x - o.hz * b.lat; b.z = o.z + o.hx * b.lat // `lat`: how far to the right of the way out
    const goal = Math.atan2(b.hx, b.hz), off = b.a === null ? 0 : Math.atan2(Math.sin(goal - b.a), Math.cos(goal - b.a)); b.a = b.a === null ? goal : b.a + off * (1 - Math.exp(-11 * dt))
  }
  function drive(b, dt, others) {
    if (b.state === 'wait' || b.state === 'door') {
      b.wait -= dt
      if (b.state === 'door' && b.wait < 0.22) { open.parts[b.order].up.to = 0; b.due = false }
      const full = b.state === 'door' && b.wait > -1 && others.some(c => c !== b && c.gate === b.gate && c.state === 'back' && Math.abs(c.s - b.s) < LONG * 1.2 && Math.min(c.s, b.s) < forks[b.way.n][c.way.n])
      if (b.wait <= 0 && full) b.v = 0 // lets those pass that come from further away, but not for ever, or all of them would wait for each other
      else if (b.wait <= 0 && b.state === 'door') { b.state = 'back'; b.stuck = 0 } else if (b.wait <= 0 && others.some(c => c !== b && c.gate === b.gate && Math.abs(c.s - b.s) < 0.8)) b.wait = 0.2; else if (b.wait <= 0) { b.turn = (b.turn + 1) % b.mine.length; const next = b.mine[b.turn]; b.way = next.way; b.order = next.order; b.stop = next.way.long - 0.2; b.state = 'out'; if (!dinner) open.parts[b.order].up.to = 1 }
      b.v = 0; b.lat = damp(b.lat, b.state === 'wait' ? b.aside : 0.19, 7, dt); return locate(b, dt)
    }
    const going = b.state === 'out', left = going ? b.stop - b.s : b.s - b.end; let want = Math.min(b.day && !dinner ? SLOW : FAST, Math.sqrt(9 * Math.max(0, left)) + 0.12), meets = false, next = 0
    b.stuck = b.v < 0.1 ? b.stuck + dt : Math.max(0, b.stuck - dt)
    for (const c of others) {
      if (c === b || c.state === 'wait') continue
      if (c.gate === b.gate) { // one queue: whoever is further along goes first, and where two ways meet they take turns
        const gap = going ? c.s - b.s : b.s - c.s, both = forks[b.way.n][c.way.n]
        if ((c.state === 'back') === going) { if (gap > -0.3 && gap < 1.7 && Math.min(b.s, c.s) < both) meets = true; continue }
        if (Math.abs(gap) < LONG * 0.9 && Math.min(b.s, c.s) < both) next = gap > 0 || (gap === 0 && c.i < b.i) ? 0.18 : -0.18 // side by side, until there is room
        if (gap > 0 || (gap === 0 && c.i < b.i)) if (going ? b.s < both && c.s < both + LONG : b.s < both + 1.4) want = Math.min(want, Math.max(0, (gap - LONG * 1.22) * 4.5))
        continue
      }
      const dx = c.x - b.x, dz = c.z - b.z, ahead = dx * b.hx + dz * b.hz; if (ahead < 0 || ahead > 1.7) continue
      const side = Math.abs(dz * b.hx - dx * b.hz), same = b.hx * c.hx + b.hz * c.hz
      if (same < -0.4) { if (side < 0.62) meets = true; continue }
      if (side > WIDE * 0.92 || (same < 0.6 && (c.i > b.i || b.stuck > 0.9))) continue // where ways cross the lower number goes first, but nobody waits there for ever
      want = Math.min(want, Math.max(0, (ahead - LONG * 1.22) * 4.5))
    }
    const gate = gates[b.gate]; if (!going && !b.day && b.s > 0.62 && b.s < 1.5 && all.some(c => c !== b && c.gate === b.gate && !c.day && c.state !== 'home' && c.s < 0.62)) want = Math.min(want, Math.max(0, (b.s - 0.72) * 4)) // one at a time under the pile
    b.v += clamp(want - b.v, -14 * dt, 7 * dt); b.s += b.v * dt * (going ? 1 : -1)
    b.lat = damp(b.lat, next && b.s > 0.6 ? next : meets && b.s > 0.6 ? (going ? 0.17 : -0.17) : going && left < 0.5 ? 0.19 : b.day && !going && left < 0.6 ? b.aside : 0, 6, dt)
    if (going && b.stop - b.s < 0.02) { b.state = 'door'; b.wait = b.day ? 0.9 : 0.5 }
    if (!going && b.s - b.end < 0.02) { if (b.day) { b.state = 'wait'; b.wait = 1.3 + (b.i % 3) * 0.6 } else { b.state = 'home'; if (b.due) gate.pile.unshift(b); else gate.pile.push(b); gate.lift.x -= 1; return true } }
    locate(b, dt)
  }

  function draw() {
    let n = 0, k = 0, f = 0
    const flag = (x, y, z, a, h) => { q.setFromAxisAngle(UP, a); at.set(FLAG[0], FLAG[1], FLAG[2]).applyQuaternion(q); at.x += x; at.y += y; at.z += z; flags.setMatrixAt(f++, m4.compose(at, q, size.set(1, h, 1))) }
    gates.forEach(g => { const a = Math.atan2(g.hx, g.hz); g.pile.forEach((_, j) => { const y = DISC + (j * (1 + g.tall.x) + Math.max(0, g.lift.x)) * SLOT, turn = a + YAW[(g.pile.length - j) % YAW.length]; piles.setMatrixAt(n++, m4.compose(at.set(g.x, y, g.z), q.setFromAxisAngle(UP, turn), size.setScalar(1))); if (j === g.pile.length - 1) flag(g.x, y, g.z, turn, 1) }) })
    for (const b of all) {
      if (b.state === 'home') continue
      const y = b.s < 0.45 ? DISC : b.s < 0.6 ? DISC + (ROAD - DISC) * (b.s - 0.45) / 0.15 : ROAD
      q.setFromAxisAngle(UP, b.a); out.setMatrixAt(k, m4.compose(at.set(b.x, y, b.z), q, size.setScalar(1))); spots.setMatrixAt(k++, m4.compose(at.set(b.x, y + 0.004, b.z), q, size.set(WIDE * 1.75, 1, LONG * 1.5)))
      flag(b.x, y, b.z, b.a, clamp((b.s - 0.35) * 3, 0.001, 1))
    }
    piles.count = n; out.count = spots.count = k; flags.count = f; for (const m of [piles, out, spots, flags]) { m.instanceMatrix.needsUpdate = true; m.visible = m.count > 0 && (near || m === piles) }
    open.draw()
  }
  reset(); all.forEach(b => locate(b, 1)); draw()

  return {
    object,
    get dinner() { return dinner },
    /** the visitor is near enough to see more than the piles */
    show() { near = true; piles.geometry = shape; draw() },
    /** every gate lets go of all it has, or calls everybody back */
    call(on) {
      dinner = on
      if (calm) { // no driving: the picture of the busiest moment, or of the quiet before
        reset(); dinner = on
        if (on) robots.forEach((b, k) => { b.state = k % 3 ? 'out' : 'back'; b.s = 0.9 + (b.stop - 0.9) * ((k * 0.618) % 1); b.lat = b.state === 'out' ? 0.1 : -0.1; if (b.state === 'out') { const u = open.parts[b.order].up; u.x = u.to = 1 } }), gates.forEach(g => { g.pile = [] })
        all.forEach(b => locate(b, 1)); draw(); return
      }
      open.parts.forEach((b, k) => { b.late = on ? (k * 7 % 46) / 46 * 0.55 : 0; if (!on) b.up.to = 0; else b.wake = true })
      for (const b of robots) { b.due = on; if (on && b.state === 'back' && b.s < b.stop - 0.3) b.state = 'out'; else if (!on && (b.state === 'out' || b.state === 'door')) b.state = 'back' }
    },
    /** a small sign of life: the piles stretch and drop back, one after the other, and four robots set out */
    hello() { awake = true; gates.forEach((g, i) => { g.tall.v = 4.6; g.late = [0.24, 0.36, 0.12, 0][i] }) },
    reset() { reset(); all.forEach(b => locate(b, 1)); draw() },
    /** true while one of the piles moves: only they throw a real shadow */
    step(dt) {
      if (calm || !awake) return false
      let moved = false; const busy = all.filter(b => b.state !== 'home')
      gates.forEach((g, i) => {
        const under = busy.some(b => b.gate === i && !b.day && b.s < CLEAR + (b.state === 'back' ? 0.12 : 0)); g.lift.to = under ? 1 : 0
        if (!under && g.lift.x < 0.3 && g.pile[0]?.due && !busy.some(b => b.gate === i && b.s < 1.1 && b.state === 'back')) { const b = g.pile.shift(); b.state = 'out'; b.s = 0; b.v = 1.9; b.lat = 0; b.a = null; b.stuck = 0; locate(b, dt); g.lift.x += 1; g.lift.to = 1; busy.push(b) }
        if (g.late > 0) g.late -= dt; else if (!g.tall.still) { g.tall.step(dt); if (g.tall.x < 0) { g.tall.x = 0; g.tall.v *= -0.32 } moved = true }
        if (!g.lift.still || g.lift.x !== g.lift.to) { g.lift.step(dt); if (g.lift.x < 0) { g.lift.x = 0; g.lift.v *= -0.3 } if (g.lift.still) g.lift.x = g.lift.to; moved = true }
      })
      for (const b of busy) if (b.state !== 'home' && drive(b, dt, busy)) moved = true
      for (const b of open.parts) { if (b.wake && (b.late -= dt) <= 0) { b.wake = false; b.up.to = 1 } if (!b.up.still) b.up.step(dt); else b.up.x = b.up.to }
      if (dinner && !robots.some(b => b.due)) dinner = false // everybody has been served; they go home by themselves
      draw(); return moved
    },
  }
}

/** a soft dark patch, for under a robot */
function blot() {
  const cv = document.createElement('canvas'), x = cv.getContext('2d'); cv.width = cv.height = 64
  const g = x.createRadialGradient(32, 32, 6, 32, 32, 32); g.addColorStop(0, 'rgba(18,8,6,0.62)'); g.addColorStop(0.55, 'rgba(18,8,6,0.34)'); g.addColorStop(1, 'rgba(18,8,6,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64)
  return new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false })
}
