// The draughtsman's lamp, clamped to the back edge of the desk. Two arms of paired rods, held in balance by springs, so that the head stays level wherever one leaves it.
// A touch makes it nod; the springs go on trembling for a while, and at night the light nods with it. It also turns day into night, and back.
// When it gets dark it lifts its head, and then it looks where the visitor looks: `pose` in ../rig.js. The light of kit.js goes along with the bulb.
import * as THREE from 'three'
import { along, bar, brick, feel, part, peg, puppet, set, shaded, spring, spun, ware, whole, wire } from '../craft.js'

// Everything is drawn in the plane the arms move in: x forward, y up, z across. The plane is then turned into the room.
const FOOT = [0, 0, -0.3], TURN = -113.4, BULB = [1.635, 4] // where the plane stands and which way it faces; the bulb ends up at [3.95, 4, -2] in the room
const BASE = [0, 0.66], ELBOW = [-0.4, 3.1], HEAD = [1.23, 4.63], PAIR = [0.15, 0.06] // the joints, and how far the second rod of an arm lies from the first
const AXIS = [0.749, -0.663], WIDE = 0.76 // the way the shade looks, and its radius
const enamel = { color: 0x23262b, rough: 0.34 }, metal = { color: 0xc9ccce, metal: 0.9, rough: 0.26 }, dark = { color: 0x1a1a1c, rough: 0.6 }, blue = { color: 0x559fbb, rough: 0.75 }

const sub = (a, b) => [a[0] - b[0], a[1] - b[1]], add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k], turned = ([x, y], a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)]
/** Something that stands on 0 and points up, laid along the axis of the shade; `t`: how far from the joint of the bulb it begins. */
const onAxis = (geo, t = 0) => { geo.rotateZ(Math.atan2(AXIS[1], AXIS[0]) - Math.PI / 2); return geo.translate(BULB[0] + AXIS[0] * t, BULB[1] + AXIS[1] * t, 0) }
const pin = ([x, y], half, r = 0.045) => part(peg(r, half * 2, 14, 0.012), { ...metal, turn: [90, 0, 0], at: [x, y, -half] })
/** A spring one unit long, with straight ends. */
function coil() {
  const line = [], turns = 17, per = 16
  line.push(new THREE.Vector3(0, 0, 0)); for (let i = 0; i <= turns * per; i++) { const a = i / per * Math.PI * 2, y = 0.09 + i / (turns * per) * 0.82; line.push(new THREE.Vector3(Math.cos(a) * 0.052, y, Math.sin(a) * 0.052)) } line.push(new THREE.Vector3(0, 1, 0))
  return part(along(line, 0.0125, 5), { color: 0xb4b8ba, metal: 0.85, rough: 0.32 })
}

/** Two rods from one joint to the next, seen from the side as two lines. */
const rods = (from, to, off) => [-0.105, 0.105].map(z => part(bar([from[0] + off[0], from[1] + off[1], z], [to[0] + off[0], to[1] + off[1], z], 0.036, 8, 0.012), enamel))
/** The plates that keep two pairs of rods together, one on either side. */
const plates = (mid, w, h, turn, pins) => [...[-1, 1].map(s => part(brick(w, h, 0.03, 0.012), { ...enamel, turn: [0, 0, turn], at: [mid[0], mid[1], s * 0.152] })), ...pins.map(p => pin(p, 0.185))]

function shade() {
  const out = [[0.055, -0.5], [0.15, -0.485], [0.165, -0.46], [0.165, -0.14], [0.19, -0.1], [0.3, -0.02], [0.46, 0.13], [0.6, 0.31], [0.715, 0.5], [WIDE - 0.012, 0.56], [WIDE, 0.58], [WIDE, 0.6], [WIDE - 0.016, 0.605]].map(([r, t]) => [r, -t]).reverse()
  const inner = [[WIDE - 0.016, 0.605], [WIDE - 0.028, 0.57], [0.69, 0.49], [0.575, 0.31], [0.435, 0.14], [0.28, 0], [0.15, -0.09], [0, -0.1]], flip = o => o.map(([r, t]) => [r, -t])
  const skin = spun(out, 112), lining = spun(flip(inner).reverse(), 112) // one is seen from outside, the other from within
  skin.rotateX(Math.PI); lining.rotateX(Math.PI)
  return { skin, lining }
}

