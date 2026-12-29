// The delivery robot from the sandbox: six wheels, a flag, rolled drawings on the back, and under the lid the neighbourhood it works in.
// Here is what it looks like, and how it moves in itself: wheels, lid, eyes, and a body on springs. Where it drives is up to way.js; after the last room src/arch/guide.js takes over.
import * as THREE from 'three'
import { box, dice, drum, mesh, plate, put, slab, spring, tint, tube, turned } from '../desk/craft.js'
import { clamp, damp, ease, lerp, span } from '../gl/engine.js'
import { paint } from '../desk/kit.js'

const R = 0.44 // wheels
const HINGE = [0, 1.66, -1.36]
const EYE = 1.215 // height of the eyes

/** A body that gets a little narrower towards the wheels. */
function tub(w, h, d, r, taper, o) {
  const g = slab(plate(w, d, r, 8), h, { bevel: 0.05, curve: 6 }), p = g.attributes.position
  for (let i = 0; i < p.count; i++) { const k = lerp(taper, 1, clamp(p.getY(i) / h)); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * lerp(taper + 0.05, 1, clamp(p.getY(i) / h))) }
  g.computeVertexNormals()
  return put(g, o)
}
/** The 0 of the index, as a number plate. */
function nought(o) {
  const s = new THREE.Shape(), hole = new THREE.Path()
  s.absellipse(0, 0, 0.3, 0.23, 0, Math.PI * 2); hole.absellipse(0, 0, 0.15, 0.075, 0, Math.PI * 2, true); s.holes = [hole]
  return slab(s, 0.03, { bevel: 0.006, curve: 20, ...o })
}
/** Two wings, seen from below. */
const bird = (k, o) => slab([[0, -0.03], [0.05, 0.02], [0.17, 0.05], [0.075, 0.055], [0, 0.03], [-0.075, 0.055], [-0.17, 0.05], [-0.05, 0.02]].map(([x, y]) => [x * k, y * k]), 0.008, { bevel: 0, ...o })
const PAINTED = { color: 'orange', shade: -0.05 } // in full sun the plain orange would wash out

