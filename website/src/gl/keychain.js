// One keychain, hanging in the air the way it hangs on a bag: it sways when the page moves, it can be held and flung.
// Scrolling changes the leather, and the whole stage takes a tint of it. It turns round for that, and comes back with the other dog on.
import * as THREE from 'three'
import { calm, clamp, damp, shadows, shadowPlane, stand, sun, watch } from './engine.js'
import { createChains } from './keys/chain.js'
import { createCharm, LEATHERS, warmCharm } from './keys/charm.js'

const PETS = ['rocky', 'collie'], WEARS = { ivory: 0, black: 1, orange: 0, yellow: 1 }
export const leatherAt = p => Math.min(3, Math.floor(clamp(p, 0, 0.999) * 4))
export const warmKeychain = () => warmCharm(PETS)

export const buildKeychain = () => async ({ env, stage }) => {
  const { scene, camera, need, aim } = stand(env, { fov: 22, w: 1.15, h: 2.16, power: 0.62 })
  const light = sun(scene, { color: 0xfff3e2, power: 3, pos: [-1.7, 2.3, 2.9], area: 1.9, radius: 7, bias: -0.0002 }), moved = watch(light, 0.003) // it always sways a little: half a pixel is soon enough for a soft shadow
  light.shadow.camera.far = 9; light.shadow.normalBias = 0.004; light.target.position.set(0, -0.95, 0); light.position.y -= 0.95
  const wall = shadowPlane(8, 0.17, 0x1a0800); wall.position.set(0, -0.9, -0.44); scene.add(wall)

  const charm = await createCharm(PETS); shadows(charm.object)
  const hook = new THREE.Vector3(), chains = await createChains([hook], { free: calm ? 0.2 : 1 }), turning = new THREE.Group()
  turning.add(charm.object); scene.add(turning)

  /* it turns by whole rounds; what changes, changes while its back is turned */
  let yaw = 0, vyaw = 0, goal = 0, leather = -1, next = 0, top = null, px = null, py = 0, lift = 0, start = null, dragged = 0
  const wear = i => { leather = i; charm.wear(WEARS[LEATHERS[i].id]) }

  const eye = new THREE.Raycaster(), inside = new THREE.Matrix4(), was = new THREE.Ray(), now = new THREE.Ray(), plane = new THREE.Plane(), v = new THREE.Vector3(), face = new THREE.Vector3(), ndc = new THREE.Vector2()
  const sight = (x, y, ray) => { eye.setFromCamera(ndc.set(x, y), camera); return ray.copy(eye.ray).applyMatrix4(inside) }
  charm.follow(chains.links[0])
  // a finger that holds it does not scroll the page
  const shut = new AbortController()
  stage.canvas.addEventListener('touchmove', e => { if (chains.held && e.cancelable && !(stage.state.show?.own < 1)) e.preventDefault() }, { passive: false, signal: shut.signal })

  return {
    scene, camera,
    press(st) {
      inside.copy(turning.matrixWorld).invert()
      const ray = sight(st.pointer.x, st.pointer.y, now), hit = chains.pick(ray, 0.05) ?? chains.pick(ray, 0.2)
      if (hit) { chains.grab(hit); start = hit.point; lift = 0 }
      dragged = st.drag.x
    },
    release() { chains.drop(); start = null },
    holds: () => !!chains.held,
    dispose() { shut.abort(); charm.dispose(); light.shadow.map?.dispose(); wall.geometry.dispose(); wall.material.dispose() },
    update(st) {
      const dt = Math.min(st.dt, 1 / 30), i = leatherAt((st.p - 0.12) / 0.8), { pointer, show } = st
      if (show?.fresh) { leather = -1; yaw = vyaw = goal = 0 }

      if (leather < 0) { wear(i); charm.paint(LEATHERS[i].id); next = i; stage.section.dataset.leather = LEATHERS[i].id }
      if (i !== next) {
        stage.section.dataset.leather = LEATHERS[i].id
        if (calm) wear(i); else if (Math.abs(goal - yaw) < 1.2) goal += Math.PI * 2 * Math.sign(i - next)
        next = i
      }
      if (leather !== next && Math.cos(yaw) < 0.1) wear(next)
      if (leather !== next && Math.abs(goal - yaw) < 1.2) goal += Math.PI * 2 // it came round too early: once more
      charm.paint(LEATHERS[leather].id, 1 - Math.exp(-14 * dt))

      // a drag beside it turns it, a drag on it takes it along
      const drag = st.drag.x - dragged; dragged = st.drag.x
      if (st.drag.on && !chains.held) { yaw += drag * 0.011; vyaw = 0; const k = Math.round(yaw / (Math.PI * 2)) * Math.PI * 2; if (leather === next) goal = k }
      else for (let n = 0; n < 3; n++) { const h = dt / 3; vyaw += ((goal - yaw) * 34 - vyaw * 8.6) * h; yaw += vyaw * h }
      const idle = calm ? 0 : Math.sin(st.t * 0.6) * 0.12
      turning.rotation.y = yaw - 0.24 + idle + (pointer.over && !calm ? pointer.x * 0.22 : 0)
      turning.position.y = (1 - st.enter) * 0.45
      turning.updateMatrixWorld(); inside.copy(turning.matrixWorld).invert()

      if (chains.held && start) {
        lift = damp(lift, 0.12, 9, dt); plane.setFromNormalAndCoplanarPoint(camera.getWorldDirection(v).transformDirection(inside), v.clone().multiplyScalar(-lift).add(start))
        if (sight(pointer.x, pointer.y, now).intersectPlane(plane, v)) chains.lead(v, face.copy(plane.normal).negate())
      } else {
        const far = px === null ? 9 : Math.abs(pointer.x - px) + Math.abs(pointer.y - py)
        if (far > 0.0005 && far < 0.4) chains.brush(sight(px, py, was), sight(pointer.x, pointer.y, now), Math.max(st.dt, 0.004))
      }
      px = pointer.over || st.drag.on ? pointer.x : null; py = pointer.y

      // the page pulls it along; on the home page (work/stage.js) that is the screen it hangs on
      const move = top === null ? 0 : clamp(show ? show.pull * 0.6 : (st.p - top) / Math.max(dt, 0.004), -1.2, 1.2); top = st.p
      if (!calm && Math.abs(move) > 0.004) chains.wind(v.set(move * 9, Math.abs(move) * 2, 0).transformDirection(inside).multiplyScalar(Math.abs(move) * (show ? 15 : 9)), show ? Math.abs(move) * 3.2 : 2.2, dt)
      if (chains.step(st.dt)) { charm.follow(chains.links[0]); light.shadow.needsUpdate = true }
      moved(turning.rotation.y, turning.position.y, leather)

      need.y = -0.935
      aim(st)
    },
  }
}
