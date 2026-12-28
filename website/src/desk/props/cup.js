// Something to drink, and something to draw with. The mug is thrown and speckled, with a bare foot; the pot is cast.
// Touch the mug and the coffee in it goes round and gives off a wisp of steam. Touch the pot and everything in it jumps, each at its own pace, and rattles down again.
import * as THREE from 'three'
import { along, brick, dice, feel, part, puppet, shaded, spring, spun, ware, whole } from '../craft.js'

const MUG = [-0.42, 0, 0.34], POT = [0.52, 0, -0.22], GRAVITY = 38
const rad = THREE.MathUtils.degToRad

/** The mug, standing on 0. Two outlines, one seen from outside and one from within, and a handle that grows out of the wall. */
function mug() {
  const glaze = { color: 0xf1eadc, rough: 0.32 }, clay = { color: 0xb98d62, rough: 0.92 }
  const foot = spun([[0, 0.02], [0.24, 0.02], [0.26, 0], [0.285, 0], [0.3, 0.015], [0.345, 0.06], [0.375, 0.105], [0.388, 0.145]], 40)
  const wall = spun([[0.388, 0.145], [0.394, 0.15], [0.406, 0.19], [0.415, 0.26], [0.418, 0.4], [0.414, 0.62], [0.409, 0.78], [0.404, 0.815], [0.392, 0.83], [0.379, 0.825], [0.372, 0.808]], 40)
  const inner = spun([[0.372, 0.808], [0.372, 0.76], [0.378, 0.5], [0.378, 0.3], [0.355, 0.17], [0.28, 0.1], [0, 0.09]], 40)
  const bow = new THREE.CatmullRomCurve3([[0.392, 0.668], [0.44, 0.678], [0.54, 0.7], [0.65, 0.645], [0.695, 0.5], [0.645, 0.345], [0.53, 0.262], [0.44, 0.246], [0.392, 0.242]].map(([x, y]) => new THREE.Vector3(x, y, 0))).getPoints(22)
  const handle = along(bow, t => 0.047 + 0.02 * (2 * t - 1) ** 4, 10); handle.scale(1, 1, 1.35)
  const spots = [...freckles(150, y => (y < 0.4 ? 0.4175 : 0.4175 - (y - 0.4) * 0.021), 0.17, 0.8, 5), ...freckles(40, () => 0.3765, 0.62, 0.8, 9, true)]
  return [part(foot, clay), part(wall, glaze), part(inner, glaze), part(handle, glaze), part(whole(spots.map(g => { g.deleteAttribute('uv'); return g })), { color: 0x6b5a48, rough: 0.4 })]
}

/** Specks of iron in a glaze, or pores in a cast: flat, uneven dots on a wall of radius `r(y)`. */
function freckles(n, r, low, high, seed, within = false) {
  const roll = dice(seed), out = []
  for (let i = 0; i < n; i++) {
    const g = new THREE.CircleGeometry(0.0035 + 0.0085 * roll() ** 3, 5), y = roll(low, high), a = roll(0, Math.PI * 2), R = r(y) + (within ? -0.0012 : 0.0012)
    g.scale(roll(0.7, 1.2), roll(0.7, 1.2), 1).rotateZ(roll(0, 6)); if (within) g.rotateY(Math.PI)
    out.push(g.translate(0, y, 0).applyMatrix4(new THREE.Matrix4().makeRotationY(a).multiply(new THREE.Matrix4().makeTranslation(0, 0, R))))
  }
  return out
}

