// The stand a model is shown on: a thin top on a light steel frame with crossed rods, the big sister of the desk (desk/room/furniture.js).
// The table stays where it is. A round plate lies on it, and the model turns on that; the dark gap between the two is what shows that it can.
// All eight tables are one mesh, and so is the soft dark under them and under the models.
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { between, rounded } from '../desk/room/parts.js'
import { BLACK, RUBBER, WHITE, ZINC, chamfered, painted, piece } from './boards/kit.js'
import { ROOM, ROOMS, STAND } from './layout.js'

const { w: W, d: D, h: H } = STAND, BOARD = [30, 18] // what lies on every stand, see board() in models/shelf.js
const TOP = 7.56, THIN = 0.34, PLATE = 7.2 // upper face of the table, its thickness, radius of the round plate
const TUBE = 0.42, X = W / 2 - 1.7, Z = D / 2 - 1.5 // the frame stands back under the top, which looks thinner for it
/** Tables that do not stand square to the walls, in degrees. They stand a little further back, or a corner would come too near to the robot's way. */
const TURN = { 'academy-of-arts-and-design': 14 }

// the edge of the top, from above: white, then birch in crossed layers, then white
const LAYERS = [[0.05, 0xf4f0e8], [0.07, 0xdcb888], [0.05, 0xa87d50], [0.07, 0xdcb888], [0.05, 0xa87d50], [0.05, 0xf4f0e8]]

/* ---------- the table ---------- */

function rim(outline, y0, y1, look) {
  const at = [], face = [], index = [], n = outline.length
  outline.forEach(([x, z], i) => {
    const [ax, az] = outline[(i + n - 1) % n], [bx, bz] = outline[(i + 1) % n], l = Math.hypot(bx - ax, bz - az), k = i * 2
    at.push(x, y0, z, x, y1, z); for (let s = 0; s < 2; s++) face.push((bz - az) / l, 0, (ax - bx) / l)
    const m = (i + 1) % n * 2; index.push(k, k + 1, m, m, k + 1, m + 1)
  })
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(face, 3)); g.setIndex(index)
  return piece(g, look)
}

function buildTable() {
  const list = [], add = (look, g) => list.push(piece(g, look))
  const box = (look, w, h, d, x, y, z, r = 0.05) => add(look, chamfered(w, h, d, r).translate(x, y, z))
  const rod = (look, r, h, x, y, z, seg = 14, top = r) => add(look, new THREE.CylinderGeometry(top, r, h, seg).translate(x, y, z))

  /* the top */
  const outline = rounded(W, D, 0.5, 5), lid = new THREE.ShapeGeometry(new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y))))
  add(WHITE, lid.clone().rotateX(-Math.PI / 2).translate(0, TOP, 0)); add(WHITE, lid.rotateX(Math.PI / 2).translate(0, TOP - THIN, 0))
  let y = TOP
  for (const [t, color] of LAYERS) { list.push(rim(outline, y - t, y, [color, 0.62])); y -= t }

  /* the round plate */
  const lathe = pts => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), 64)
  add(BLACK, lathe([[PLATE - 1.1, TOP], [PLATE - 1.1, H - 0.2]])); add(ZINC, lathe([[PLATE - 1.1, H - 0.2], [PLATE - 0.04, H - 0.2], [PLATE, H - 0.16], [PLATE, H - 0.04], [PLATE - 0.04, H]]))

  /* the frame */
  const rail = TOP - THIN - 0.1 - TUBE / 2, foot = 0.34, low = 1.15
  for (const s of [-1, 1]) {
    for (const t of [-1, 1]) {
      box(BLACK, TUBE, rail - foot + TUBE / 2, TUBE, s * X, (rail + TUBE / 2 + foot) / 2, t * Z)
      rod(ZINC, 0.09, 0.3, s * X, 0.22, t * Z, 10); rod(RUBBER, 0.26, 0.12, s * X, 0.06, t * Z, 18, 0.21)
      box(BLACK, 1.1, 0.1, 1.1, s * (X - 0.3), TOP - THIN - 0.05, t * (Z - 0.3), 0.03) // what the top is screwed to
    }
    box(BLACK, TUBE, TUBE, Z * 2 - TUBE, s * X, rail, 0); box(BLACK, X * 2 - TUBE, TUBE, TUBE, 0, rail, s * Z)
    box(BLACK, TUBE * 0.8, TUBE * 0.8, Z * 2 - TUBE, s * X, low, 0, 0.04)
  }
  // Two rods cross under the top, from the back rail down to the front feet. They hold the frame square, and from above one sees them come out of the dark.
  for (const s of [-1, 1]) {
    const a = [s * (X - 0.2), rail - 0.1, -Z + 0.2], b = [-s * (X - 0.2), low, Z - 0.35]
    add(BLACK, between([a[0], a[1] + s * 0.09, a[2]], [b[0], b[1] + s * 0.09, b[2]], 0.17, 0.17, 0.07))
  }
  const mid = (rail - 0.1 + low) / 2, tilt = Math.atan2(rail - 0.1 - low, Z * 2)
  for (const [look, r, h, seg] of [[BLACK, 0.44, 0.44, 28], [ZINC, 0.13, 0.54, 6]]) add(look, new THREE.CylinderGeometry(r, r, h, seg).rotateX(tilt).translate(0, mid, 0))
  return mergeGeometries(list)
}

