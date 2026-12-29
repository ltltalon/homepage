// Keychains as what they are: pendulums of three stiff links (cord, ring, leather tag) that touch each other and lie against the thing they hang from.
// Rigid bodies solved on their positions (XPBD), in small steps. Everything here is in the space of that thing; 1 unit = 10 cm.
import * as THREE from 'three'
import { turns } from '../turns.js'

const H = 1 / 480, G = 80
const V = (...a) => new THREE.Vector3(...a)

/**
 * The links as they were measured on the model. Each hangs by its origin. `to`: where the next one hangs. `size`: a box with the same inertia.
 * `balls`: what can be touched, as [x, y, z, radius]; their backs lie in the plane of the leather's back.
 * `twist`: how far a link can turn on the one above it, in radians. `limp`: how little it wants to turn back.
 */
const LINKS = [
  { mass: 0.2, com: [0, -0.45, 0], to: -0.839, size: [0.36, 0.95, 0.1], balls: [[0, -0.22, 0.02, 0.06], [0, -0.68, 0, 0.06]], twist: 0.3, limp: 0.3 },
  { mass: 0.2, com: [0, -0.14, 0], to: -0.256, size: [0.34, 0.34, 0.12], balls: [[-0.09, -0.15, 0, 0.05], [0.09, -0.15, 0, 0.05]], twist: 0.4, limp: 0.4 },
  { mass: 1, com: [0, -0.45, 0.02], to: 0, size: [0.72, 0.8, 0.2], twist: 0.4, limp: 0.3,
    balls: [[-0.1, -0.17, 0.05, 0.1], [0.1, -0.17, 0.05, 0.1], [-0.25, -0.41, 0.06, 0.11], [0, -0.41, 0.09, 0.14], [0.25, -0.41, 0.06, 0.11], [-0.24, -0.56, 0.06, 0.11], [0, -0.58, 0.09, 0.14], [0.24, -0.56, 0.06, 0.11], [-0.08, -0.72, 0.05, 0.1], [0.08, -0.72, 0.05, 0.1]] },
]
const RUB = 1 - Math.exp(-14 * H)
const REACH = 1.62 // from the hook to the middle of the tag

const c = V(), d = V(), e = V(), n = V(), p = V(), o = V(), ra = V(), rb = V(), X = V(), Y = V(), Z = V(), q = new THREE.Quaternion(), qi = new THREE.Quaternion()

/** The angular velocity that an angular impulse `v` causes. */
const give = (B, v, out) => out.copy(v).applyQuaternion(qi.copy(B.q).conjugate()).multiply(B.ii).applyQuaternion(B.q)
const spin = (B, v) => { q.set(v.x, v.y, v.z, 0).multiply(B.q); B.q.set(B.q.x + q.x / 2, B.q.y + q.y / 2, B.q.z + q.z / 2, B.q.w + q.w / 2).normalize() }
/** How easily a body moves at `r` in the direction `n`. */
const loose = (B, r, n) => { c.crossVectors(r, n); return B.im + c.dot(give(B, c, d)) }
const shift = (B, r, n, l) => { B.x.addScaledVector(n, l * B.im); spin(B, give(B, c.crossVectors(r, n).multiplyScalar(l), d)) }
const knock = (B, r, n, l) => { B.v.addScaledVector(n, l * B.im); B.w.add(give(B, c.crossVectors(r, n).multiplyScalar(l), d)) }
/** Moves two bodies towards each other by `far` along `n`, the lighter one more. Without B the other side is fixed. */
function pull(A, a, B, b, n, far, soft = 0) {
  const l = far / (loose(A, a, n) + (B ? loose(B, b, n) : 0) + soft / (H * H))
  shift(A, a, n, l); if (B) shift(B, b, n, -l)
}
const speed = (B, r, out) => out.crossVectors(B.w, r).add(B.v)