/** A pencil with six sides, standing on its flat end. `body`: its paint. */
function pencil(length, r, body, tail) {
  const n = 6, side = (y0, y1, r0, r1) => { const g = new THREE.CylinderGeometry(r1, r0, y1 - y0, n, 1, true); g.translate(0, (y0 + y1) / 2, 0); return g }, tip = length - r * 5.2
  return [part(side(0, 0.09, r, r), { ...tail, rough: 0.35 }), part(side(0.09, tip, r, r), { ...body, rough: 0.42 }), part(spun([[r * 1.0, tip], [r * 0.34, length - r * 1.75]], 14), { color: 0xe3bd88, rough: 0.8 }), part(spun([[r * 0.34, length - r * 1.75], [0.006, length], [0, length + 0.002]], 10), { color: 0x2b2b2e, rough: 0.45 })]
}
/** A pen with a cap, standing on its end. */
const liner = length => [
  part(spun([[0, 0], [0.036, 0], [0.04, 0.01], [0.042, 0.05], [0.042, length - 0.42]], 16), { color: 0xe9e6de, rough: 0.4 }), part(spun([[0.042, length - 0.42], [0.0465, length - 0.415], [0.0465, length - 0.05], [0.04, length - 0.012], [0.03, length], [0, length]], 16), { color: 0x1c1d20, rough: 0.35 }),
  part(brick(0.016, 0.3, 0.012, 0.005), { color: 0x1c1d20, rough: 0.35, at: [0, length - 0.2, 0.056] }), part(brick(0.018, 0.02, 0.022, 0.004), { color: 0x1c1d20, rough: 0.35, at: [0, length - 0.06, 0.05] }),
]
/** A lead holder: a steel barrel, a rough grip, a claw and a button. */
const clutch = length => [
  part(spun([[0, 0], [0.016, 0], [0.018, 0.06], [0.03, 0.065], [0.034, 0.08], [0.036, 0.12], [0.036, length - 0.52]], 14), { color: 0x23262b, rough: 0.35 }), part(spun([[0.036, length - 0.52], [0.0385, length - 0.51], [0.0385, length - 0.2], [0.034, length - 0.18], [0.018, length - 0.06], [0.012, length - 0.05], [0.0095, length], [0, length + 0.004]], 14), { color: 0xc4c7c9, metal: 0.9, rough: 0.36 }),
]
/** A scale: three-cornered, white faces on an aluminium core, with a row of marks along every edge and nothing written on it. */
function scale(length) {
  const R = 0.088, s = new THREE.Shape(), dents = 3
  for (let i = 0; i < dents; i++) { const a = i / 3 * Math.PI * 2 + Math.PI / 2, b = a + Math.PI / 3, at = (t, r) => [Math.cos(t) * r, Math.sin(t) * r]; for (const [t, r] of [[a - 0.09, R], [a + 0.09, R], [b - 0.26, R * 0.56], [b, R * 0.44], [b + 0.26, R * 0.56]]) i || t !== a - 0.09 ? s.lineTo(...at(t, r)) : s.moveTo(...at(t, r)) }
  s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: length, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelOffset: -0.006, bevelSegments: 1 }).rotateX(-Math.PI / 2)
  const marks = []
  for (let i = 0; i < 3; i++) for (const side of [-1, 1]) for (let k = 1; k < 30; k++) {
    const a = i / 3 * Math.PI * 2 + Math.PI / 2 + side * 0.24, long = k % 10 === 0 ? 0.042 : k % 5 === 0 ? 0.032 : 0.02, m = new THREE.PlaneGeometry(long, 0.007)
    // on the slanted face that runs from the edge down into the groove
    const e = [Math.cos(a - side * 0.15) * R, Math.sin(a - side * 0.15) * R], c = [Math.cos(a + side * 0.55) * R * 0.56, Math.sin(a + side * 0.55) * R * 0.56], l = Math.hypot(c[0] - e[0], c[1] - e[1]), d = [(c[0] - e[0]) / l, (c[1] - e[1]) / l], n = [d[1] * side, -d[0] * side]
    m.applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(d[0] * side, 0, -d[1] * side), new THREE.Vector3(0, 1, 0), new THREE.Vector3(n[0], 0, -n[1]))); const o = long / 2 + 0.004; m.translate(e[0] + d[0] * o + n[0] * 0.0025, k / 30 * length, -(e[1] + d[1] * o + n[1] * 0.0025))
    marks.push(part(m, { color: 0x2a2c30, rough: 0.7 }))
  }
  return [part(g, { color: 0xf1efe9, rough: 0.5 }), ...marks]
}

