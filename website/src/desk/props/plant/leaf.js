// One leaf of the plant: a long stalk that goes over into the rib of a broad blade. The blade is folded along the rib, wavy at the edge, and torn here and there between its veins, as the wind does it.
import * as THREE from 'three'
import { dice } from '../../craft.js'

const lerp = (a, b, t) => a + (b - a) * t, soft = (a, b, x) => THREE.MathUtils.smoothstep(x, a, b)
const ROWS = 30, COLS = 5 // of the blade: along it, and on either side of the rib

/** How wide the blade is along its length, 0–1: a round shoulder, widest below the middle, a drawn-out tip. */
const outline = u => Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(u, 0.6))), 0.62) * (1 - 0.12 * u)

/**
 * `way`: the direction it leans, in degrees around y · lean: how far, at the foot · arch: how much further it bends until the tip, both in degrees · stalk, blade: lengths · wide: of the blade
 * `twist`: the blade turned around its rib · rolled: 0–1, a young leaf that has not opened yet · old: 0–1, yellow at the rim · foot: where it comes out of the ground
 * Returns { pos, nor, uv, col, skin, weight, index, joints }: joints are the points it can bend at, from the ground up.
 */
export function leaf({ way, lean, arch, stalk, blade, wide, twist = 0, rolled = 0, old = 0, foot, seed }) {
  const roll = dice(seed), out = new THREE.Vector3(Math.sin(way * Math.PI / 180), 0, Math.cos(way * Math.PI / 180)), side = new THREE.Vector3(out.z, 0, -out.x), rad = Math.PI / 180, all = stalk + blade
  // the line of the stalk and the rib, in small steps
  const N = 90, P = [new THREE.Vector3(...foot)], T = []
  const slope = s => { const k = s / all, b = Math.max(0, (s - stalk * 0.8) / (all - stalk * 0.8)); return (lean + arch * (0.16 * k + 0.84 * Math.pow(b, 1.35))) * rad }
  for (let i = 0; i <= N; i++) { const a = slope(i / N * all), t = new THREE.Vector3(0, Math.cos(a), 0).addScaledVector(out, Math.sin(a)); T.push(t); if (i < N) P.push(P[i].clone().addScaledVector(t, all / N)) }
  const at = s => { const k = Math.min(N - 1e-6, Math.max(0, s / all * N)), i = Math.floor(k); return { p: P[i].clone().lerp(P[i + 1], k - i), t: T[i].clone().lerp(T[i + 1], k - i).normalize() } }
  const g = { pos: [], uv: [], col: [], skin: [], weight: [], index: [] }, c = new THREE.Color(), hue = roll(-0.012, 0.012), light = roll(-0.025, 0.03)

  // it bends at the ground, halfway up the stalk, where the blade begins, and in the middle of the blade
  const J = [0, stalk * 0.5, stalk * 0.98, stalk + blade * 0.42], joints = J.map(s => at(s).p)
  // a smooth change over from one bone to the next, centred on the joint
  const weigh = s => { for (let k = 1; k < 4; k++) { const reach = Math.min(J[k] - J[k - 1], (J[k + 1] ?? all) - J[k]) * 0.48; if (Math.abs(s - J[k]) < reach) return [k - 1, k, soft(-reach, reach, s - J[k])] } let k = 0; while (k < 3 && s > J[k + 1]) k++; return [k, k, 0] }
  const vertex = (p, u, v, s, col) => { g.pos.push(p.x, p.y, p.z); g.uv.push(u, v); g.col.push(col.r, col.g, col.b); const [a, b, w] = weigh(Math.min(all, Math.max(0, s))); g.skin.push(a, b, 0, 0); g.weight.push(1 - w, w, 0, 0); return g.pos.length / 3 - 1 }

  /* ---------- stalk and rib ---------- */
  const K = 7, rings = 26
  for (let i = 0; i <= rings; i++) {
    const s = i / rings * (stalk + blade * 0.94), { p, t } = at(s), n = new THREE.Vector3().crossVectors(side, t).negate(), k = s / stalk, r = s < stalk ? lerp(0.15, 0.062, Math.pow(k, 0.55)) : lerp(0.062, 0.008, Math.pow((s - stalk) / (blade * 0.94), 0.8)), below = s < stalk ? 0 : 0.8
    c.setHSL(0.23 + hue, 0.36, lerp(0.46, 0.62, Math.min(1, k * 1.6)))
    for (let j = 0; j < K; j++) { const a = j / K * Math.PI * 2, x = Math.cos(a), y = Math.sin(a) * (y0 => (y0 > 0 ? 0.62 : 1))(Math.sin(a)); vertex(p.clone().addScaledVector(side, x * r).addScaledVector(n, y * r - below * r), -2, 0, s, c) } // flat on its upper side, like a channel
    if (i) for (let j = 0; j < K; j++) { const a = (i - 1) * K + j, b = (i - 1) * K + (j + 1) % K; g.index.push(a, a + K, b, b, a + K, b + K) }
  }

  /* ---------- blade ---------- */
  const rows = Array.from({ length: ROWS + 1 }, (_, i) => Math.pow(i / ROWS, 1.22)) // closer together at the round foot
  for (const hand of [-1, 1]) {
    // where it is torn: at which height, and how deep; the pieces between two tears hang a little differently
    const tears = rolled > 0.5 ? [] : [roll(0.3, 0.42), roll(0.5, 0.6), roll(0.66, 0.76)].filter(() => roll() > 0.38 - old * 0.3).map(u => ({ row: Math.round(u * ROWS), deep: roll(0.3, 0.7) }))
    const pieces = [0, ...tears.map(x => x.row), ROWS].slice(0, -1).map(() => ({ hang: roll(-0.16, 0.1), slip: roll(-0.012, 0.012) })), wave = roll(0, 6.28), waves = roll(2.2, 3.4)
    let piece = 0, last = null
    rows.forEach((u, i) => {
      const cut = tears.find(x => x.row === i), copies = cut ? [piece, piece + 1] : [piece], s0 = stalk + u * blade, { p, t } = at(s0), half = Math.max(0.004, outline(u) * wide / 2)
      copies.forEach((k, copy) => {
        const { hang, slip } = pieces[k] ?? pieces.at(-1), depth = cut?.deep ?? 0.4, row = [], tear = cut ? (copy ? 1 : -1) * 0.012 : 0
        for (let j = 0; j <= COLS; j++) {
          const v = j / COLS, loose = soft(depth * 0.8, 1, v), turn = (twist * rad) * soft(0, 0.25, u), fold = lerp(0.62, 0.22, soft(0, 0.7, u)) + 0.25 * soft(0.75, 1, u) // steeper at the foot and at the tip
          const x = v * half, lift = half * (Math.sin(fold) * v - 0.34 * v * v) + half * 0.13 * v * v * Math.sin(u * waves * 6.28 + wave) + Math.sin(hang * loose) * x, along = (slip * loose + tear * loose) * blade + v * v * half * 0.12 // veins sweep forward
          let X = x * Math.cos(fold * 0.6) * hand, Y = lift
          if (rolled) { const a = v * lerp(3.6, 2.2, u) * rolled, r = half * 0.34 * (1 - 0.35 * u) + 0.03; X = lerp(X, Math.sin(a) * r * hand * (hand > 0 ? 1 : 0.8), rolled); Y = lerp(Y, (1 - Math.cos(a)) * r, rolled) }
          const n = new THREE.Vector3().crossVectors(side, t).negate(), q = new THREE.Vector3().copy(p).addScaledVector(t, along)
          const cx = Math.cos(turn), sx = Math.sin(turn); q.addScaledVector(side, X * cx - Y * sx).addScaledVector(n, X * sx + Y * cx)
          const edge = Math.pow(v, 3) * old * soft(0.1, 0.9, u + roll(-0.2, 0.2))
          c.setHSL(0.302 + hue - edge * 0.16, lerp(0.34, 0.5, edge) + rolled * 0.12, lerp(0.25, 0.44, edge) + light + rolled * 0.1 + (1 - v) * 0.012)
          row.push(vertex(q, u + along / blade, v * hand, s0, c))
        }
        if (last && !(copy === 1)) for (let j = 0; j < COLS; j++) { const [a, b, d, e] = [last[j], last[j + 1], row[j], row[j + 1]]; hand > 0 ? g.index.push(a, d, b, b, d, e) : g.index.push(a, b, d, b, e, d) }
        last = row
      })
      if (cut) piece++
    })
  }
  return { ...g, joints }
}
