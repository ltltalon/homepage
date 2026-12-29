// The keyboard: 75%, a row of function keys, a knob, a coiled cable, and six characters on F1–F6. It stands on the desk, and again at the end of the keycap page.
// Built in millimetres: standing on y = 0, the front at +z. All of it is one mesh and one draw call, in which every key moves by itself.
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { clamp, damp, lerp, model } from '../engine.js'
import { turns } from '../turns.js'
import { coat, coated, outline, skin, tube, unpack } from './shapes.js'

export const U = 19.05 // from one key to the next
const ANGLE = 5.5 * Math.PI / 180, RIM = 6.6, REST = 4.6, TRAVEL = 3.9 // heights over the plate; the plate is y = 0 inside the case
const CLICK = -Math.PI / 12 // the knob turns from one click to the next
export const NECK = new THREE.Vector3(0, 9, -1) // where a head turns

/** F1–F6. The ears of the golden one are wider than a key, so it stands at the edge, next to the narrowest of the others. */
export const CREW = ['golden', 'man-black-hair', 'orange-cat', 'man-red-beard', 'samoyed', 'corgi']

export const SAGE = { cap: 0xf6efe3, mod: 0xa9ae98, accent: 0xea4306, ink: '#3b2c22', shell: 0xf1e9dc, foot: 0xa9ae98, plate: 0x3a332c, cable: 0xa9ae98, metal: 0xd9d5cc }

/* ---------- which key is where ---------- */

// label:code*width. Two signs are printed one above the other. _ is a gap.
const ROWS = [
  'Esc:Escape _.25 F1:F1 F2:F2 F3:F3 F4:F4 _.25 F5:F5 F6:F6 F7:F7 F8:F8 _.25 F9:F9 F10:F10 F11:F11 F12:F12 _.25 Del:Delete',
  '~`:Backquote !1:Digit1 @2:Digit2 #3:Digit3 $4:Digit4 %5:Digit5 ^6:Digit6 &7:Digit7 *8:Digit8 (9:Digit9 )0:Digit0 _-:Minus +=:Equal Backspace:Backspace*2 _.25 Home:Home',
  'Tab:Tab*1.5 Q:KeyQ W:KeyW E:KeyE R:KeyR T:KeyT Y:KeyY U:KeyU I:KeyI O:KeyO P:KeyP {[:BracketLeft }]:BracketRight |\\:Backslash*1.5 _.25 PgUp:PageUp',
  'Caps:CapsLock*1.75 A:KeyA S:KeyS D:KeyD F:KeyF G:KeyG H:KeyH J:KeyJ K:KeyK L:KeyL :;:Semicolon "\':Quote Enter:Enter*2.25 _.25 PgDn:PageDown',
  'Shift:ShiftLeft*2.25 Z:KeyZ X:KeyX C:KeyC V:KeyV B:KeyB N:KeyN M:KeyM <,:Comma >.:Period ?/:Slash Shift:ShiftRight*1.75 _.25 ↑:ArrowUp End:End',
  'Ctrl:ControlLeft*1.25 Opt:AltLeft*1.25 Cmd:MetaLeft*1.25 :Space*6.25 Cmd:MetaRight Fn:Fn Ctrl:ControlRight _.25 ←:ArrowLeft ↓:ArrowDown →:ArrowRight',
]
const FIELD = { w: 16.25 * U, d: 6.25 * U }
const KEYS = ROWS.flatMap((row, r) => {
  let x = 0
  return row.split(' ').flatMap(s => {
    const gap = s.match(/^_([\d.]+)$/)
    if (gap) { x += +gap[1]; return [] }
    const [, label, code, w = 1] = s.match(/^(.*):(\w+?)(?:\*([\d.]+))?$/), k = { label, code, w: +w, row: r, x: (x + w / 2) * U - FIELD.w / 2, z: (r + (r ? 0.75 : 0.5)) * U - FIELD.d / 2 }
    x += +w
    return [k]
  })
})
const KNOB = { x: 15.75 * U - FIELD.w / 2, z: 0.5 * U - FIELD.d / 2 }