// what stands in the pot: how it is made, how thick it is, which way it leans and by how much, how far beside the middle, and how high it jumps
const THINGS = [
  { make: () => scale(1.52), r: 0.085, way: 200, lean: 9, off: 0.06, spin: 20, hop: 0.75 },
  { make: () => pencil(1.42, 0.037, { color: 0xd9a35c }, { color: 0x1c1d20 }), r: 0.04, way: 28, lean: 15, off: -0.08, spin: 10, hop: 1.1 },
  { make: () => pencil(1.27, 0.037, { color: 0x0a37b4 }, { color: 0xc9ccce, metal: 0.8 }), r: 0.04, way: 82, lean: 17, off: 0.05, spin: 40, hop: 1.35 },
  { make: () => liner(1.3), r: 0.05, way: 312, lean: 14, off: 0.03, spin: 200, hop: 0.95 },
  { make: () => clutch(1.36), r: 0.042, way: 128, lean: 12, off: -0.04, spin: 0, hop: 1.2 },
]
const FLOOR = 0.06, RIM = 0.283, DEEP = 0.86

/** The steam: one thin veil that turns on itself, seen only for a few seconds after a touch. */
function steam() {
  const m = new THREE.ShaderMaterial({
    uniforms: { t: { value: 0 }, power: { value: 0 }, tone: { value: new THREE.Color(1, 1, 1) } }, transparent: true, depthWrite: false,
    vertexShader: `varying vec2 v; void main() { v = uv; vec4 at = modelMatrix * vec4(0.0, position.y, 0.0, 1.0); vec3 to = cameraPosition - at.xyz; vec3 side = normalize(vec3(to.z, 0.0, -to.x)); at.xyz += side * position.x; gl_Position = projectionMatrix * viewMatrix * at; }`,
    fragmentShader: `varying vec2 v; uniform float t, power; uniform vec3 tone;
      float strand(float x, float y, float s, float w) {
        float c = sin(y * 5.2 - t * 1.55 + s) * 0.16 * y + sin(y * 11.0 - t * 2.6 + s * 2.3) * 0.055 * y + (s - 1.0) * 0.045 * (1.0 - y);
        float d = (x - c) / (w * (0.45 + 1.5 * y)), fold = 0.55 + 0.45 * sin(y * 8.0 - t * 2.1 + s * 4.0);
        return exp(-d * d) * fold;
      }
      void main() {
        float x = (v.x - 0.5) * 2.0, y = v.y, a = strand(x, y, 0.4, 0.085) + 0.7 * strand(x, y, 2.6, 0.06) + 0.35 * strand(x, y, 4.4, 0.17);
        a *= smoothstep(0.0, 0.12, y) * smoothstep(1.0, 0.35, y) * smoothstep(1.0, 0.75, abs(x));
        gl_FragColor = vec4(tone, min(a, 1.0) * power);
        #include <colorspace_fragment>
      }`,
  }), o = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 1.5, 1, 1).translate(0, 0.75, 0), m)
  o.visible = false; o.renderOrder = 5; o.raycast = () => {}
  return { object: o, set(p, dt, night) { o.visible = p > 0.004; if (!o.visible) return; m.uniforms.power.value = p; m.uniforms.t.value += dt; m.uniforms.tone.value.setRGB(1 - night * 0.45, 1 - night * 0.55, 1 - night * 0.62) } }
}