export default async ctx => {
  const object = new THREE.Group(), car = new THREE.Group(), sprung = new THREE.Group()
  object.add(car); car.add(sprung)

  /* ---------- body ---------- */

  const sides = f => [-1, 1].flatMap(f)
  sprung.add(mesh([
    tub(2.02, 0.9, 2.86, 0.4, 0.86, { at: [0, 0.74, 0], ...PAINTED }),
    box(1.5, 0.26, 2.5, { at: [0, 0.52, 0], color: 'ink' }, 0.08),
    box(1.3, 0.46, 0.14, { at: [0, 0.99, 1.305], turn: [8, 0, 0], color: 'ink' }, 0.07, 3), // face
    box(1.66, 0.13, 0.2, { at: [0, 0.72, 1.26], color: 'paper' }, 0.05, 2), // bumper
    box(1.5, 0.12, 0.1, { at: [0, 1.32, -1.4], color: 'rust' }, 0.04),
    sides(x => [
      nought({ at: [x * 0.945, 1.22, -0.42], turn: [0, 0, x * -98.9], color: 'paper' }), // the sides lean out a little
      box(0.03, 0.05, 0.62, { at: [x * 0.945, 1.2, 0.42], color: 'ink' }, 0.012), // a vent
      box(0.03, 0.05, 0.62, { at: [x * 0.938, 1.08, 0.42], color: 'ink' }, 0.012),
      box(0.12, 0.1, 1.95, { at: [x * 0.79, R - 0.05, 0], color: 'ink' }, 0.04), // rocker that carries the wheels
      drum(0.06, 0.2, { at: [x * 0.62 - 0.1, 1.66, -1.38], turn: [0, 0, -90], color: 'ink' }, 0.015, 14), // hinge
    ]),
  ]))
  await ctx.turn()

  /* ---------- lid ---------- */

  const lid = new THREE.Group(); lid.position.set(...HINGE)
  const top = o => ({ ...o, at: [o.at[0] - HINGE[0], o.at[1] - HINGE[1], o.at[2] - HINGE[2]] })
  lid.add(mesh([
    slab(plate(2.06, 2.9, 0.42, 8), 0.26, top({ bevel: 0.07, curve: 6, at: [0, 1.67, 0], ...PAINTED })),
    slab(plate(1.86, 2.68, 0.34), 0.04, top({ at: [0, 1.64, 0], color: 'sea' })), // the sky over the town, with the birds that fly through all of Talon's renderings
    [[-0.42, 0.62, 1.15], [-0.14, 0.86, 0.8], [0.34, 0.5, 1], [0.52, 0.72, 0.7], [0.1, 0.3, 0.75]].map(([x, z, k]) => bird(k, top({ at: [x, 1.636, z], color: 'ink' }))),
    box(0.62, 0.05, 0.12, top({ at: [0, 1.915, 1.18], color: 'ink' }), 0.02), // handle
    box(0.7, 0.008, 0.48, top({ at: [0.42, 1.928, -0.5], turn: [0, -7, 0], color: 'paper' }), 0.003), // delivery note
    ...[0, 1, 2, 3].map(k => box(k === 3 ? 0.2 : 0.52, 0.004, 0.035, top({ at: [0.42 - (k === 3 ? 0.17 : 0), 1.935, -0.63 + k * 0.09], turn: [0, -7, 0], color: 'ink' }), 0.001)),
  ]))
  sprung.add(lid)
  await ctx.turn()

  /* ---------- what it carries ---------- */

  // The neighbourhood of the sandbox, small: it rises when the lid opens.
  const town = new THREE.Group(), some = dice(11)
  town.add(mesh([
    slab(plate(1.72, 2.52, 0.28), 0.05, { color: 0x86a86c }),
    box(1.5, 0.012, 0.09, { at: [0, 0.048, 0.2], turn: [0, 6, 0], color: 'paper' }, 0.002), box(0.09, 0.012, 2.2, { at: [0.12, 0.048, 0], turn: [0, 4, 0], color: 'paper' }, 0.002),
    [[-0.52, -0.92, 0.7], [0.02, -0.95, 0.82], [0.55, -0.9, 0.62], [-0.55, -0.45, 0.58], [0.5, -0.42, 0.74], [-0.5, 0.02, 0.66], [0.55, 0.02, 0.5], [-0.56, 0.5, 0.52], [-0.1, 0.62, 0.4], [0.5, 0.52, 0.56], [-0.42, 0.96, 0.34], [0.34, 0.98, 0.42]].map(([x, z, h]) => {
      const w = some(0.34, 0.44), o = { at: [x, 0.04, z], turn: [0, 4, 0], color: 'paper' }
      return [box(w, h, 0.15, o, 0.012), box(w * 0.42, h + 0.05, 0.22, o, 0.012)]
    }),
  ]))
  sprung.add(town)
  await ctx.turn()

  const roll = (r, len, color, band, o) => {
    const turnsOf = [1, 0.7, 0.42].map((k, i) => turned([[r * k - 0.012, i * 0.012], [r * k, i * 0.012], [r * k, len - i * 0.03], [r * k - 0.012, len - i * 0.03], [r * k - 0.012, i * 0.012]], { color, shade: i * -0.06 }, 22))
    return [...turnsOf, turned([[r, 0], [r + 0.014, 0], [r + 0.014, 0.06], [r, 0.06]], { at: [0, len * 0.74, 0], color: band }, 22)].map(g => put(g, o))
  }
  sprung.add(mesh([
    roll(0.15, 1.9, 'paper', 'blue', { at: [-0.3, 0.86, -1.6], turn: [-5, 0, 3] }),
    roll(0.135, 2.15, 'sea', 'ink', { at: [0.02, 0.86, -1.62], turn: [-7, 0, -1] }),
    roll(0.12, 1.75, 'paper', 'rust', { at: [0.31, 0.86, -1.6], turn: [-4, 0, -5] }),
  ], paint(0xffffff, { rough: 0.9, vertexColors: true, side: THREE.DoubleSide })))
  sprung.add(mesh([ // the rack they stand in
    box(1.0, 0.34, 0.42, { at: [0, 0.76, -1.6], color: 'ink' }, 0.06, 2),
    box(1.02, 0.05, 0.4, { at: [0, 1.42, -1.6], turn: [-6, 0, 0], color: 'ink' }, 0.02),
  ]))

  await ctx.turn()

  /* ---------- flag, eyes, wheels ---------- */

  const flag = new THREE.Group(); flag.position.set(-0.78, 0.95, -1.52)
  flag.add(mesh([
    tube([[0, 0, 0], [0, 1, 0], [0, 2.06, 0]], 0.02, { sides: 8, seg: 4, color: 'ink' }),
    drum(0.038, 0.08, { at: [0, 2.04, 0], ...PAINTED }, 0.02, 12),
    slab([[0, 0], [0.7, 0.19], [0, 0.4]], 0.014, { bevel: 0.004, at: [0.015, 1.6, 0], turn: [90, 0, 0], ...PAINTED }),
  ], paint(0xffffff, { rough: 0.8, vertexColors: true, side: THREE.DoubleSide })))
  sprung.add(flag)

  const eyes = [-1, 1].map(x => {
    const eye = new THREE.Mesh(tint(put(new THREE.CircleGeometry(0.125, 28)), 'paper'), paint(0xfff6ec, { rough: 0.5, emissive: 0xfff0dc, emissiveIntensity: 0.55 }))
    eye.position.set(x * 0.32, EYE, 1.41); eye.rotation.x = THREE.MathUtils.degToRad(8)
    sprung.add(eye); return eye
  })

  const wheel = mesh([
    turned([[0.27, 0], [0.4, 0], [0.43, 0.03], [R, 0.07], [R, 0.27], [0.43, 0.31], [0.4, 0.34], [0.27, 0.34]], { color: 'ink' }, 36),
    turned([[0.29, 0.31], [0.27, 0.28], [0.12, 0.25], [0.1, 0.3], [0, 0.3]], { color: 'paper' }, 30),
    turned([[0, 0.05], [0.29, 0.05]], { color: 'ink' }, 20),
    [0, 1, 2, 3, 4].map(k => drum(0.034, 0.04, { at: [Math.cos(k * 1.2566) * 0.195, 0.255, Math.sin(k * 1.2566) * 0.195], color: k ? 'ink' : 'orange' }, 0.008, 10)),
  ])
  const wheels = new THREE.InstancedMesh(wheel.geometry.rotateZ(-Math.PI / 2).translate(-0.17, 0, 0), wheel.material, 6)
  wheels.castShadow = wheels.receiveShadow = true; car.add(wheels)
  const place = new THREE.Object3D()

  /* ---------- behaviour ---------- */

  const seat = new THREE.Object3D(); seat.position.set(0, 1.93, 0); sprung.add(seat) // the middle of the closed lid
  const hit = new THREE.Mesh(new THREE.BoxGeometry(2.3, 2, 3.5)); hit.position.set(0, 1, -0.1); hit.visible = false; object.add(hit) // only for the pointer

  const AXLE = 1.02 // from the middle to the wheels
  const open = spring(2.4, 0.36), nod = spring(2.2, 0.3), lean = spring(2.2, 0.34), twist = spring(2.6, 0.55), sway = spring(1.5, 0.12), swing = spring(1.5, 0.12)
  let was = null, faced = 0, v = 0, rest = 0, blink = 2, held = 0, look = { x: 0, y: 0 }
  const say = () => { if (rest > 0) open.v += 7; nod.v -= 1.2; sway.v += 6 }
  return {
    object, hit, seat,
    /** How fast it goes, in its own measures per second. */
    get speed() { return v },
    /** `way`: where it is on its way, from way.js: `dist` how far it has come, `turn` which way it faces, `look` how much further it is about to turn, `parked`. True when its shadow has moved. */
    update(way, st) {
      const dt = clamp(st.dt, 0.001, 0.05), s = way.dist / object.scale.x, step = was === null ? 0 : s - was, bend = way.turn - faced, cut = was === null || Math.abs(step) > 12 // a jump to somewhere else
      const moving = step !== 0 || bend !== 0, now = cut ? 0 : step / dt, w = cut ? 0 : bend / dt, more = now - v
      was = s; faced = way.turn; v = now
      if (moving) {
        for (let i = 0; i < 6; i++) { // in a bend the outer wheels go further, and when it turns on the spot they go against each other
          const side = i < 3 ? 1 : -1
          place.position.set(side * AXLE, R, (i % 3 - 1) * 0.96); place.rotation.set((s - side * AXLE * way.turn) / R, 0, side > 0 ? 0 : Math.PI); place.updateMatrix(); wheels.setMatrixAt(i, place.matrix)
        }
        wheels.instanceMatrix.needsUpdate = true
      }
      // the body leans back when it starts, dips when it stops, and leans out in a bend; the flag comes after
      const push = clamp(more * 0.022, -0.9, 0.9)
      nod.v -= push; sway.v += push * 3.2; lean.v += clamp(now * w * dt * 0.018, -0.5, 0.5); swing.v += clamp(w * dt * 1.4, -0.6, 0.6)
      twist.to = clamp(way.look * 0.14, -0.13, 0.13) // it turns its head before it turns
      sprung.rotation.set(clamp(nod.step(dt), -0.13, 0.11), twist.step(dt), clamp(lean.step(dt), -0.09, 0.09))
      flag.rotation.x = clamp(-sway.step(dt), -0.6, 0.6); flag.rotation.z = clamp(swing.step(dt), -0.5, 0.5) + flag.rotation.x * 0.3 + (ctx.calm ? 0 : Math.sin(st.t * 1.7) * 0.012)

      // The lid opens a moment after it has come to rest, when whoever sat on it has got off. On the way it is shut, and the scroll position sees to that.
      const most = span(way.parked, 0.45, 1) * 1.1
      rest = way.parked > 0.6 ? rest + dt : 0
      open.to = rest > 0.45 ? 0.86 : 0
      if (ctx.calm) { open.x = open.to; open.v = 0 }
      let up = Math.max(0, open.step(dt)); if (up > most) { up = open.x = most; open.v = Math.min(0, open.v) }
      if (held > 0.02 && up <= 0.02) nod.v += 0.5 // it claps shut
      held = up; lid.rotation.x = -up; town.position.y = lerp(0.78, 1.6, ease(clamp(up / 0.7))); town.visible = up > 0.004

      // eyes: they blink now and then, look where it is about to go, and else at the pointer
      blink -= dt; if (blink < 0) blink = 2.2 + (st.t * 7.3 % 1) * 2.6
      const shut = blink < 0.14 && !ctx.calm ? Math.abs(blink - 0.07) / 0.07 : 1, aims = Math.abs(way.look) > 0.03, sees = st.pointer.over && !aims && v === 0
      look.x = damp(look.x, aims ? clamp(way.look * 0.2, -0.13, 0.13) : sees ? clamp(st.pointer.x - 0.2, -1, 1) * 0.1 : 0, 12, dt); look.y = damp(look.y, sees ? clamp(st.pointer.y, -1, 1) * 0.05 : 0, 9, dt)
      eyes.forEach((eye, i) => { eye.scale.y = Math.max(0.09, shut); eye.position.x = (i ? 1 : -1) * 0.32 + look.x; eye.position.y = EYE + look.y })
      return moving || [open, nod, lean, twist, sway, swing].some(x => Math.abs(x.to - x.x) > 0.008 || Math.abs(x.v) > 0.07) // the last of a swing takes seconds, and is less than a pixel of its shadow
    },
    tap() { say(); return true },
  }
}
