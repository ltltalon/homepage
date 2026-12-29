// The shelf on the wall, to the left of the relief: two ladders of bent wire, four thin boards, and on them what somebody who makes things in 3D keeps within reach.
// Everything answers to a touch in its own way. The teapot changes what it is made of, the ball jumps out of its ring, the camera takes a picture.
import * as THREE from 'three'
import { brick, extent, feel, part, puppet, sees, set, shaded, spring, ware, whole } from '../craft.js'
import { teapot } from './shelf/teapot.js'
import { book, box, burst, camera, chips, ladder, rolls, solids, trailer } from './shelf/things.js'

const X = 2, LOW = -3.55, HIGH = 3.55, BACK = 0.07, FRONT = 1.7, RUNG = 0.53
const BOARDS = [0, 4, 7, 11].map(k => LOW + 0.36 + k * RUNG), T = 0.1, DEEP = 1.52, MID = BACK + 0.05 + DEEP / 2 // heights of the boards, their thickness and depth
const CUBE = -14, AXIS = new THREE.Vector3(0, 0, 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), CUBE * Math.PI / 180) // which way it is turned, and what it rolls around
const BOOKS = [[0.25, 1.62, 1.12, 0x46586a], [0.17, 1.44, 1.02, 0xd8d0be], [0.33, 1.72, 1.2, 0x7f8c74], [0.14, 1.36, 1.0, 0x2b2d33], [0.21, 1.56, 1.1, 0xb8ab93], [0.29, 1.5, 1.08, 0x8fa3ab], [0.16, 1.66, 1.14, 0xe9e2d2]]