/* ---------- caps ---------- */

// Every row has a shape of its own: tall and leaning towards the hands at the back, low in the middle, leaning away at the front.
const SHAPE = [[9.3, 7], [9.3, 7], [7.9, 3], [7.2, -1], [7.4, -6], [7.4, -6]].map(([h, lean]) => ({ h, lean: Math.tan(lean * Math.PI / 180) }))

function cap({ w, row, code }, near) {
  const { h, lean } = SHAPE[row], n = near ? 4 : 2, mx = near ? Math.round(6 + w * 2) : 3, mz = near ? 3 : 1, edge = 0.75
  const W = w * U - 0.85, D = U - 0.85, w1 = w * U - 6.1, d1 = 14.5, back = -0.7, wide = code === 'Space'
  // the top is a trough from left to right, the space bar a hill from front to back
  const top = (x, z) => h - z * lean + (wide ? 0.9 * (1 - Math.min(1, Math.abs(2 * z / d1)) ** 2) : -0.95 * (1 - Math.min(1, Math.abs(2 * x / w1)) ** (1 + w)))
  const ring = (grow, sink, k = 1) => outline(w1 + grow * 2, d1 + grow * 2, 2 + grow * 0.4, n, mx, mz).map(([x, z]) => [x * k, top(x * k, z * k) - sink, z * k + back])
  const foot = outline(W, D, 1, n, mx, mz).map(([x, z]) => [x, 0, z]), brow = ring(edge, edge)
  const between = t => foot.map((p, i) => p.map((v, c) => lerp(v, brow[i][c], t)))
  const rings = near ? [foot, between(0.3), between(0.65), brow, ring(edge * 0.29, edge * 0.29), ring(0, 0), ring(0, 0, 0.9), ring(0, 0, 0.6), ring(0, 0, 0.3)] : [foot, between(0.5), brow, ring(0, 0), ring(0, 0, 0.6)]
  const list = [skin(rings, [0, top(0, 0), back])]
  if (near && (code === 'KeyF' || code === 'KeyJ')) { // the little bars that the index fingers look for
    const z = 4.6, bar = (g, y) => outline(3.6 + g, 0.5 + g, 0.25 + g / 2, 3).map(([x, q]) => [x, top(x, z) + y, q + z + back])
    list.push(skin([bar(0.4, -0.1), bar(0.3, 0.3), bar(-0.1, 0.42)], [0, top(0, z) + 0.44, z + back]))
  }
  return coat(list.length > 1 ? mergeGeometries(list) : list[0], 0xffffff, { rough: 0.62, shade: (x, y) => lerp(0.42, 1, clamp(y / (h * 0.66))) })
}

