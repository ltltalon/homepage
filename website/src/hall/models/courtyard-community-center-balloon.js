// The community centre: the one red thing in it. A child in the room for families holds a balloon. Under the roof there is no space for it, so it only goes up when the roof is off, and is pulled in the moment the roof comes back.
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { spring } from '../../desk/craft.js'
import { stuff } from './shelf.js'

const LOW = 0.42, HIGH = 1.72, R = 0.2 // how long the string is that it is given, and how large the balloon is

/** `foot`: where the child stands, `tall`: how tall it is. */
export function balloon(foot, tall) {
  const ball = new THREE.SphereGeometry(R, 24, 18), p = ball.attributes.position
  for (let i = 0; i < p.count; i++) { const y = p.getY(i) / R, k = y < 0 ? 1 - 0.16 * y * y : 1; p.setXYZ(i, p.getX(i) * k, (y < 0 ? y * 1.22 : y * 1.04) * R + R * 1.3, p.getZ(i) * k) }
  ball.computeVertexNormals()
  const body = mergeGeometries([ball, new THREE.ConeGeometry(R * 0.17, R * 0.2, 10).translate(0, R * 0.08, 0)]), string = new THREE.CylinderGeometry(0.009, 0.009, 1, 5).translate(0, 0.5, 0)
  const object = new THREE.Group(), top = new THREE.Mesh(body, stuff('card', { color: '#c2402f', roughness: 0.5 })), line = new THREE.Mesh(string, stuff('ink'))
  object.position.set(foot[0] + 0.12, foot[1] + tall * 0.62, foot[2] + 0.05); object.add(top, line) // from its hand
  const long = spring(1.1, 0.5), last = new THREE.Vector3(), to = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0)
  let time = 0
  function put(x, z) { to.set(x, long.x, z); line.scale.y = to.length(); line.quaternion.setFromUnitVectors(up, last.copy(to).normalize()); top.position.copy(to); top.rotation.set(z * 0.5, 0, -x * 0.5) }
  long.x = long.to = LOW; put(0, 0)
  return {
    object,
    jump() { if (long.x === LOW && !time) return; long.x = long.to = LOW; long.v = 0; time = 0; put(0, 0) },
    /** `free`: there is nothing above it. It keeps moving a little as long as somebody is in the room, and throws no shadow, so that costs next to nothing. */
    step(st, free, calm) {
      long.to = free ? HIGH : LOW
      if (calm) { if (long.x !== long.to) { long.x = long.to; put(0, 0) } return }
      if (!free && long.x > LOW) { long.x += (LOW - long.x) * Math.min(1, st.dt * 9); long.v = 0 } else long.step(st.dt) // a child pulls faster than a balloon rises
      if (long.x === LOW && !free) return
      time += st.dt; const much = Math.max(0, long.x - LOW) * 0.075
      put(Math.sin(time * 1.1) * much + Math.sin(time * 2.7) * much * 0.3, Math.cos(time * 0.83) * much * 0.7)
    },
  }
}
