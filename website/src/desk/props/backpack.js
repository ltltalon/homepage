// The bag that goes to the studio: canvas, a tube for drawings, and two leather keychains on its straps.
// The keychains are pendulums. A pointer that sweeps past takes them along, one can be held and flung, and the camera stirs them when it arrives.
import * as THREE from 'three'
import { calm, clamp, damp, lerp, model } from '../../gl/engine.js'
import { createChains } from '../../gl/keys/chain.js'
import { createCharm } from '../../gl/keys/charm.js'
import { coated, unpack } from '../../gl/keys/shapes.js'

const PETS = [['rocky', 'ivory'], ['collie', 'black']], NAMES = ['cord', 'ring', 'tag']

/** How far out the front of the bag reaches, from the grid of heights that comes with the model. */
function reach(mesh, root) {
  const N = 31, M = 36, z = new Float32Array(N * M).fill(0.4), p = unpack(mesh, root, ['position']).attributes.position
  for (let i = 0; i < p.count; i++) z[Math.round(p.getY(i) * 10) * N + Math.round(p.getX(i) * 10) + 15] = p.getZ(i)
  // a tag is stiff and slides over seams and straps, so it feels a smoother bag than the eye sees
  const pass = f => { const a = z.slice(); for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const near = []; for (let y = -1; y < 2; y++) for (let x = -1; x < 2; x++) near.push(a[clamp(j + y, 0, M - 1) * N + clamp(i + x, 0, N - 1)]); z[j * N + i] = f(near) } }
  pass(l => Math.max(...l)); pass(l => l.reduce((s, v) => s + v) / 9); pass(l => l.reduce((s, v) => s + v) / 9)
  return (x, y, n) => {
    const u = clamp((x + 1.5) * 10, 0, N - 1.001), v = clamp(y * 10, 0, M - 1.001), i = u | 0, j = v | 0, f = u - i, g = v - j, k = j * N + i
    const a = z[k], b = z[k + 1], c = z[k + N], d = z[k + N + 1]
    n.set(-10 * lerp(b - a, d - c, g), -10 * lerp(c - a, d - b, f), 1).normalize()
    return Math.max(0.4, lerp(lerp(a, b, f), lerp(c, d, f), g)) // beside and above the bag as well, so that nothing ends up behind it
  }
}

/** A plain weave, as a normal map: 16 threads each way. */
function weave() {
  const S = 128, px = new Uint8Array(S * S * 4), h = new Float32Array(S * S), T = S / 16
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = x / T | 0, j = y / T | 0, u = (x % T + 0.5) / T - 0.5, v = (y % T + 0.5) / T - 0.5, over = (i + j) % 2
    const [across, along] = over ? [u, v] : [v, u]
    h[y * S + x] = Math.sqrt(Math.max(0, 0.27 - across * across)) * (0.72 + 0.28 * Math.cos(along * Math.PI)) + 0.05 * Math.sin((i * 7 + j * 13) * 2.4)
  }
  const at = (x, y) => h[((y + S) % S) * S + (x + S) % S]
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const a = (at(x - 1, y) - at(x + 1, y)) * 2.2, b = (at(x, y - 1) - at(x, y + 1)) * 2.2, l = Math.hypot(a, b, 1), o = (y * S + x) * 4
    px[o] = (a / l * 0.5 + 0.5) * 255; px[o + 1] = (b / l * 0.5 + 0.5) * 255; px[o + 2] = (1 / l * 0.5 + 0.5) * 255; px[o + 3] = 255
  }
  const t = new THREE.DataTexture(px, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.setScalar(8 / 0.16); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 8; t.needsUpdate = true
  return t
}