/** What is printed on the caps: one picture of the whole field, seen from above. */
async function legends(ink) {
  await document.fonts.load('600 40px "RF Text"').catch(() => {})
  const s = 2048 / FIELD.w, c = document.createElement('canvas'); c.width = 2048; c.height = Math.round(FIELD.d * s)
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height)
  g.fillStyle = g.strokeStyle = ink; g.textBaseline = 'alphabetic'; g.lineCap = 'butt'
  const write = (text, size, x, z) => { g.font = `600 ${size * s}px "RF Text", sans-serif`; g.fillText(text, x * s, z * s) }
  for (const k of KEYS) {
    if (!k.label || CREW[+k.code.match(/^F(\d)$/)?.[1] - 1]) continue
    const x = k.x + FIELD.w / 2 - (k.w * U - 6.3) / 2 + 1.5, z = k.z + FIELD.d / 2 - 0.7 - 7.2 + 1.5
    const arrow = '↑→↓←'.indexOf(k.label)
    if (arrow >= 0) {
      g.save(); g.translate((k.x + FIELD.w / 2) * s, (k.z + FIELD.d / 2 - 0.7) * s); g.rotate(arrow * Math.PI / 2); g.lineWidth = 0.75 * s
      g.beginPath(); g.moveTo(0, 2.6 * s); g.lineTo(0, -2.3 * s); g.moveTo(-2.1 * s, -0.4 * s); g.lineTo(0, -2.5 * s); g.lineTo(2.1 * s, -0.4 * s); g.stroke(); g.restore()
    } else if (k.label.length === 2 && !/^\w/.test(k.label)) { write(k.label[0], 4.4, x, z + 3.5); write(k.label[1], 4.4, x, z + 9.6) }
    else if (k.label.length === 1) write(k.label, 6.4, x, z + 4.6)
    else write(k.label, 3.3, x, z + 2.6)
  }
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8
  return map
}
/** Lays that picture over a mesh at `x`, `z`, or, without a place, puts all of it on a white spot. */
function print(g, at) {
  const p = g.attributes.position, uv = new Float32Array(p.count * 2)
  for (let i = 0; i < p.count; i++) uv.set(at ? [(p.getX(i) + at.x) / FIELD.w + 0.5, 0.5 - (p.getZ(i) + at.z) / FIELD.d] : [1.75 / 16.25, 1 - 0.5 / 6.25], i * 2)
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
  return g
}

/* ---------- case, knob, cable ---------- */

const round = (r, n, wave = 0) => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2, q = r + (i % 2 ? wave : 0); return [Math.cos(a) * q, Math.sin(a) * q] })
const lift = (pts, y) => pts.map(([x, z]) => [x, typeof y === 'function' ? y(z) : y, z])
const FRONT = 17 // height of the case at the front edge
const CASE = { w: FIELD.w + 17, d: FIELD.d + 17, r: 7 }
const SINK = FRONT - RIM + (CASE.d / 2) * Math.tan(ANGLE), desk = y => z => z * Math.tan(ANGLE) - SINK + y // a height over the desk, seen from inside the case

function shell(near, colors) {
  const n = near ? 9 : 4, out = i => outline(CASE.w - i * 2, CASE.d - i * 2, CASE.r - i * 0.7, n), hole = i => outline(FIELD.w + 0.8 + i * 2, FIELD.d + 0.8 + i * 2, 1.8 + i, n)
  const seam = -4.2, foot = skin([lift(out(4), desk(0.9)), lift(out(2.2), desk(1)), lift(out(0.9), desk(2.4)), lift(out(0.9), seam)])
  const gap = skin([lift(out(2), seam - 0.2), lift(out(2), seam + 1)])
  const body = skin([lift(out(2), seam + 0.9), lift(out(0.7), seam + 0.9), lift(out(0), seam + 1.6), lift(out(0), RIM - 1.5), lift(out(0.42), RIM - 0.42), lift(out(1.5), RIM), lift(hole(0.7), RIM), lift(hole(0.2), RIM - 0.2), lift(hole(0), RIM - 0.7)])
  const wall = skin([lift(hole(0), RIM - 0.7), lift(hole(0), 0)]), plate = skin([lift(hole(0), 0)], [0, 0, 0])
  return [
    coat(foot, colors.foot, { rough: 0.5 }), coat(gap, colors.plate, { rough: 0.9, shade: () => 0.4 }), coat(body, colors.shell, { rough: 0.5 }),
    coat(wall, colors.shell, { rough: 0.7, shade: (x, y) => lerp(0.2, 1, y / RIM) }), coat(plate, colors.plate, { rough: 0.9, shade: () => 0.6 }),
  ]
}