export default async ({ renderer, calm }) => {
  const cup = mug().map(g => g.translate(...MUG)), coffee = [part(spun([[0, 0.012], [0.3, 0.01], [0.36, 0.004], [0.384, 0]].reverse(), 36), { color: 0x2a1409, rough: 0.09 }), part(spun([[0.33, 0.0095], [0.362, 0.0085], [0.385, 0.003]].reverse(), 36), { color: 0x8a5a30, rough: 0.3, at: [0, 0.0015, 0] })]
  const LEVEL = 0.6, mat = part(spun([[0, 0], [0.49, 0], [0.5, 0.012], [0.5, 0.03], [0.49, 0.042], [0, 0.042]], 36), { color: 0xdab98a, rough: 0.95, of: 'cork', grain: 0.95, at: MUG })
  for (const g of [...cup, ...coffee]) g.translate(0, 0.042, 0)
  for (const g of coffee) g.translate(MUG[0], LEVEL, MUG[2])
  const cast = { color: 0xa9a7a1, rough: 0.9 }, pores = freckles(70, () => 0.335, 0.06, 0.88, 31).map(g => { g.deleteAttribute('uv'); return g })
  const pot = [part(spun([[0, 0], [0.3, 0], [0.325, 0.012], [0.335, 0.035], [0.335, 0.9], [0.328, 0.922], [0.31, 0.93], [0.292, 0.922], [0.285, 0.9]], 36), cast), part(spun([[0.285, 0.9], [0.285, 0.085], [0.27, FLOOR], [0, FLOOR]], 36), cast), part(whole(pores), { color: 0x5f5d59, rough: 1 })].map(g => g.translate(...POT))
  const things = THINGS.map(d => {
    const q = new THREE.Matrix4().makeRotationAxis(new THREE.Vector3(Math.cos(rad(d.way)), 0, -Math.sin(rad(d.way))).cross(new THREE.Vector3(0, -1, 0)).normalize(), rad(d.lean))
    // it stands on the floor of the pot and touches the rim: that says where its foot is
    const c = Math.cos(rad(d.way)), s = -Math.sin(rad(d.way)), out = Math.sqrt((RIM - d.r) ** 2 - d.off ** 2) - DEEP * Math.tan(rad(d.lean)), at = [POT[0] + c * out - s * d.off, FLOOR + 0.004 + d.r * Math.sin(rad(d.lean)), POT[2] + s * out + c * d.off]
    return { ...d, at, axis: new THREE.Vector3(0, 1, 0).applyMatrix4(q), geos: d.make().map(g => g.rotateY(rad(d.spin)).applyMatrix4(q).translate(...at)) }
  })
  await shaded(renderer, [mat, ...cup, ...coffee, ...pot, ...things.flatMap(t => t.geos)], { walls: [[[0, 0, 0], [0, 1, 0], 4]], dark: 0.34 })
  const parts = { mat: { geo: mat }, mug: { geo: whole(cup), at: [MUG[0], 0.042, MUG[2]] }, coffee: { geo: whole(coffee), at: [MUG[0], 0.042 + LEVEL, MUG[2]], under: 'mug' }, pot: { geo: whole(pot), at: [...POT] } }
  things.forEach((t, i) => { parts['thing' + i] = { geo: whole(t.geos), at: t.at } })
  const doll = puppet(parts, ware()), N = doll.node, object = new THREE.Group(), veil = steam()
  veil.object.position.set(MUG[0], 0.042 + LEVEL + 0.03, MUG[2]); object.add(doll.mesh, veil.object)

  /* ---------- the mug ---------- */
  const rockX = spring(5.2, 0.16), rockZ = spring(4.6, 0.16), sloshX = spring(2.15, 0.055), sloshZ = spring(2.3, 0.055), bob = spring(3.6, 0.12); let warm = 0, damp = 0, stirred = false, side = 1
  /* ---------- the pot ---------- */
  const roll = dice(23), fly = things.map(() => ({ y: 0, v: 0, a: 0, w: 0, b: 0, u: 0, wait: 0, up: false })), jolt = spring(7, 0.2), tilt = spring(6, 0.18); let rattling = false

  const hit = [feel('mug', [1.25, 0.9, 0.95], [MUG[0] + 0.12, 0.45, MUG[2]]), feel('pot', [0.8, 1.6, 0.8], [POT[0], 0.8, POT[2]])]
  return {
    object, hit,
    tap(h) {
      if (h.object.userData.name === 'pot') {
        if (calm) return true
        fly.forEach((f, i) => { f.wait = i ? roll(0, 0.055) : 0; f.kick = Math.sqrt(2 * GRAVITY * 0.27 * things[i].hop) * roll(0.86, 1.12); f.twist = roll(-1, 1) }); jolt.v += 1.5; side = -side; tilt.v += side * 0.9
        return rattling = true
      }
      warm = calm ? 0 : 3.6; if (calm) return true
      side = -side; rockX.v += 1.15; rockZ.v += side * 0.9; bob.v += 0.32; stirred = true
      return true
    },
    update(st) {
      const dt = Math.min(st.dt, 1 / 30); let moved = false, shifted = false // `shifted`: something that casts a shadow; the coffee does not
      if (stirred) {
        // the coffee feels the mug being pushed and goes on long after it has settled
        const ax = rockX.v, az = rockZ.v; rockX.step(dt); rockZ.step(dt); bob.step(dt)
        sloshX.v += (rockX.v - ax) * -0.62; sloshZ.v += (rockZ.v - az) * -0.62; sloshX.step(dt); sloshZ.step(dt)
        shifted = ![rockX, rockZ, bob].every(s => s.still); const m = N('mug'), c = N('coffee'); m.rotation.set(rockX.x * 0.16, 0, rockZ.x * 0.16)
        const most = (x, k) => Math.max(-k, Math.min(k, x)); c.rotation.set(most(sloshX.x * 2.3, 0.3) - m.rotation.x, 0, most(sloshZ.x * 2.3, 0.3) - m.rotation.z); c.position.y = c.userData.home.y + bob.x * 0.25
        stirred = ![rockX, rockZ, sloshX, sloshZ, bob].every(s => s.still); if (!stirred) { m.rotation.set(0, 0, 0); c.rotation.set(0, 0, 0); c.position.y = c.userData.home.y }
        moved = true
      }
      if (warm > 0 || damp > 0.004) { warm = Math.max(0, warm - dt); damp += ((warm > 0 ? 1 : 0) - damp) * (1 - Math.exp(-dt * (warm > 0 ? 2.4 : 1.3))); veil.set(damp * 0.62, dt, st.night) } else if (veil.object.visible) veil.set(0, 0, 0)
      if (rattling) {
        jolt.step(dt); tilt.step(dt); rattling = !(jolt.still && tilt.still)
        N('pot').position.y = Math.max(0, jolt.x) * 0.5; N('pot').rotation.z = tilt.x * 0.12
        fly.forEach((f, i) => {
          if (f.kick !== undefined && (f.wait -= dt) <= 0) { f.v = Math.max(f.v, 0) + f.kick; f.w = f.twist * 2.4; f.u = f.twist * 5; f.kick = undefined; f.up = true }
          if (f.kick !== undefined) rattling = true
          for (let left = dt; f.up && left > 0; left -= 1 / 240) {
            const s = Math.min(left, 1 / 240); f.v -= GRAVITY * s; f.y += f.v * s
            if (f.y <= 0) { f.y = 0; if (f.v > -0.7) { f.v = 0; f.up = false } else { f.v *= -0.33; f.w *= -0.5; f.u *= 0.4 } } // each time it lands it rattles against the rim
          }
          if (!f.up) f.w += (-f.a * 260 - f.w * 14) * dt
          f.a = Math.max(-0.06, Math.min(0.06, f.a + f.w * dt)); f.b += f.u * dt * (f.up ? 1 : 0)
          if (f.up || Math.abs(f.a) > 0.0005 || Math.abs(f.w) > 0.01) rattling = true
          const n = N('thing' + i), t = things[i]; n.position.set(t.at[0] + t.axis.x * f.y, t.at[1] + t.axis.y * f.y + N('pot').position.y, t.at[2] + t.axis.z * f.y); n.rotation.set(f.a * 0.6, 0, f.a)
        })
        moved = shifted = true
      }
      if (moved) doll.follow()
      return shifted
    },
  }
}