export default async ({ renderer, kit, calm, hours, place }) => {
  /* ---------- parts ---------- */
  const deg = THREE.MathUtils.degToRad(TURN), clamp = [
    part(brick(0.5, 0.055, 0.66, 0.014, [4, 1, 4]), { ...enamel, at: [0, 0.03, -0.04] }), part(brick(0.36, 0.86, 0.06, 0.014), { ...enamel, at: [0, -0.375, -0.35] }), part(brick(0.36, 0.06, 0.5, 0.014), { ...enamel, at: [0, -0.78, -0.13] }),
    part(peg(0.04, 0.62, 10), { ...metal, at: [0, -1.02, 0] }), part(peg(0.12, 0.035, 18), { ...metal, at: [0, -0.4, 0] }), part(brick(0.34, 0.07, 0.07, 0.025), { ...dark, turn: [0, 24, 0], at: [0, -1.02, 0] }),
    part(spun([[0, 0], [0.15, 0], [0.155, 0.02], [0.115, 0.06], [0.11, 0.36], [0.095, 0.38], [0, 0.38]], 22), { ...enamel, at: [0, 0.05, 0] }), part(peg(0.022, 0.13, 8), { ...metal, turn: [90, 0, 0], at: [0, 0.3, 0.08] }), part(peg(0.05, 0.045, 12), { ...dark, turn: [90, 0, 0], at: [0, 0.3, 0.16] }),
  ]
  const far = add(BASE, PAIR), up = sub(ELBOW, BASE), out = sub(HEAD, ELBOW), OFF = [-0.09, 0.13] // the second rods of the upper arm lie above the first
  // the springs: where they hold on to the plates and to the rods, a little inside
  const S1 = [add(BASE, [0.24, -0.03]), add(add(BASE, PAIR), up, 0.46)], S2 = [add(ELBOW, [0.2, 0.0]), add(ELBOW, out, 0.5)]
  const { skin, lining } = shade(), warm = new Float32Array(lining.attributes.position.count * 3)
  for (let i = 0; i < warm.length; i += 3) { const k = 0.7 + 0.3 * THREE.MathUtils.smoothstep(lining.attributes.position.getY(i / 3), -0.1, 0.5); warm[i] = k; warm[i + 1] = k * 0.985; warm[i + 2] = k * 0.95 }
  lining.setAttribute('color', new THREE.BufferAttribute(warm, 3))
  const bright = [part(onAxis(lining), { lamp: 1, rough: 0.5 }), part(onAxis(spun([[0.06, -0.25], [0.075, -0.17], [0.13, -0.08], [0.175, 0], [0.188, 0.07], [0.165, 0.155], [0.1, 0.225], [0, 0.25]], 24)), { lamp: 2, color: 0xfffaf0, rough: 0.25 })]
  const neck = part(onAxis(spun([[0.09, 0.22], [0.1, 0.24], [0.1, 0.42], [0, 0.44]], 18).rotateX(Math.PI), 0), { color: 0xeeeae0, rough: 0.5 })
  const joint = [
    ...[-1, 1].map(s => part(brick(0.5, 0.1, 0.028, 0.012), { ...enamel, turn: [0, 0, Math.atan2(-0.06, -0.3) * 180 / Math.PI], at: [HEAD[0] - 0.05, HEAD[1] + 0.03, s * 0.152] })), pin(HEAD, 0.185), pin(add(HEAD, OFF), 0.185),
  ]
  const top = [
    part(onAxis(skin), enamel), neck, part(onAxis(peg(0.045, 0.09, 12), -0.6), metal), part(onAxis(peg(0.06, 0.05, 14), -0.635), dark), // the switch on top
    ...Array.from({ length: 10 }, (_, i) => part(onAxis(set(part(brick(0.05, 0.1, 0.02, 0.006), dark), { at: [0, 0, 0.163] })[0].rotateY(i / 10 * Math.PI * 2), -0.36), dark)), // slots that let the heat out
    part(bar([HEAD[0], HEAD[1], 0], add(BULB, AXIS, -0.36).concat(0), 0.05, 10), metal), part(peg(0.075, 0.2, 14), { ...enamel, turn: [90, 0, 0], at: [HEAD[0], HEAD[1], -0.1] }),
  ]
  const lead = (points, bend = 0.12) => part(wire(points, 0.027, { bend, sides: 6, steps: 4 }), blue), z = -0.17
  const parts = {
    still: { geo: set(clamp, { turn: [0, -TURN, 0] }) },
    fork: { geo: [...plates(add(BASE, [0.1, 0.0]), 0.5, 0.17, 8, [BASE, far]), part(peg(0.06, 0.3, 14), { ...metal, at: [0.05, 0.36, 0] }), pin(S1[0], 0.13, 0.03)] },
    low1: { geo: rods(BASE, ELBOW, [0, 0]), at: [...BASE, 0] }, low2: { geo: [...rods(BASE, ELBOW, PAIR), pin(S1[1], 0.13, 0.03)], at: [...far, 0] },
    elbow: { geo: [...plates(add(ELBOW, [0.06, 0.05]), 0.48, 0.2, 18, [ELBOW, add(ELBOW, PAIR), add(ELBOW, OFF)]), pin(S2[0], 0.13, 0.03), lead([[...add(ELBOW, up, -0.13), z], [...add(ELBOW, [-0.16, 0.1]), z - 0.03], [...add(ELBOW, [-0.05, 0.34]), z - 0.03], [...add(ELBOW, out, 0.14), z]], 0.22)], at: [...ELBOW, 0] },
    high1: { geo: [...rods(ELBOW, HEAD, [0, 0]), pin(S2[1], 0.13, 0.03)], at: [...ELBOW, 0] }, high2: { geo: rods(ELBOW, HEAD, OFF), at: [...add(ELBOW, OFF), 0] },
    joint: { geo: joint, at: [...HEAD, 0] }, head: { geo: [...top, ...bright, lead([[HEAD[0] - 0.12, HEAD[1] - 0.12, z], [HEAD[0] - 0.02, HEAD[1] + 0.2, z], [...add(BULB, AXIS, -0.72), -0.05], [...add(BULB, AXIS, -0.48), 0]], 0.2)], at: [...HEAD, 0] },
  }
  // the cable runs along the arms, and from the clamp over the edge of the desk to where the tray takes it
  parts.low1.geo.push(lead([[...add(BASE, up, 0.03), z], [...add(BASE, up, 0.88), z]])); parts.high1.geo.push(lead([[...add(ELBOW, out, 0.13), z], [...add(ELBOW, out, 0.93), z]]), ...[0.3, 0.6, 0.85].map(t => part(brick(0.05, 0.1, 0.1, 0.012), { ...dark, turn: [0, 0, 43], at: [...add(ELBOW, out, t), -0.14] })))
  parts.still.geo.push(...set(lead([[0.12, 0.74, 0.1], [0.24, 0.5, 0.06], [0.36, 0.07, -0.1], [0.42, 0.035, -0.32], [0.44, -0.2, -0.38], [0.45, -1.2, -0.39], [0.45, -1.56, -0.4]], 0.2), { turn: [0, -TURN, 0] }))
  const all = Object.values(parts).flatMap(p => (p.geo = p.geo.flat(Infinity)))
  await shaded(renderer, all, { walls: [[[0, 0, 0], [0, 1, 0], 6]], dark: 0.35, only: all.filter(g => !bright.includes(g)) })
  for (const p of Object.values(parts)) p.geo = whole(p.geo)
  parts.coil1 = { geo: whole([-1, 1].map(s => set(coil(), { at: [0, 0, s * 0.062] }))) }; parts.coil2 = { geo: parts.coil1.geo.clone() }

  const material = ware(), glow = material.userData.glow, doll = puppet(parts, material), object = new THREE.Group(), N = doll.node
  doll.mesh.position.set(...FOOT); doll.mesh.rotation.y = deg
  const halo = shine(); halo.object.position.set(BULB[0] + AXIS[0] * 0.2, BULB[1] + AXIS[1] * 0.2, 0); doll.mesh.add(halo.object); object.add(doll.mesh)

  /* ---------- how it moves ---------- */
  const low = spring(1.25, 0.2), high = spring(1.7, 0.2), nod = spring(2.5, 0.17), yaw = spring(1.35, 0.24), buzz = spring(11, 0.035), dim = spring(7, 0.3), springs = [low, high, nod, yaw, buzz, dim]
  const stance = [1.1, 1, 1.15, 0.95, 1.25].map(f => spring(f, 0.72)) // the joints as they are meant to stand, in the order of `pose`; what trembles comes on top
  const at = (name, p, a = 0) => { const n = N(name); n.position.set(p[0], p[1], 0); n.rotation.z = a }
  function coilAt(name, from, to, shake) { const v = sub(to, from), n = N(name); n.position.set(from[0], from[1], 0); n.scale.y = Math.hypot(...v); n.rotation.set(shake * 0.05, 0, Math.atan2(v[1], v[0]) - Math.PI / 2 + shake * 0.028) }
  function stand() {
    const [l, h, n, y, side] = stance.map(s => s.x), low1 = low.x + l, high1 = high.x + h
    const elbow = add(BASE, turned(up, low1)), head = add(elbow, turned(out, high1))
    at('low1', BASE, low1); at('low2', far, low1); at('elbow', elbow); at('high1', elbow, high1); at('high2', add(elbow, OFF), high1); at('joint', head); at('head', head, nod.x + n); N('head').rotation.y = side
    const s1 = add(add(BASE, PAIR), turned(sub(S1[1], far), low1)), s2 = add(elbow, turned(sub(S2[1], ELBOW), high1))
    coilAt('coil1', S1[0], s1, buzz.x); coilAt('coil2', add(elbow, sub(S2[0], ELBOW)), s2, -buzz.x)
    doll.mesh.rotation.y = deg + yaw.x + y; doll.follow()
  }

  /* ---------- its light ---------- */
  // where the bulb is and which way it shines, as the arms are meant to stand. The light of kit.js looks a little further to the left than the shade does; that is kept
  const UP = THREE.Object3D.DEFAULT_UP, bulb = new THREE.Vector3(), way = new THREE.Vector3(), way0 = new THREE.Vector3(), across = new THREE.Vector3(), home = kit.lamp.position.clone(), shift = new THREE.Vector3(), aim = kit.lamp.target.position.clone().sub(home), long = aim.length(), glowAt = kit.glow.position.clone().sub(home)
  function look() {
    const [l, h, n, y, side] = stance.map(s => s.x), head = add(add(BASE, turned(up, l)), turned(out, h)), [bx, by] = turned(sub(BULB, HEAD), n), [ax, ay] = turned(AXIS, n)
    bulb.set(head[0] + bx * Math.cos(side), head[1] + by, -bx * Math.sin(side)); halo.object.position.set(bulb.x + ax * 0.2 * Math.cos(side), bulb.y + ay * 0.2, -ax * 0.2 * Math.sin(side))
    bulb.applyAxisAngle(UP, deg + y).add(foot); way.set(ax * Math.cos(side), ay, -ax * Math.sin(side)).applyAxisAngle(UP, deg + y).normalize()
    across.set(0, 0, 1).applyAxisAngle(UP, deg + y)
  }
  const foot = new THREE.Vector3(...FOOT).add(new THREE.Vector3(...place.at)), hit = [feel('head', [1.75, 1.6, 1.75], [-0.68, 4.1, 1.25]), feel('arm', [0.8, 3.9, 0.8], [0.05, 2, -0.35]), feel('arm', [0.7, 1.4, 1.3], [-0.2, 4, 0.3])], hit0 = hit[0].position.clone()
  stand(); look(); way0.copy(way); shift.subVectors(home, bulb); aim.normalize().sub(way0)

  let side = 1, moving = false, last = null
  return {
    object, hit,
    tap(_, st) {
      if (!st.ending) hours.press()
      if (calm) return true
      // once more while it is still going makes it go further, within reason
      const push = (s, v) => { s.v = THREE.MathUtils.clamp(s.v + v, -Math.abs(v) * 1.7, Math.abs(v) * 1.7) }
      side = -side; push(nod, -4.6); push(high, -1.05); push(low, 0.42); push(yaw, side * 0.34); push(buzz, 30); push(dim, -9)
      return moving = true
    },
    update(st) {
      const cut = calm || last !== !!st.ending; last = !!st.ending
      stance.forEach((s, i) => { const to = st.pose[i] * st.awake; if (Math.abs(to - s.to) > 1e-5) { s.to = to; moving = true } if (cut && s.x !== s.to) { s.x = s.to; s.v = 0; moving = true } })
      const n = st.lamp, still = !moving
      if (moving) {
        const dt = Math.min(st.dt, 1 / 30); for (const s of springs) s.step(dt); for (const s of stance) s.step(dt)
        moving = ![...springs, ...stance].every(s => s.still); if (!moving) for (const s of stance) s.x = s.to
        stand(); look(); hit[0].position.copy(hit0).add(bulb).add(shift).sub(home)
      }
      st.turning = stance.some(s => !s.still) // what is lit is not what it will be: ui/ink.js waits for that
      const k = Math.max(0, 1 + Math.min(0, dim.x) * 0.9)
      glow[0].setRGB(1, 0.72, 0.42).multiplyScalar(n * n * 2.6 * k); glow[1].setRGB(1, 0.86, 0.62).multiplyScalar(n * n * 9 * k); halo.set(n * n * k)
      if (st.night > 0) {
        kit.lamp.intensity *= k
        const { lamp } = kit; lamp.position.copy(bulb).add(shift); kit.glow.position.copy(lamp.position).add(glowAt).addScaledVector(way, 0.58).addScaledVector(way0, -0.58)
        lamp.target.position.copy(way).add(aim).applyAxisAngle(across, nod.x + high.x * 0.4).applyAxisAngle(UP, yaw.x).multiplyScalar(long).add(lamp.position)
      }
      return !still
    },
  }
}

/** The air around the bulb, in the evening. */
function shine() {
  const m = new THREE.ShaderMaterial({
    uniforms: { power: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
    vertexShader: 'varying vec2 v; void main() { v = position.xy; gl_Position = projectionMatrix * (modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0) + vec4(position.xy * 2.3, 0.9, 0.0)); }',
    fragmentShader: 'uniform float power; varying vec2 v; void main() { float r = length(v), a = max(0.0, 0.032 / (r * r * 3.0 + 0.05) - 0.0105) * smoothstep(1.0, 0.6, r); gl_FragColor = vec4(vec3(1.0, 0.62, 0.28) * a * power, 1.0); }',
  }), o = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m)
  o.visible = false; o.renderOrder = 4; o.raycast = () => {}
  return { object: o, set(p) { o.visible = p > 0.01; m.uniforms.power.value = p } }
}
