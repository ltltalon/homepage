// The ground over the museum is broken into eleven pieces, along the bends of the crack and between the pits of the trees. models/hall/crack-trees-and-komorebi/build.py says where they lie and where they end up.
// Each is a bone, and all that is made of one material is one mesh: otherwise every piece would cost five draw calls.
import * as THREE from 'three'
import plan from './crack-trees-and-komorebi-plan.json'
import { all, join } from './in-water-far.js'
import { settle } from './in-water-size.js'

const N = plan.pieces.length + 1, RAD = Math.PI / 180 // number 0 is what stands still
const HEAVY = plan.pieces.map(p => (p.name.startsWith('pit') ? 1 : 0)) // the pits are full of earth
const RUN = { up: 1.15, down: 0.95 } // seconds the break takes from the entrance to the east wall, and back
const BREATH = { high: 0.15, run: 0.9, long: 1.15 } // the greeting: how far it comes up, seconds until the last piece begins, seconds for each
const m = new THREE.Matrix4(), t = new THREE.Matrix4(), v = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Euler(), flat = new THREE.Vector3(1, 1, 1), UP = new THREE.Vector3(0, 1, 0)

export function createPieces() {
  const bones = Array.from({ length: N }, () => new THREE.Bone()), skeleton = new THREE.Skeleton(bones, bones.map(() => new THREE.Matrix4()))
  const at = bones.map(b => b.matrixWorld) // the bones hang in nothing: where they are is written here directly, in the coordinates of the model
  const lift = new Float32Array(N), speed = new Float32Array(N), riders = [], landed = new Float32Array(N)
  let front = 0, hello = -1, up = false, busy = true

  function place(i) {
    const p = plan.pieces[i - 1], k = lift[i], lean = k - speed[i] * 0.035 // a tray that is lifted fast stays behind a little on its heavy side
    v.set(p.at[0] + p.by[0] * k, plan.ground + p.up * k, p.at[1] + p.by[1] * k)
    at[i].compose(v, q.setFromEuler(e.set(p.tilt[0] * lean * RAD, 0, p.tilt[1] * lean * RAD)), flat).multiply(t.makeTranslation(-p.at[0], -plan.ground, -p.at[1]))
  }

  const breath = i => { const s = (hello - (i - 1) / (N - 2) * BREATH.run) / BREATH.long; return hello < 0 || s < 0 || s > 1 ? 0 : BREATH.high * Math.sin(Math.PI * s) ** 2 }

  /** One piece, for a fraction of a second. It starts by sinking a little, swings past where it should stop, and comes down like a slab of concrete. */
  function swing(i, dt) {
    const goal = front * (N - 2) >= i - 1 + (up ? 0.001 : 0) && front > 0 ? 1 : 0, to = goal || breath(i), heavy = HEAVY[i - 1], w = goal ? 5.6 - heavy : 6.4 - heavy * 0.6
    if (goal !== swing[i]) { if (swing[i] !== undefined && goal) speed[i] -= 0.34; swing[i] = goal }
    speed[i] += (w * w * (to - lift[i]) - 2 * (goal ? 0.6 : 0.78) * w * speed[i]) * dt
    lift[i] += speed[i] * dt
    const low = goal ? -0.03 : 0
    if (lift[i] < low && speed[i] < 0) { if (!goal && speed[i] < -0.25) landed[i] = Math.min(1, -speed[i] * 0.4); lift[i] = low; speed[i] *= goal ? 0 : -0.16 }
    if (Math.abs(speed[i]) < 2e-3 && Math.abs(lift[i] - to) < 4e-4) { lift[i] = to; speed[i] = 0; return false }
    return true
  }

  const pieces = {
    at, lift, landed, skeleton,
    get up() { return up },
    /**
     * Turns every mesh into one that follows the pieces: which one, is in the alpha of its colours.
     * `tone`: gives the colour of a material by its name, for the version that is seen from outside. All of that but the glass becomes a single mesh, made of 'far', with the colours in its corners.
     * `turn`: see gl/turns.js.
     */
    async wear(scene, tone, turn) {
      const list = []; scene.traverse(o => { if (o.isMesh) list.push(o) })
      const bind = (g, material, parent) => {
        const s = new THREE.SkinnedMesh(g, material); s.bindMode = THREE.DetachedBindMode; s.bind(skeleton, new THREE.Matrix4()); s.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 6, 0), 20); s.frustumCulled = false
        parent.add(s); return s
      }
      for (const o of list) {
        settle(o); const g = o.geometry, c = g.attributes.color, n = g.attributes.position.count, who = new Uint8Array(n * 4), much = new Uint8Array(n * 4), rgb = new Uint8Array(n * 3); let plain = true
        for (let i = 0; i < n; i++) { who[i * 4] = Math.round(c.getW(i) * 255); much[i * 4] = 255; for (let k = 0; k < 3; k++) if ((rgb[i * 3 + k] = Math.round(c.getComponent(i, k) * 255)) !== 255) plain = false }
        g.setAttribute('skinIndex', new THREE.BufferAttribute(who, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(much, 4, true))
        if (plain) g.deleteAttribute('color'); else g.setAttribute('color', new THREE.BufferAttribute(rgb, 3, true))
        o.userData.parent = o.parent; o.removeFromParent(); await turn()
      }
      if (!tone) return list.map(o => bind(o.geometry, o.material, o.userData.parent))
      const glass = list.filter(o => o.material.name === 'clear'), card = list.filter(o => !glass.includes(o)), far = new THREE.MeshBasicMaterial({ name: 'far' })
      for (const { geometry: g, material } of card) { g.setAttribute('aTone', all(g, tone(material.name.split('.')[0]).toArray())); if (!g.attributes.color) g.setAttribute('color', all(g, [1, 1, 0])) } // open to the sky, and no lamp near
      return [bind(await join(card.map(o => o.geometry), { position: 3, normal: 3, color: 3, aTone: 3, skinIndex: 4, skinWeight: 4 }, turn), far, card[0].userData.parent), ...glass.map(o => bind(o.geometry, o.material, o.userData.parent))]
    },
    /** Many equal things that stand on the pieces. `who`: the piece under each. `bend(i)`: leans it by [x, z], from its foot. */
    ride(mesh, who, bend) {
      const rest = Float32Array.from(mesh.instanceMatrix.array), a = mesh.instanceMatrix.array
      const rider = () => {
        for (let i = 0; i < who.length; i++) {
          m.fromArray(rest, i * 16)
          if (bend) { const [x, z] = bend(i); if (x || z) { v.setFromMatrixPosition(m); m.premultiply(t.makeTranslation(-v.x, -v.y, -v.z)).premultiply(t.makeRotationFromEuler(e.set(z, 0, -x))).premultiply(t.makeTranslation(v.x, v.y, v.z)) } }
          if (who[i]) m.premultiply(at[who[i]])
          m.toArray(a, i * 16)
        }
        mesh.instanceMatrix.needsUpdate = true
      }
      rider.sways = !!bend; riders.push(rider); mesh.frustumCulled = false; rider(); return rider
    },
    forget(rider) { riders.splice(riders.indexOf(rider), 1) },
    /** The pins the pieces ride on, from the floor of a room or the head of a column up to the underside. */
    pins(material) {
      const mesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.026, 0.026, 1, 8, 1, true).translate(0, 0.5, 0), material, plan.pins.length), foot = new THREE.Vector3(), head = new THREE.Vector3()
      riders.push(() => {
        plan.pins.forEach(([x, y, z, i], k) => { foot.set(x, y, z); head.set(x, Math.max(y, plan.ground - (HEAVY[i - 1] ? 3 : 0.35) * plan.M), z).applyMatrix4(at[i]); const long = head.sub(foot).length(); m.compose(foot, q.setFromUnitVectors(UP, head.normalize()), v.set(1, Math.max(long, 1e-3), 1)); mesh.setMatrixAt(k, m) })
        mesh.instanceMatrix.needsUpdate = true
      })
      mesh.castShadow = true; mesh.frustumCulled = false; riders.at(-1)()
      return mesh
    },
    /** Opens or closes. `at once`: without moving. */
    go(open, atOnce) {
      up = open; hello = -1; busy = true
      if (atOnce) { front = open ? 1 : 0; for (let i = 1; i < N; i++) { lift[i] = open ? 1 : 0; speed[i] = 0; swing[i] = lift[i] } }
    },
    /** A breath: the pieces come up by a finger's breadth, one after the other, let in a line of light, and lie down again. */
    breathe() { if (!up && front === 0) { hello = 0; busy = true } },
    reset() { this.go(false, true); this.step(0) },
    /** Returns true if a piece has moved. */
    step(dt) {
      landed.fill(0)
      if (!busy) return false
      front = THREE.MathUtils.clamp(front + (up ? dt / RUN.up : -dt / RUN.down), 0, 1)
      if (hello >= 0 && (hello += dt) > BREATH.run + BREATH.long) hello = -1
      let moving = hello >= 0 || (up ? front < 1 : front > 0)
      for (let left = Math.min(dt, 0.1); left > 1e-6; left -= 1 / 240) { const d = Math.min(left, 1 / 240); for (let i = 1; i < N; i++) if (swing(i, d)) moving = true }
      for (let i = 1; i < N; i++) place(i)
      for (const r of riders) r()
      busy = moving
      return true
    },
    /** Only what bends in the wind. */
    sway() { for (const r of riders) if (r.sways) r() },
  }
  for (let i = 1; i < N; i++) { swing[i] = 0; place(i) }
  return pieces
}