function tables() {
  const m = new THREE.InstancedMesh(buildTable(), painted(), ROOMS.length), at = new THREE.Matrix4()
  ROOMS.forEach((r, i) => m.setMatrixAt(i, at.makeRotationY(turned(r)).setPosition(...foot(r))))
  m.castShadow = m.receiveShadow = true; m.raycast = () => {}
  return m
}
const turned = r => (TURN[r.id] ?? 0) * Math.PI / 180, foot = r => [r.at[0] + STAND.at[0], r.at[1], STAND.at[2] - (TURN[r.id] ? 3.4 : 0)]

/* ---------- the dark under it ---------- */

// Worked out, not painted: how much of the light from above a board of that size takes from every point below it, which has a formula.
const vertexShader = /* glsl */`
  attribute vec3 tint; attribute float room; varying vec2 vAt; varying vec3 vTint; varying float vTurn, vTop, vFull; uniform float turn[${ROOMS.length}], full[${ROOMS.length}];
  void main() { int n = int(abs(room) - 0.5); vAt = uv; vTint = tint; vTop = step(0.0, room); vTurn = turn[n]; vFull = full[n]; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`
const fragmentShader = /* glsl */`
  varying vec2 vAt; varying vec3 vTint; varying float vTurn, vTop, vFull;
  float corner(float a, float b, float c) { float p = sqrt(a * a + c * c), q = sqrt(b * b + c * c); return (a / p * atan(b / p) + b / q * atan(a / q)) / 6.2832; }
  float under(vec2 p, vec2 h, float c) { return corner(h.x - p.x, h.y - p.y, c) + corner(h.x + p.x, h.y - p.y, c) + corner(h.x - p.x, h.y + p.y, c) + corner(h.x + p.x, h.y + p.y, c); }
  void main() {
    float dark;
    if (vTop > 0.5) { // on the table: the edge of the board that lies on it, however it is turned
      vec2 p = mat2(cos(vTurn), sin(vTurn), -sin(vTurn), cos(vTurn)) * vAt, d = abs(p) - vec2(${BOARD.map(n => n / 2 + '.0').join()});
      float far = length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
      dark = far > 0.0 ? 0.62 * (1.0 - far / sqrt(far * far + 2.6)) : min(0.92, 0.62 - far * 0.5);
      dark *= vFull;
    } else { // on the floor: the top, and the four feet
      vec2 q = abs(abs(vAt) - vec2(${X.toFixed(2)}, ${Z.toFixed(2)}));
      dark = under(vAt, vec2(${W / 2}.0, ${D / 2}.0), ${(TOP - THIN).toFixed(2)}) * 0.8 + 0.34 * exp(-dot(q, q) * 2.6);
      vec2 e = vec2(${W / 2}.0, ${D / 2}.0) + 9.0 - abs(vAt); dark *= smoothstep(0.0, 7.0, min(e.x, e.y));
    }
    float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5; // or the slow gradient would show steps
    gl_FragColor = vec4(mix(vec3(1.0), vTint, dark) + grain / 170.0, 1.0);
  }`