export default async ({ renderer, calm, place, turn: pause }) => {
  const top = i => BOARDS[i] + T / 2, still = [], moving = {}

  /* ---------- the shelf itself ---------- */
  const rungs = Array.from({ length: 13 }, (_, k) => LOW + 0.36 + k * RUNG)
  for (const s of [-1, 1]) still.push(ladder(s * X, LOW, HIGH, BACK, FRONT, rungs))
  BOARDS.forEach((y, i) => {
    still.push(part(brick(X * 2 - 0.12, T, DEEP, 0.012, [32, 1, 10]), { wood: 'x', of: 'ply', stack: ['y', T], color: 0xf0d9b4, rough: 0.66, shift: i * 0.23, at: [0, y, MID] }))
    for (const s of [-1, 1]) still.push(part(brick(0.05, 0.12, DEEP - 0.1, 0.008), { color: 0xf3efe6, rough: 0.42, at: [s * (X - 0.055), y - 0.02, MID] })) // the clip that holds it on its rung
  })
  await pause()

  /* ---------- what is on it ---------- */
  // below: books, one of them leaning, and the camera on two that lie down
  let x = -1.83
  for (const [i, [w, h, d, color]] of BOOKS.entries()) {
    const lean = i === BOOKS.length - 1 ? 0.17 : 0, at = [x + w / 2 + lean * 0.85, top(0), MID - 0.12]
    x += w + 0.012; moving['book' + i] = { geo: whole(set(set(book(w, h, d, color), { turn: [0, 0, lean * 180 / Math.PI] }), { at: [at[0], at[1] + lean * w / 2, at[2]] })), at: [at[0], at[1], at[2] + d / 2] }; await pause()
  }
  const pile = [[0.24, 1.3, 1.0, 0x9aa89a, 4], [0.16, 1.2, 0.92, 0x5d6f86, -7]]
  let y = top(0)
  for (const [w, h, d, color, turn] of pile) { still.push(set(set(set(book(w, h, d, color), { at: [0, -h / 2, 0] }), { turn: [0, 0, 90] }), { turn: [0, turn, 0], at: [1.12, y + w / 2, MID - 0.05] })); y += w }
  moving.camera = { geo: whole(set(camera(), { turn: [0, 14, 0], at: [1.1, y, MID + 0.04] })), at: [1.1, y, MID + 0.04] }

  // samples of materials, and the teapot
  await pause(); const rack = chips(), rx = -0.9
  still.push(set(rack.foot, { at: [rx, top(1), MID + 0.1] }))
  rack.all.forEach(({ at, geo }, i) => { moving['chip' + i] = { geo: set(geo, { at: [rx, top(1), MID + 0.1] })[0], at: [rx + at[0], top(1) + at[1], MID + 0.1] } })
  await pause(); const pot = teapot([0.87, top(1), MID + 0.1], 0.35); await pause()

  // the four solids
  const { cube, cone, ring, ball } = solids(), stand = (name, geo, px, pz, turn = 0) => { const at = [px, top(2), pz]; moving[name] = { geo: set(geo, { turn: [0, turn, 0], at })[0], at } }
  stand('cube', cube, -1.12, MID - 0.1, CUBE); stand('cone', cone, -0.18, MID + 0.12); stand('ring', ring, 0.92, MID + 0.02); stand('ball', ball, 0.92, MID + 0.02)
  moving.ball.at = [0.92, top(2) + 0.42, MID + 0.02]; moving.cube.at[1] += 0.38

  // on top: a plant that hangs down on the open side, papers in a box, rolled drawings
  await pause(); const green = trailer([[-100, 2.5], [-62, 1.7], [-20, 1.15], [28, 0.75], [-150, 0.9], [100, 0.5]]), px = -1.38, pz = MID + 0.16
  still.push(set(green.pot, { at: [px, top(3), pz] }))
  green.vines.forEach(({ at, geo }, i) => { moving['vine' + i] = { geo: whole(set(geo, { at: [px, top(3), pz] })), at: [px + at[0], top(3) + at[1], pz + at[2]] } })
  still.push(set(box(1.02, 0.74, 1.2), { at: [1.18, top(3), MID] }), set(rolls([[-0.44, 0.115, 0.115, 1.4], [-0.2, 0.1, 0.1, 1.3], [-0.325, 0.29, 0.095, 1.36]]), { at: [0.5, top(3), MID + 0.02] }))

  await pause()
  const parts = [...still.flat(Infinity).filter(Boolean), ...Object.values(moving).map(m => m.geo)]
  await shaded(renderer, [...parts, ...pot.parts], { walls: [[[0, 0, 0], [0, 0, 1], 9]], dark: 0.3, only: parts.filter(g => g !== moving.cube.geo) }) // the cube is rolled over, its shade would roll with it
  await shaded(renderer, pot.parts, { walls: [[[0.87, top(1), MID], [0, 1, 0], 4]], dark: 0.3 }) // it turns, so its shade must be the same all round

  await pause(); const material = ware(), glow = material.userData.glow, doll = puppet({ rest: { geo: whole(still) }, ...moving }, material), object = new THREE.Group()
  const star = burst([1.1 + 0.355 * Math.cos(0.244) + 0.21 * Math.sin(0.244), y + 0.51, MID + 0.04 - 0.355 * Math.sin(0.244) + 0.21 * Math.cos(0.244)])
  object.add(doll.mesh, pot.build(), star.object)

  /* ---------- what they do ---------- */
  // each reaction is a few springs that write into the parts; it runs until they have come to rest
  const acts = new Map(), act = (name, make) => { const a = acts.get(name) ?? make(); acts.set(name, a); a.on = true; return a }, home = k => doll.node(k).userData.home
  const vines = () => act('plant', () => { const list = green.vines.map((_, i) => spring(1.1 + i * 0.13, 0.12)); return { springs: list, write: () => list.forEach((s, i) => { doll.node('vine' + i).rotation.set(s.x * 0.7, 0, s.x) }) } })
  let turnBook = 2, flash = 0, ready = 0

  function touch(name, st) {
    if (name === 'teapot') { pot.tap(st, calm); return }
    if (name === 'camera') { ready = 0.55; flash = 0; act(name, () => { const s = spring(4.2, 0.3); return { springs: [s], write: () => { const n = doll.node('camera'); n.position.y = home('camera').y + Math.max(0, s.x) * 0.9; n.rotation.set(-s.x * 0.5, 0, s.x * 0.35) } } }).springs[0].v += 1.5 }
    if (name === 'books') { const k = 'book' + turnBook; turnBook = (turnBook + 3) % 6; act(k, () => { const s = spring(1.7, 0.42); return { springs: [s], write: () => { doll.node(k).rotation.x = Math.max(-0.02, s.x) } } }).springs[0].v += 4.4 }
    if (name === 'chips') act(name, () => {
      const list = rack.all.map((_, i) => spring(2.6, 0.32)), wait = list.map(() => 0)
      return { springs: list, wait, write: () => list.forEach((s, i) => { doll.node('chip' + i).rotation.set(-s.x * 0.5, s.x, 0) }) }
    }).wait.forEach((_, i, w) => { w[i] = 0.001 + i * 0.055 })
    if (name === 'plant') vines().springs.forEach((s, i) => { s.v += (i % 2 ? -1 : 1) * (1.5 - i * 0.1) })
    if (name === 'cube') act(name, () => { const up = spring(2.5, 0.3), roll = spring(1.5, 0.62); return { springs: [up, roll], write: () => { const n = doll.node(name); n.position.y = home(name).y + Math.max(0, up.x) + 0.157 * Math.abs(Math.sin(roll.x * 2)); n.quaternion.setFromAxisAngle(AXIS, -roll.x) } } }).springs.forEach((s, i) => { if (i) s.to += Math.PI / 2; else s.v += 5.4 })
    if (name === 'cone') act(name, () => { const tip = spring(1.9, 0.1); let a = 0; return { springs: [tip], step: dt => { a += dt * 9 }, write: () => { const n = doll.node(name); n.rotation.set(Math.cos(a) * tip.x, 0, Math.sin(a) * tip.x) } } }).springs[0].v += 2.6
    if (name === 'ball') act(name, () => { const up = spring(1.55, 0.2), dip = spring(3.4, 0.24); return { springs: [up, dip], write: () => { doll.node('ball').position.y = home('ball').y + Math.abs(up.x); doll.node('ring').rotation.set(dip.x * 0.12, 0, dip.x * 0.1) } } }).springs.forEach((s, i) => { s.v += [7.4, 2.4][i] })
    if (calm) for (const a of acts.values()) for (const s of a.springs) { s.x = s.to; s.v = 0 }
  }

  const z = MID, spot = extent(place), hit = [
    feel('teapot', [1.9, 1.05, 1.2], [0.95, top(1) + 0.5, z]), feel('chips', [1.9, 0.8, 0.8], [rx, top(1) + 0.4, z + 0.1]), feel('books', [1.75, 1.75, 1.2], [-1, top(0) + 0.87, z]), feel('camera', [1.3, 1.1, 1], [1.1, top(0) + 0.55, z]),
    feel('cube', [0.9, 0.9, 0.9], [-1.12, top(2) + 0.42, z]), feel('cone', [0.8, 1.02, 0.8], [-0.18, top(2) + 0.5, z + 0.1]), feel('ball', [0.92, 0.9, 0.92], [0.92, top(2) + 0.44, z]), feel('plant', [1.1, 1.3, 1.2], [px, top(3) + 0.3, pz]), feel('plant', [0.45, 2.2, 0.9], [-1.95, top(3) - 1, pz]),
  ]
  return {
    object, hit,
    tap(h, st) { touch(h.object.userData.name, st); return true },
    update(st) {
      if (!sees(st, spot)) return false
      const dt = Math.min(st.dt, 1 / 30)
      if (ready > 0) { ready -= dt; if (ready <= 0) flash = 1 }
      flash = flash > 0.01 ? flash * Math.exp(-dt * 8) : 0; star.set(flash)
      glow[0].setRGB(1, 0.98, 0.94).multiplyScalar(flash * 9); glow[1].setRGB(1, 0.06, 0.03).multiplyScalar(ready > 0 || flash > 0.2 ? 3.4 : 0)
      let moved = pot.update(dt, st.night)
      if (!calm && (st.gust > 0.03 || acts.get('plant')?.on)) vines().springs.forEach((s, i) => { s.to = st.gust > 0.03 ? st.gust * (0.24 - i * 0.02) : 0 }) // the breath of somebody rushing past
      for (const a of acts.values()) {
        if (!a.on) continue
        a.wait?.forEach((w, i) => { if (w > 0 && (a.wait[i] -= dt) <= 0) { a.wait[i] = 0; a.springs[i].v += 11 } })
        for (const s of a.springs) s.step(dt)
        a.step?.(dt); a.write(); moved = true
        a.on = !(a.springs.every(s => s.still) && !a.wait?.some(w => w > 0))
      }
      if (moved) doll.follow()
      return moved && st.gust < 0.05 // while the camera is on its way nobody looks at their shadows
    },
  }
}