/**
 * `hooks`: the points the keychains hang from. `wall`: (x, y, normal) → how far out the thing behind them reaches there; fills in the normal.
 * `free`: 0–1, how long they keep swinging. `turn`: see gl/turns.js.
 */
export async function createChains(hooks, { wall = null, free = 1, turn = turns() } = {}) {
  const chains = hooks.map(at => {
    let y = 0
    return LINKS.map(l => {
      const [w, h, t] = l.size, k = l.mass / 12, com = V(...l.com)
      const body = { ...l, com, im: 1 / l.mass, ii: V(1 / (k * (h * h + t * t)), 1 / (k * (w * w + t * t)), 1 / (k * (w * w + h * h))), to: V(0, l.to, 0).sub(com), top: com.clone().negate(), x: V(at.x, at.y + y, at.z).add(com), q: new THREE.Quaternion(), v: V(), w: V(), px: V(), pq: new THREE.Quaternion(), at: V(), hook: at }
      body.balls = l.balls.map(([x, y, z, r]) => ({ from: V(x, y, z).sub(com), r, off: V(), at: V() }))
      y += l.to
      return body
    })
  })
  const all = chains.flat(), bumps = []
  let held = null, quiet = 0, awake = true, rest = 0

  function tie(A, B) {
    if (A) { ra.copy(A.to).applyQuaternion(A.q); p.copy(A.x).add(ra) } else p.copy(B.hook)
    rb.copy(B.top).applyQuaternion(B.q)
    n.copy(p).sub(o.copy(B.x).add(rb)); const far = n.length()
    if (far > 1e-9) pull(B, rb, A, ra, n.divideScalar(far), far)
  }
  function hang(A, B) {
    tie(A, B)
    // twist: the angle between the two seen along the lower one
    Y.set(0, 1, 0).applyQuaternion(B.q); X.set(1, 0, 0).applyQuaternion(B.q); Z.set(1, 0, 0); if (A) Z.applyQuaternion(A.q)
    Z.addScaledVector(Y, -Z.dot(Y)); if (Z.lengthSq() < 0.02) return
    const angle = Math.atan2(e.crossVectors(Z, X).dot(Y), Z.dot(X)), over = Math.abs(angle) - B.twist
    const w = Y.dot(give(B, Y, d)) + (A ? Y.dot(give(A, Y, e)) : 0)
    for (const [turn, soft] of over > 0 ? [[Math.sign(angle) * over, 0], [angle, B.limp]] : [[angle, B.limp]]) {
      const l = turn / (w + soft / (H * H))
      spin(B, give(B, Y, d).multiplyScalar(-l)); if (A) spin(A, give(A, Y, d).multiplyScalar(l))
    }
  }

  const place = B => { for (const s of B.balls) s.at.copy(s.off.copy(s.from).applyQuaternion(B.q)).add(B.x) }

  function lean(B) {
    for (const s of B.balls) {
      s.at.copy(s.off.copy(s.from).applyQuaternion(B.q)).add(B.x)
      const deep = (wall(s.at.x, s.at.y, n) + s.r - s.at.z) * n.z
      if (deep <= 0) continue
      const push = Math.min(deep, 0.02); pull(B, s.off, null, null, n, push)
      // canvas holds on to leather a little
      e.copy(s.from).applyQuaternion(B.pq).add(B.px); p.copy(s.off).add(B.x).sub(e); p.addScaledVector(n, -p.dot(n)); const slip = p.length()
      if (slip > 1e-7) pull(B, s.off, null, null, p.divideScalar(-slip), Math.min(slip, push * 0.01))
    }
  }

  function meet(A, B) {
    for (const s of A.balls) for (const t of B.balls) {
      n.copy(s.at).sub(t.at); const far = n.lengthSq(), r = s.r + t.r
      if (far >= r * r || far < 1e-9) continue
      const gap = Math.sqrt(far); n.divideScalar(gap)
      const before = speed(A, s.off, e).dot(n) - speed(B, t.off, p).dot(n)
      if (before < -0.6 && bumps.length < 8) bumps.push({ A, a: s.off, B, b: t.off, n: n.clone(), before })
      pull(A, s.off, B, t.off, n, Math.min(r - gap, 0.03))
    }
  }

  function step() {
    for (const B of all) {
      B.v.y -= G * H; B.px.copy(B.x); B.pq.copy(B.q)
      B.x.addScaledVector(B.v, H); spin(B, e.copy(B.w).multiplyScalar(H))
    }
    if (held) {
      const { B, from, to } = held
      ra.copy(from).applyQuaternion(B.q); n.copy(to).sub(o.copy(B.x).add(ra)); const far = n.length()
      if (far > 1e-6) pull(B, ra, null, null, n.divideScalar(far), far, 0.0016)
      if (held.face) { // the hand turns it towards the visitor
        n.set(0, 0, 1).applyQuaternion(B.q).cross(held.face); const turn = n.length()
        if (turn > 1e-6) { n.divideScalar(turn); spin(B, give(B, n, d).multiplyScalar(Math.asin(Math.min(1, turn)) / (n.dot(give(B, n, e)) + 0.004 / (H * H)))) }
      }
    }
    for (const links of chains) { links.forEach((B, i) => hang(links[i - 1], B)); for (let i = links.length - 1; i >= 0; i--) tie(links[i - 1], links[i]) } // down the chain and back up, or the light links in the middle never come to rest
    bumps.length = 0
    if (wall) for (const B of all) lean(B); else if (chains.length > 1) for (const B of all) place(B)
    for (let i = 0; i < chains.length; i++) for (let j = i + 1; j < chains.length; j++) for (const A of chains[i]) for (const B of chains[j]) meet(A, B)
    for (const B of all) {
      B.v.copy(B.x).sub(B.px).divideScalar(H)
      q.copy(B.q).multiply(qi.copy(B.pq).conjugate()); B.w.set(q.x, q.y, q.z).multiplyScalar((q.w < 0 ? -2 : 2) / H)
    }
    // leather on leather bounces a little
    for (const { A, a, B, b, n, before } of bumps) {
      const now = speed(A, a, e).dot(n) - speed(B, b, p).dot(n), more = -0.5 * before - now
      if (more > 0) { const l = more / (loose(A, a, n) + loose(B, b, n)) / Math.max(1, bumps.length * 0.6); knock(A, a, n, l); knock(B, b, n, -l) }
    }
    // links rub on each other
    for (const links of chains) for (let i = links.length - 1; i > 0; i--) {
      const A = links[i - 1], B = links[i]; e.copy(B.w).sub(A.w); const w = e.length(); if (w < 1e-6) continue
      e.divideScalar(w); const l = w * RUB / (e.dot(give(A, e, d)) + e.dot(give(B, e, p)))
      A.w.add(give(A, e, d).multiplyScalar(l)); B.w.add(give(B, e, d).multiplyScalar(-l))
    }
    const air = Math.exp(-(1.45 - free) * H), turn = Math.exp(-(2.6 - free) * H), firm = Math.exp(-9 * H)
    // friction that does not depend on speed brings the last small swings to an end
    for (const B of all) { const h = held?.B === B, v = B.v.length(), w = B.w.length(); B.v.multiplyScalar(Math.min(h ? firm : air, 60 / v) * Math.max(0, 1 - 0.7 * H / v) || 0); B.w.multiplyScalar(Math.min(h ? firm : turn, 60 / w) * Math.max(0, 1 - 0.7 * H / w) || 0) }
  }

  const show = () => { for (const B of all) B.at.copy(B.top).applyQuaternion(B.q).add(B.x) }
  const wake = () => { awake = true; quiet = 0 }
  for (let i = 0; i < 1400; i++) { step(); if (i % 20 === 0) await turn() } // let them come to rest before anybody looks
  show()

  return {
    /** [keychain][link]: `at` and `q` are ready to be copied to what is shown. */
    links: chains, get awake() { return awake }, get held() { return held }, wake,
    /** Returns true while something moves. */
    step(dt) {
      if (!awake) return false
      rest = Math.min(rest + dt, 1 / 24)
      for (; rest >= H; rest -= H) step()
      show()
      const busy = held || all.some(B => B.v.lengthSq() > 0.0016 || B.w.lengthSq() > 0.006)
      quiet = busy ? 0 : quiet + dt
      if (quiet > 0.35) { awake = false; for (const B of all) { B.v.set(0, 0, 0); B.w.set(0, 0, 0) } }
      return true
    },
    /** Air that moves with the velocity `v` and takes them along. */
    wind(v, k, dt) { const s = 1 - Math.exp(-k * dt); wake(); for (const B of all) B.v.addScaledVector(e.copy(v).sub(B.v), s) },
    /** A hand swept past: from one ray to the next one in `dt` seconds. */
    brush(from, to, dt) {
      let most = 0
      for (const links of chains) for (const B of links) {
        let best = 0, ball = null, along = 0
        for (const s of B.balls) for (let i = 0; i <= 4; i++) {
          const f = i / 4; d.copy(from.direction).lerp(to.direction, f).normalize(); o.copy(from.origin).lerp(to.origin, f)
          const t = c.copy(s.at.copy(s.from).applyQuaternion(B.q).add(B.x)).sub(o).dot(d), gap = c.addScaledVector(d, -t).length(), w = Math.min(1, Math.max(0, (0.5 - gap) / 0.36))
          if (w > best) { best = w; ball = s; along = t }
        }
        if (!ball) continue
        e.copy(to.origin).addScaledVector(to.direction, along).sub(o.copy(from.origin).addScaledVector(from.direction, along)).divideScalar(dt).clampLength(0, 26)
        ra.copy(ball.from).multiplyScalar(0.25).applyQuaternion(B.q); e.sub(speed(B, ra, p)); const v = e.length(); if (v < 0.3) continue
        const k = (1 - Math.exp(-20 * best * dt)) * v; most = Math.max(most, k)
        e.divideScalar(v); knock(B, ra, e, k / loose(B, ra, e))
      }
      if (most > 0.02) wake()
      return most
    },
    /** What a ray meets first: { B, chain, link, point, far } */
    pick(ray, wide = 0.03) {
      let best = null
      chains.forEach((links, chain) => links.forEach((B, link) => {
        for (const s of B.balls) {
          c.copy(s.from).applyQuaternion(B.q).add(B.x)
          const t = d.copy(c).sub(ray.origin).dot(ray.direction), gap = d.addScaledVector(ray.direction, -t).length(), r = s.r + wide
          if (gap < r && (!best || t - s.r < best.far)) best = { B, chain, link, far: t - s.r, point: ray.origin.clone().addScaledVector(ray.direction, t - Math.sqrt(r * r - gap * gap) * 0.5) }
        }
      }))
      return best
    },
    grab(hit) { const { B, point } = hit; held = { ...hit, from: point.clone().sub(B.x).applyQuaternion(qi.copy(B.q).conjugate()), to: point.clone(), over: 0 }; wake() },
    /** Where the hand is now, and the side it shows the keychain to. What lies beyond the length of the chain only pulls (`held.over`). */
    lead(point, face) {
      if (!held) return
      const room = held.link === 2 ? REACH : held.link ? 1 : 0.6, far = held.to.copy(point).sub(held.B.hook).length()
      held.over = Math.max(0, far - room); if (far > room) held.to.multiplyScalar((room + Math.min(0.12, held.over * 0.15)) / far)
      held.to.add(held.B.hook); held.face = face; wake()
    },
    drop() { held = null },
  }
}