/** `tops`: in every room the group a model is put into. It turns, and there may be nothing in it yet. */
function shades(tops) {
  const at = [], uv = [], tint = [], room = [], index = [], c = new THREE.Color(), ink = new THREE.Color(0x1d1411)
  /** `place` and `mean`: how far what is drawn, and what it is a drawing of, is turned. */
  const quad = ([x, y, z], [x0, z0, x1, z1], n, place, mean) => {
    const k = at.length / 3, spin = (a, b, by) => [a * Math.cos(by) + b * Math.sin(by), b * Math.cos(by) - a * Math.sin(by)]
    for (const q of [[x0, z0], [x0, z1], [x1, z1], [x1, z0]]) { const [a, b] = spin(...q, place); at.push(x + a, y, z + b); uv.push(...spin(...q, mean)); tint.push(c.r, c.g, c.b); room.push(n) }
    index.push(k, k + 1, k + 2, k, k + 2, k + 3)
  }
  ROOMS.forEach((r, i) => {
    const [x, y, z] = foot(r), by = turned(r), wide = W / 2 * Math.cos(by) + D / 2 * Math.sin(by) + 9, deep = D / 2 * Math.cos(by) + W / 2 * Math.sin(by) + 9
    c.set(r.c).convertLinearToSRGB().multiplyScalar(0.5).lerp(ink.clone().convertLinearToSRGB(), 0.62) // what light there is under a table has come from the walls
    quad([x, y + 0.03, z], [-wide, -deep, Math.min(wide, ROOM.w / 2 - STAND.at[0]), deep], -(i + 1), 0, -by) // on the floor it ends at the wall
    quad([x, y + TOP + 0.012, z], [-W / 2 + 0.3, -D / 2 + 0.3, W / 2 - 0.3, D / 2 - 0.3], i + 1, by, 0)
  })
  const g = new THREE.BufferGeometry()
  for (const [name, list, size] of [['position', at, 3], ['uv', uv, 2], ['tint', tint, 3], ['room', room, 1]]) g.setAttribute(name, new THREE.Float32BufferAttribute(list, size))
  g.setIndex(index)
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    vertexShader, fragmentShader, uniforms: { turn: { value: ROOMS.map(() => 0) }, full: { value: ROOMS.map(() => 0) } }, transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
    blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
  }))
  m.renderOrder = -1; m.raycast = () => {}
  m.onBeforeRender = () => { const { turn, full } = m.material.uniforms; tops.forEach((t, i) => { turn.value[i] = t.parent.rotation.y; full.value[i] = +t.children.some(c => c.visible) }); m.material.uniformsNeedUpdate = true }
  return m
}

/* ---------- a room's own ---------- */

const all = []
/** `slot` stands on the floor of the room, `turning` turns, `top` is where the model goes. */
export function buildStand(r) {
  const slot = new THREE.Group(), turning = new THREE.Group(), top = new THREE.Group()
  slot.position.set(...foot(r)); slot.rotation.y = turned(r); top.position.y = H; turning.add(top); slot.add(turning)
  if (all.length === ROOMS.length) all.length = 0
  if (all.push(top) === 1) { const shared = new THREE.Group(); shared.position.copy(slot.position).negate(); shared.add(tables(), shades(all)); slot.add(shared) } // the first one carries the tables for all, and stands square
  return { slot, turning, top }
}