function knob(near, colors) {
  const n = near ? 120 : 28, k = near ? 0.28 : 0, at = (r, y, wave = 0) => lift(round(r, n, wave), y)
  const list = [
    coat(skin([at(8, 0), at(8, 3), at(8.6, 3.4), at(8.6, 4, k), at(8.6, 12.4, k), at(8.6, 12.8), at(8, 13.6), at(7.2, 13.7), at(6.6, 13.2), at(3, 12.9)], [0, 12.85, 0]), colors.metal, { metal: 0.6, rough: 0.38 }),
  ]
  const mark = (g, y) => outline(0.9 + g, 3 + g, 0.45 + g / 2, 3).map(([x, z]) => [x, y, z - 4.4])
  list.push(coat(skin([mark(0, 12.9), mark(0, 13.4)], [0, 13.45, -4.4]), colors.accent, { rough: 0.6 }))
  return mergeGeometries(list)
}

/**
 * Out of the back of the case, through a coil and a round metal connector, and away over the desk.
 * `way`: { plug: x, coil: [[x, z], [x, z]], tail: [[x, y, z], ...] }, in mm.
 */
function cable(near, colors, { plug: x0, coil: [from, to], tail }) {
  const back = -CASE.d / 2, r = 2.05, R = 6.7, y = R + r, V = p => new THREE.Vector3(...p)
  const curve = (pts, n) => new THREE.CatmullRomCurve3(pts.map(V), false, 'centripetal').getPoints(n).map(p => p.toArray())
  const a = V([from[0], y, from[1]]), b = V([to[0], y, to[1]]), dir = b.clone().sub(a).normalize(), side = new THREE.Vector3(-dir.z, 0, dir.x), at = (q, far, up = 0, off = 0) => [q.x + dir.x * far + side.x * off, q.y + up, q.z + dir.z * far + side.z * off]
  const line = curve([[x0, 11, back + 1], [x0, 11, back - 8], [lerp(x0, a.x, 0.12), y, lerp(back, a.z, 0.72)], at(a, -12), at(a, 0)], near ? 30 : 14)
  const turns = Math.round(a.distanceTo(b) / 4.25), step = near ? 22 : 11, long = a.distanceTo(b)
  for (let i = 1; i <= turns * step; i++) {
    const n = i / step, q = R * Math.min(1, n / 0.7, (turns - n) / 0.7), t = n * Math.PI * 2
    line.push(at(a, long * i / (turns * step), Math.sin(t) * q, Math.cos(t) * q))
  }
  line.push(at(b, 4))
  const list = [coat(tube(line, r, near ? 8 : 5), colors.cable, { rough: 0.78 }), coat(tube(curve([at(b, 44), at(b, 56, -1), ...tail], near ? 90 : 44), r, near ? 8 : 5), colors.cable, { rough: 0.78 })]
  // the connector: two sleeves that screw together, in line with the coil
  const m = near ? 40 : 14, k = near ? 0.3 : 0, ring = (x, q, wave = 0) => round(q, m, wave).map(([u, v]) => at(b, x, u, v))
  list.push(coat(skin([ring(2, 2.4), ring(2.2, 4.4), ring(10, 5.6), ring(10, 7.2), ring(10.6, 7.6, k), ring(19, 7.6, k), ring(19.6, 7.1), ring(19.6, 6.4), ring(21.4, 6.4), ring(21.4, 7.4), ring(22, 7.7), ring(34, 7.7), ring(34.6, 7.2), ring(34.6, 5.4), ring(44, 4), ring(44.4, 2.2)]), colors.metal, { metal: 0.7, rough: 0.36 }))
  const plug = (g, q) => outline(12 + g, 6.4 + g, 3 + g / 2, near ? 5 : 2).map(([u, v]) => [x0 + u, 11 + v, back + q]).toReversed()
  list.push(coat(skin([plug(-0.8, 2), plug(0, 2), plug(0, -6.6), plug(-1.2, -7.6)], [x0, 11, back - 7.6]), colors.plate, { rough: 0.55 }))
  return list
}

/* ---------- the board ---------- */