export default async ({ turn, bring, later }) => {
  const sack = (await model('keychain-bag-far')).scene; sack.updateMatrixWorld(true)
  const mesh = o => { let m; o.traverse(c => { if (c.isMesh) m ??= c }); return m }
  const hooks = [0, 1].map(i => sack.getObjectByName('hang-' + i).position.clone()), wall = reach(mesh(sack.getObjectByName('front')), sack)
  const chains = await createChains(hooks, { wall, free: calm ? 0.2 : 1, turn })

  /* from the chair: the bag, and later the keychains, all of them in one draw. They also throw the shadow of the fine version. */
  const skin = coated(), ghost = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })
  const plain = new THREE.Mesh(unpack(mesh(sack.getObjectByName('bag')), sack), skin); plain.castShadow = plain.receiveShadow = true
  const object = new THREE.Group(); object.add(plain)
  let hung = null
  later(['models/keychain-far.glb'], async () => {
    const small = (await model('keychain-far')).scene; small.updateMatrixWorld(true)
    const parts = PETS.flatMap(([pet]) => NAMES.map(n => { const node = small.getObjectByName(`${pet}-${n}`); return unpack(mesh(node), node) }))
    const all = new THREE.BatchedMesh(parts.length, parts.reduce((s, g) => s + g.attributes.position.count, 0), parts.reduce((s, g) => s + g.index.count, 0), skin)
    parts.forEach(g => all.addInstance(all.addGeometry(g))); all.sortObjects = false; all.castShadow = all.receiveShadow = true; all.frustumCulled = false; all.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.8, 0), 4)
    await turn(); all.visible = false; object.add(all)
    for (const m of [ghost, skin]) { all.material = m; await bring(all) }
    hung = all; follow(); all.visible = true
  })

  /* close up */
  let near = null
  async function detail() {
    const [bag, ...charms] = await Promise.all([model('keychain-bag'), ...PETS.map(([pet, leather]) => createCharm([pet], leather === 'ivory' ? null : leather))])
    const body = bag.scene.clone(true), all = new THREE.Group(), normalMap = weave()
    body.getObjectByName('front').visible = false
    mesh(body.getObjectByName('cloth')).material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, normalMap, normalScale: new THREE.Vector2(0.5, 0.5) })
    mesh(body.getObjectByName('hard')).material = skin
    all.add(body, ...charms.map(c => c.object)); all.traverse(o => { if (o.isMesh) o.receiveShadow = true })
    all.visible = false; object.add(all); await bring(all); near = { all, body, charms }; follow()
  }

  /* what the pointer can touch */
  const blind = new THREE.MeshBasicMaterial(), box = (w, h, d, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), blind); m.position.set(x, y, z); m.visible = false; return m }
  const tags = [0, 1].map(() => box(0.85, 0.95, 0.4, 0, 0, 0)), hit = [box(2.8, 3.55, 1.6, 0, 1.78, 0), box(0.55, 4.4, 0.55, 1.6, 2.2, -0.1), ...tags]

  const m4 = new THREE.Matrix4(), one = new THREE.Vector3(1, 1, 1), v = new THREE.Vector3(), tilt = new THREE.Quaternion(), euler = new THREE.Euler()
  function follow() {
    chains.links.forEach((links, i) => {
      if (hung) links.forEach((B, j) => hung.setMatrixAt(i * 3 + j, m4.compose(B.at, B.q, one)))
      tags[i].position.set(0, -0.44, 0.05).applyQuaternion(links[2].q).add(links[2].at); tags[i].quaternion.copy(links[2].q)
      near?.charms[i].follow(links)
    })
  }
  follow()

  /* the bag gives a little when it is pushed, or pulled by one of the keychains */
  const lean = { x: 0, z: 0, vx: 0, vz: 0, tx: 0, tz: 0 }, still = hooks.map(h => h.clone())
  function give(dt) {
    const { tx, tz } = lean
    if (Math.abs(lean.x - tx) + Math.abs(lean.z - tz) + Math.abs(lean.vx) + Math.abs(lean.vz) < 0.0004) return false
    for (let n = 0; n < 4; n++) { const h = Math.min(dt, 1 / 30) / 4; lean.vx += ((tx - lean.x) * 210 - lean.vx * 13) * h; lean.vz += ((tz - lean.z) * 210 - lean.vz * 13) * h; lean.x += lean.vx * h; lean.z += lean.vz * h }
    tilt.setFromEuler(euler.set(lean.x, 0, lean.z)); hooks.forEach((h, i) => h.copy(still[i]).applyQuaternion(tilt)); chains.wake()
    plain.quaternion.copy(tilt); near?.body.quaternion.copy(tilt)
    return true
  }

  const eye = new THREE.Raycaster(), inside = new THREE.Matrix4(), was = new THREE.Ray(), now = new THREE.Ray(), plane = new THREE.Plane(), last = new THREE.Vector3(), ndc = new THREE.Vector2(), face = new THREE.Vector3()
  let px = null, py = 0, seen = false, lift = 0, start = null
  /** The line of sight through a point of the screen, in the space of the bag. */
  const sight = (x, y, camera, ray) => { eye.setFromCamera(ndc.set(x, y), camera); return ray.copy(eye.ray).applyMatrix4(inside) }

  // A finger that holds a keychain goes up and down as well, and the page would take that for a swipe. While it is held, the page does not get to see it.
  addEventListener('touchmove', e => { if (chains.held) { e.stopPropagation(); if (e.cancelable) e.preventDefault() } }, { capture: true, passive: false })

  return {
    object, hit, detail,
    press(_, st) {
      inside.copy(object.matrixWorld).invert()
      const ray = sight(st.pointer.x, st.pointer.y, st.camera, now), found = chains.pick(ray, 0.05) ?? chains.pick(ray, 0.4) // they are easy to catch, even on the move
      if (found) { chains.grab(found); start = found.point; lift = 0; return true }
      const on = v.copy(_.point).applyMatrix4(inside); lean.tx = -0.02 * clamp(on.y / 3); lean.tz = -0.014 * clamp(on.x, -1, 1)
      return false
    },
    release() { chains.drop(); start = null },
    update(st) {
      const close = !!near && st.focus > 0.02, { dt, camera, pointer } = st
      if (near) near.all.visible = close
      plain.material = close ? ghost : skin; if (hung) hung.material = plain.material
      if (chains.held && (!st.seen || st.focus < 0.7)) chains.drop() // the page has moved on
      if (!st.seen) { seen = false; return false }
      inside.copy(object.matrixWorld).invert()

      if (chains.held && start) { // the hand holds it a little in front of the bag
        lift = damp(lift, 0.34, 9, dt); plane.setFromNormalAndCoplanarPoint(camera.getWorldDirection(v).transformDirection(inside), v.clone().multiplyScalar(-lift).add(start))
        if (sight(pointer.x, pointer.y, camera, now).intersectPlane(plane, v)) chains.lead(v, face.copy(plane.normal).negate())
        const { over, to } = chains.held, pull = Math.min(over, 1.2) * 0.026
        v.copy(to).sub(chains.held.B.hook).normalize(); lean.tz = -v.x * pull; lean.tx = v.z * pull
      } else if (!st.drag.on) lean.tx = lean.tz = 0

      const move = v.copy(camera.position).sub(last).divideScalar(Math.max(dt, 0.004)), speed = move.length(); last.copy(camera.position)
      if (seen && !calm && st.near && speed > 2 && speed < 90) chains.wind(move.transformDirection(inside).multiplyScalar(Math.min(speed * 0.9, 16)), 3.2, dt)
      // a hand, or a finger that drags beside them; one that comes down somewhere else has not swept anything
      const hand = pointer.over || st.drag.on, way = px === null ? 9 : Math.abs(pointer.x - px) + Math.abs(pointer.y - py)
      if (hand && !chains.held && seen && way > 0.0005 && way < 0.4 && st.focus + (st.u < 1.5) > 0.5) chains.brush(sight(px, py, camera, was), sight(pointer.x, pointer.y, camera, now), Math.max(dt, 0.004))
      px = hand ? pointer.x : null; py = pointer.y; seen = true

      const swayed = give(dt), swung = chains.step(dt)
      if (swung || swayed) follow()
      return swung || swayed
    },
  }
}
