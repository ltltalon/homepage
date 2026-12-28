// Joint rotations are relative to a straight T pose. Targets use seat coordinates
// (+x the sitter's right, +z towards the chair back) with no swivel applied.
import * as THREE from 'three'
import { DESK_SCALE } from './model.js'
const v = (x, y, z) => new THREE.Vector3(x, y, z)
const q = () => new THREE.Quaternion()
const e = new THREE.Euler()
const clamp = THREE.MathUtils.clamp

export function createRig(object, joints) {
  const rest = {}
  for (const [name, node] of Object.entries(joints)) rest[name] = { node, p: node.position.clone(), q: node.quaternion.clone() }
  const has = name => !!rest[name]
  function set(name, rotation) {
    if (has(name)) joints[name].quaternion.copy(rotation).multiply(rest[name].q)
  }
  const rotation = q()
  function turn(name, x = 0, y = 0, z = 0) {
    set(name, rotation.setFromEuler(e.set(x, y, z, 'YXZ')))
    // Half-angle support keeps the round knees from collapsing as they fold.
    if (name === 'shinL' || name === 'shinR') set('bend' + name.at(-1), rotation.setFromEuler(e.set(x / 2, y / 2, z / 2, 'YXZ')))
  }
  const root = joints.root, body = joints.body
  const to = v(), elbow = v(), pole = v(), fore = v(), up = q(), down = q(), wrist = q(), inv = q(), axes = q()
  const arms = {}
  for (const s of ['R', 'L']) {
    arms[s] = {
      dir: v(s === 'R' ? -1 : 1, 0, 0),
      l1: rest['fore' + s].p.length(),
      l2: rest['hand' + s].p.length(),
    }
  }
  // The elbow follows its own pole. Forearm twist shares the wrist rotation,
  // keeping the ribbed cuff round when the palm turns to face the visitor.
  function reach(s, at, bend, palm) {
    const { l1, l2, dir } = arms[s]
    const mirror = (a, source) => a.set(-source.x, source.y, -source.z)
    inv.copy(body.quaternion).invert()
    mirror(to, at).divideScalar(DESK_SCALE).sub(root.position).sub(body.position).applyQuaternion(inv).sub(joints['arm' + s].position)
    const length = clamp(to.length(), Math.abs(l1 - l2) + 0.012, (l1 + l2) * .999)
    to.setLength(length)
    mirror(pole, bend).applyQuaternion(inv)
    pole.addScaledVector(to, -pole.dot(to) / (length * length)).normalize()
    const along = (length * length + l1 * l1 - l2 * l2) / (2 * length)
    elbow.copy(to).multiplyScalar(along / length).addScaledVector(pole, Math.sqrt(Math.max(0, l1 * l1 - along * along)))
    fore.subVectors(to, elbow).normalize()
    up.setFromUnitVectors(dir, elbow.normalize())
    axes.copy(inv).multiply(palm)
    down.setFromUnitVectors(wristAxis.copy(dir).applyQuaternion(axes), fore).multiply(axes)
    wrist.copy(down).invert().multiply(axes)
    set('arm' + s, up)
    set('fore' + s, up.invert().multiply(down))
    set('hand' + s, wrist)
  }
  const wristAxis = v()
  function fingers(s, angles, spread = 0) {
    const sign = s === 'R' ? 1 : -1
    for (let i = 0; i < 5; i++) {
      const b = angles[i] ?? angles[0]
      const open = spread * (i === 0 ? 1.32 : 2.44 - i) * sign
      turn('f' + i + s, i ? 0 : b * .54, open, b * sign)
      turn('g' + i + s, 0, 0, b * sign * (i ? 1.08 : .61))
    }
  }
  // Bring the four spread fingers of the T pose together first. The thumb
  // opposes them across the palm, over the folded middle and ring fingers.
  const curlQ = q(), rollQ = q(), axisY = v(0, 1, 0), axisZ = v(0, 0, 1)
  function poseHand(s, curl = .18, index = 0, grip = 0, fan = 0) {
    const sign = s === 'R' ? 1 : -1
    const closed = Math.max(index, grip)
    for (let i = 1; i < 5; i++) {
      const fold = i === 1 ? grip : closed
      const idle = curl * (.66 + .125 * i) * (1 - closed)
      const yaw = (2.45 - i) * sign * (fan - .144)
      const local = (2.45 - i) * sign * -.137 * fold
      set('f' + i + s, curlQ.setFromAxisAngle(axisY, yaw - local)
        .multiply(rollQ.setFromAxisAngle(axisZ, sign * (idle + fold * (1.37 + .026 * i))))
        .multiply(rollQ.setFromAxisAngle(axisY, local)))
      // A tight bend compresses a linearly skinned fingertip. Restore its pad.
      joints['g' + i + s].scale.set(1, 1 + .41 * fold, 1 + .14 * fold)
      turn('g' + i + s, 0, 0, sign * (idle + fold * 1.835))
    }
    // The first metacarpal travels with the pad as the thumb opposes.
    const thumb = rest['f0' + s]
    thumb.node.position.copy(thumb.p)
    thumb.node.position.x -= sign * .15 * closed
    thumb.node.position.y -= .122 * closed
    thumb.node.position.z += .085 * closed
    turn('f0' + s, .18 + closed * .82, -sign * (.2 + closed * .03), sign * (.115 + closed * .495))
    turn('g0' + s, closed * .66, -sign * (.08 + closed * .72), sign * (.08 + closed * .39))
  }
  function seated(sink = 0, kick = 0, step = 0) {
    const five = rest.root.p.y > 4
    // Raise the upper body clear of the shorts while the seat takes the weight.
    body.position.y = rest.body.p.y + (five ? .229 : 0)
    root.position.set(0, (five ? .584 : .59) + sink / DESK_SCALE, five ? .218 : .128)
    for (const s of ['L', 'R']) {
      const k = s === 'R' ? -1 : 1
      turn('leg' + s, -1.46, k * .084, k * .03)
      turn('shin' + s, 1.56 - kick + step * k)
      turn('foot' + s, .035 + kick * .65 - step * k * .38)
    }
  }
  return { rest, arms, has, set, turn, reach, fingers, poseHand, seated }
}