/**
 * `colors`: see SAGE. `way`: where its cable goes, see `cable`; none without it. `without`: a key that is left out, but moves like the others.
 * back: { object, keys, level(name, { turn }), show(name), pick(ray), take(ray, x), slide(ray, x), drop(), aim(ray), step(dt) }
 */
export async function createBoard({ colors = SAGE, way = null, crew = CREW, without = null } = {}) {
  const object = new THREE.Group(), frame = new THREE.Group(), material = coated({ map: await legends(colors.ink) })
  frame.rotation.x = ANGLE; frame.position.y = SINK * Math.cos(ANGLE); frame.updateMatrix(); object.add(frame)
  const levels = {}
  let shown = null

  const keys = KEYS.map(k => {
    const who = crew[+k.code.match(/^F(\d)$/)?.[1] - 1] ?? null
    return {
      ...k, who, rest: new THREE.Matrix4().multiplyMatrices(frame.matrix, new THREE.Matrix4().makeTranslation(k.x, REST, k.z)), hidden: false,
      y: 0, v: 0, up: 0, down: false, until: 0, // `up`: how far it is raised for the pointer
      yaw: 0, nod: 0, vyaw: 0, vnod: 0, tx: 0, tz: 0, awake: 2,
    }
  })
  const byCode = new Map(keys.map(k => [k.code, k])), stars = keys.filter(k => k.who)
  const dial = { rest: new THREE.Matrix4().multiplyMatrices(frame.matrix, new THREE.Matrix4().makeTranslation(KNOB.x, 0, KNOB.z)), a: 0, goal: 0, awake: 2 }

  /** Everything but the six: the other caps, the knob, the case and its cable. */
  async function plain(near, turn) {
    const parts = []
    for (const k of keys) {
      if (k.who || k.code === without) continue
      const g = cap(k, near), color = new THREE.Color(k.code === 'Enter' ? colors.accent : /^(Key|Digit|Minus|Equal|Bracket|Semi|Quote|Comma|Period|Slash|Space|F([789]|1.))/.test(k.code) ? colors.cap : colors.mod), col = g.attributes.color
      for (let i = 0; i < col.count; i++) col.setXYZ(i, col.getX(i) * color.r, col.getY(i) * color.g, col.getZ(i) * color.b)
      parts.push({ g: print(g, k), k, part: 'cap' }); await turn()
    }
    parts.push({ g: print(knob(near, colors)), k: dial, part: 'knob' }); await turn()
    const still = shell(near, colors).map(g => g.applyMatrix4(frame.matrix)); await turn()
    if (way) { still.push(...cable(near, colors, way)); await turn() }
    parts.push({ g: print(mergeGeometries(still)), k: null }); await turn()
    return parts
  }
  async function six(name, turn) {
    const file = (await model('keys/' + name)).scene, parts = []
    file.updateMatrixWorld(true)
    for (const k of stars) if (k.code !== without) for (const part of ['base', 'head']) {
      const node = file.getObjectByName(`${k.who}-${part}`), g = unpack(node.getObjectByProperty('isMesh', true), file, ['position', 'normal', 'color']), col = g.attributes.color, pos = g.attributes.position, mr = new Float32Array(pos.count * 2)
      for (let i = 0; i < pos.count; i++) mr[i * 2 + 1] = 0.58
      g.setAttribute('_mr', new THREE.BufferAttribute(mr, 2))
      if (part === 'base') for (let i = 0; i < pos.count; i++) { const s = lerp(0.45, 1, clamp(pos.getY(i) / 5)); col.setXYZ(i, col.getX(i) * s, col.getY(i) * s, col.getZ(i) * s) }
      parts.push({ g: print(g), k, part }); await turn()
    }
    return parts
  }

  let spare = null // what 'bare' and 'far' have in common
  /** Builds the board: 'far' or 'near', which are two finenesses, or 'bare', which is 'far' before the six are there. `turn`: see gl/turns.js. */
  async function level(name, { turn = turns() } = {}) {
    const near = name === 'near', bare = name === 'bare', parts = [...(near ? await plain(true, turn) : await (spare ??= plain(false, turn))), ...(bare ? [] : await six(name, turn))]
    if (!near && !bare) spare = null
    const mesh = new THREE.BatchedMesh(parts.length, parts.reduce((s, p) => s + p.g.attributes.position.count, 0), parts.reduce((s, p) => s + p.g.index.count, 0), material)
    mesh.perObjectFrustumCulled = mesh.sortObjects = false; mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false
    mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 400) // or three would measure every key for the first picture
    for (const p of parts) { p.i = mesh.addInstance(mesh.addGeometry(p.g)); await turn() }
    levels[name] = { mesh, parts: parts.map(({ i, k, part }) => ({ i, k, part })) }
    mesh.visible = false; object.add(mesh)
    if (!shown) show(name); else place(levels[name], true)
    return mesh
  }

  const m = new THREE.Matrix4(), q = new THREE.Matrix4(), e = new THREE.Euler()
  function place(l, all) {
    for (const { i, k, part } of l.parts) {
      if (!k) { if (all) l.mesh.setMatrixAt(i, m.identity()); continue }
      if (!all && !k.awake) continue
      m.copy(k.rest)
      if (part === 'knob') { l.mesh.setMatrixAt(i, m.multiply(q.makeRotationY(k.a))); continue }
      m.multiply(q.makeRotationFromEuler(e.set(k.tx, 0, k.tz))); m.multiply(q.makeTranslation(0, k.y, 0))
      if (part === 'head') { m.multiply(q.makeTranslation(NECK.x, NECK.y, NECK.z)); m.multiply(q.makeRotationFromEuler(e.set(k.nod, k.yaw, 0, 'YXZ'))); m.multiply(q.makeTranslation(-NECK.x, -NECK.y, -NECK.z)); e.order = 'XYZ' }
      l.mesh.setMatrixAt(i, m)
    }
  }
  function show(name) {
    if (!levels[name] || shown === name) return
    for (const [n, l] of Object.entries(levels)) l.mesh.visible = n === name
    shown = name; place(levels[name], true)
    if (name !== 'bare' && levels.bare) { object.remove(levels.bare.mesh); levels.bare.mesh.dispose(); delete levels.bare }
  }

  /* what is under the pointer */

  const inner = new THREE.Matrix4(), ray = new THREE.Ray(), p = new THREE.Vector3(), box = new THREE.Box3(), top = new THREE.Plane(new THREE.Vector3(0, 1, 0), -(REST + 8)), eye = new THREE.Plane(new THREE.Vector3(0, 1, 0), -(REST + 17))
  const into = world => { inner.multiplyMatrices(object.matrixWorld, frame.matrix).invert(); return ray.copy(world).applyMatrix4(inner) }
  /** The key a ray from the camera meets: one of the six if it meets any of them, since they stand up from the rest. It may also be the knob. */
  function pick(world) {
    into(world)
    let best = null, far = Infinity
    for (const k of stars) {
      box.min.set(k.x - 9.5, REST, k.z - 9.5); box.max.set(k.x + 9.5, REST + 27, k.z + 9.5)
      if (ray.intersectBox(box, p) && p.distanceTo(ray.origin) < far) { far = p.distanceTo(ray.origin); best = k }
    }
    if (best) return best
    box.min.set(KNOB.x - 9, 0, KNOB.z - 9); box.max.set(KNOB.x + 9, 14, KNOB.z + 9)
    if (ray.intersectBox(box, p)) return dial
    if (!ray.intersectPlane(top, p)) return null
    return keys.find(k => !k.who && Math.abs(p.x - k.x) < k.w * U / 2 && Math.abs(p.z - k.z) < U / 2) ?? null
  }

  /* a hand on it: it holds down one key and runs on to the next, or it has the knob */

  let held = null, from = 0, start = 0
  /** `x`: where the hand is on the screen, in px. That is what turns the knob. */
  function take(world, x) { held = pick(world); from = dial.goal; start = x; if (held && held !== dial) held.down = true; return held }
  function slide(world, x) {
    if (held === dial) { dial.goal = from + Math.round((x - start) / 18) * CLICK; return }
    const k = pick(world)
    if (k === held || k === dial) return
    if (held) held.down = false
    held = k; if (k) k.down = true
  }
  function drop() {
    if (held === dial) { if (dial.goal === from) dial.goal += CLICK } else if (held) { held.down = false; held.until = performance.now() + 60 } // a key that was only touched still goes down
    held = null
  }

  const look = { on: false, x: 0, z: 0 }
  /** The six look at where the pointer is; without one they look ahead. */
  function aim(world) { look.on = !!world && !!into(world).intersectPlane(eye, p); if (look.on) { look.x = p.x; look.z = p.z } }

  /** Moves the keys. Returns how many are still moving. */
  function step(dt, { hover = null, ease = 1 } = {}) {
    const now = performance.now()
    dt = Math.min(dt, 1 / 30)
    let moving = 0
    for (const k of keys) {
      const pressed = k.down || k.until > now, goal = pressed ? -TRAVEL : k === hover ? (k.who ? 2.6 : 0.5) : 0
      for (let i = 0; i < 2; i++) { k.v += ((goal - k.y) * 1100 - k.v * (pressed ? 60 : 34)) * dt / 2; k.y += k.v * dt / 2 }
      let live = Math.abs(goal - k.y) > 0.004 || Math.abs(k.v) > 0.05
      if (k.who) {
        // a head turns like something on a spring, and never so far that its neck shows
        let yaw = 0, nod = -0.1
        if (look.on) { const dx = look.x - k.x, dz = look.z - k.z + 46; yaw = clamp(Math.atan2(dx, Math.max(30, dz)), -0.62, 0.62); nod = clamp((look.z - k.z) * 0.0032 - 0.12, -0.2, 0.13) }
        if (k === hover) nod -= 0.04
        const T = 120 * ease, C = 15
        k.vyaw += ((yaw * ease - k.yaw) * T - k.vyaw * C) * dt; k.yaw += k.vyaw * dt
        k.vnod += ((nod * ease - k.nod) * T - k.vnod * C) * dt; k.nod += k.vnod * dt
        // the raised key leans towards the pointer
        const lean = k === hover && look.on ? 0.05 : 0, tx = clamp((look.z - k.z) / 12, -1, 1) * lean, tz = -clamp((look.x - k.x) / 12, -1, 1) * lean
        k.tx = damp(k.tx, tx, 14, dt); k.tz = damp(k.tz, tz, 14, dt)
        live ||= Math.abs(k.vyaw) + Math.abs(k.vnod) > 0.002 || Math.abs(yaw * ease - k.yaw) + Math.abs(nod * ease - k.nod) > 0.002 || Math.abs(tx - k.tx) + Math.abs(tz - k.tz) > 0.0005
      }
      if (live) { k.awake = 2; moving++ } else if (k.awake) k.awake--
    }
    if (Math.abs(dial.goal - dial.a) > 0.001) { dial.a = damp(dial.a, dial.goal, 26, dt); dial.awake = 2; moving++ } else if (dial.awake) dial.awake--
    if (shown) place(levels[shown], false)
    return moving
  }

  return {
    object, frame, keys, byCode, stars, levels, level, show, pick, take, slide, drop, aim, step, material, size: { ...CASE, h: FRONT },
    get shown() { return shown },
    get held() { return held },
    dispose() { for (const l of Object.values(levels)) l.mesh.dispose(); material.map.dispose(); material.dispose() },
  }
}
