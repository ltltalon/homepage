// How things come into the room: they drop onto the desk or the floor, or are hung on the wall, one after the other, and each has some weight.
import { calm, clamp, ease } from '../../gl/engine.js'

const GAP = 0.1 // seconds between two landings

export function createArrivals() {
  const queue = [], under = []
  let wait = 0.5
  const start = p => {
    const { size: [w, h, d], wall, at } = p.place, big = Math.cbrt(w * h * d), flat = h < 0.2
    p.slot.visible = true
    if (calm) return
    under.push({
      p, age: 0, wall, w,
      y: wall ? 0 : flat ? 0.9 : 1.9 + big * 0.35, v: 0, bounce: flat ? 0 : clamp(0.34 - big * 0.05, 0.1, 0.3), hits: 0,
      out: wall ? 1.7 : 0, ov: 0, a: wall ? 0.13 : flat ? 0 : 0.075 * (at[0] % 2 > 0 ? 1 : -1), av: 0,
    })
  }
  const step = (f, dt) => {
    const o = f.p.holder
    f.age += dt
    if (f.wall) { // pushed onto its nail, then it swings out
      f.ov += (-f.out * 210 - f.ov * 27) * dt; f.out += f.ov * dt
      if (f.out < 0.03) { f.av += (-f.a * 130 - f.av * 5.2) * dt; f.a += f.av * dt }
      const r = f.p.place.size[1] / 2
      o.position.set(Math.sin(f.a) * r, r * (1 - Math.cos(f.a)), Math.max(0, f.out)); o.rotation.z = f.a // it hangs from the middle of its upper edge
    } else {
      f.v -= 88 * dt; f.y += f.v * dt
      if (f.y <= 0) { f.y = 0; f.hits++; f.v = f.v < -2.4 ? -f.v * f.bounce : 0 }
      if (f.hits) { f.av += (-f.a * 420 - f.av * 17) * dt; f.a += f.av * dt }
      o.rotation.z = f.a; o.rotation.x = f.a * 0.5; o.position.y = f.y + Math.abs(Math.sin(f.a)) * f.w / 2
    }
    o.scale.setScalar(0.55 + 0.45 * ease(clamp(f.age / 0.13)))
    if (f.age > 1.6 || (f.age > 0.3 && Math.abs(f.a) + Math.abs(f.av) * 0.1 < 0.002 && f.out < 0.004 && f.y === 0 && f.v === 0)) {
      o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.setScalar(1); return false
    }
    return true
  }
  return {
    add(p) { p.slot.visible = false; queue.push(p) },
    get busy() { return queue.length + under.length > 0 },
    /** True while something is in the air, and when something is simply there. */
    update(dt) {
      wait -= dt
      const came = queue.length > 0
      while (queue.length && (wait <= 0 || calm)) { start(queue.shift()); wait = GAP }
      if (!under.length) return came
      const h = Math.min(dt, 0.05) / 4
      for (let i = under.length - 1; i >= 0; i--) { let on = true; for (let n = 0; n < 4 && on; n++) on = step(under[i], h); if (!on) under.splice(i, 1) }
      return true
    },
  }
}
