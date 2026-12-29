// The sticker station: a suitcase that can be turned, and the sheet its stickers come from.
// One finger, or the mouse, turns the case or carries a sticker; two fingers turn and scale it. A picked sticker has a knob (turn and scale)
// and a corner that is already coming off (pull it, and the sticker is gone). What is stuck where is kept in stickers/state.js.
import * as THREE from 'three'
import { calm, clamp, damp, lerp, shadowPlane, sun, watch } from './engine.js'
import { ART, edge, measureCuts, pictures } from './stickers/art.js'
import { buildCase } from './stickers/case.js'
import { buildSheet } from './stickers/sheet.js'
import { A, B, Q, lay, settle, trace } from './stickers/shell.js'
import { stuck } from './stickers/state.js'
import { RING, Sticker, buildLine, rolled } from './stickers/sticker.js'

const FOV = 22, TAN = Math.tan(THREE.MathUtils.degToRad(FOV / 2)), CENTRE = 3.0
const YAW = -0.5, EL = 0.15, SIZE = [0.55, 1.55]
const TAU = Math.PI * 2, near = a => Math.atan2(Math.sin(a), Math.cos(a)) // the same angle, between -π and π
const HINT = 0.3 // how much of a picked sticker's corner is rolled back

export const buildGraffiti = () => async ({ env, stage }) => {
  const [files] = await Promise.all([pictures(), measureCuts()])
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(FOV, 1, 1, 200)
  scene.environment = env; scene.environmentIntensity = 0.8
  const light = sun(scene, { power: 2.2, pos: [-6, 12, 10], area: 8.5, radius: 5 }), swung = watch(light); light.target.position.set(0, 3, 0)
  const floor = shadowPlane(60, 0.3, 0x02201f); floor.rotation.x = -Math.PI / 2; floor.material.depthWrite = false; scene.add(floor)
  const kase = await buildCase({ pull: 0 }), { body } = kase, sheet = buildSheet(files)
  scene.add(kase.object, camera); camera.add(sheet.object)

  const lines = [buildLine(files.cut), buildLine(files.cut)] // around the picked one, and around the one under the pointer
  const all = new Map([...ART.values()].map(a => [a.id, new Sticker(a, files, sheet.on)]))
  for (const s of all.values()) { sheet.object.add(s.mesh); s.mesh.renderOrder = 23 }

  /* ---------- where things are on the screen ---------- */

  const view = { w: 1, h: 1, k: 100, d: 20, x: 0, y: 0, yaw: YAW, last: YAW, el: EL, spin: 0, goal: null, wide: true }
  const front = { d: 10, k: 100 } // the plane a sticker hangs in while it is in the hand
  function arrange(st) {
    const { w, h, floor: cap } = st, up = 54 + (st.show && !st.low ? 20 * (1 - st.show.dive) : 0) // on the home page it stays clear of the menu
    const wide = !st.portrait, paper = sheet.use(!wide ? 'wide' : st.show ? 'short' : 'tall'), { w: sw, h: sh } = sheet.now
    let room, k, x, y
    if (wide) {
      const right = Math.max(18, w * 0.022) + 62 // clear of the language button
      k = Math.min((w * 0.315) / sw, (cap - 22 - up) / sh, 128)
      x = w - right - (sw * k) / 2; y = cap - 22 - (sh * k) / 2
      room = [w * 0.045, up + 12, w - right - sw * k - 10, h - 30]
    } else {
      k = Math.min(w / sw, 170)
      x = w / 2; y = cap - 16 - (sh * k) / 2
      room = [10, up - 4, w - 10, y - (sh * k) / 2 - 2]
    }
    Object.assign(view, { w, h, wide, k: Math.min((room[3] - room[1]) / 7, (room[2] - room[0]) / 5.3) })
    view.d = h / (2 * TAN * view.k); view.x = lerp(room[0], room[2], wide ? 0.57 : 0.5); view.y = (room[1] + room[3]) / 2
    front.d = view.d - 4.9; front.k = h / (2 * TAN * front.d)
    camera.aspect = w / h; camera.near = view.d * 0.3; camera.far = view.d * 4
    camera.setViewOffset(w, h, w / 2 - view.x, h / 2 - view.y, w, h)
    const s = k / front.k
    sheet.object.position.set((x - view.x) / front.k, -(y - view.y) / front.k, -front.d - 0.25); sheet.object.scale.setScalar(s)
    sheet.px = { x, y, k }
    if (paper) for (const s of all.values()) { [s.slot.x, s.slot.y, s.slot.turn, s.slot.size] = sheet.now.at[s.id]; s.dirty = true }
    if (dom) { const [ux, uy] = sheet.now.undo; dom.undo.style.transform = `translate(${x + ux * k}px, ${y - uy * k}px) translate(-50%, -50%)` }
    aim()
  }
  function aim() {
    camera.position.set(0, CENTRE + Math.sin(view.el) * view.d, Math.cos(view.el) * view.d); camera.lookAt(0, CENTRE, 0)
    camera.updateMatrixWorld()
  }

  const ray = new THREE.Raycaster(), inv = new THREE.Matrix4(), o = new THREE.Vector3(), v = new THREE.Vector3(), up = new THREE.Vector3(), eye = new THREE.Vector3(), ndc = new THREE.Vector2()
  const cast = (x, y) => { ray.setFromCamera(ndc.set((x / view.w) * 2 - 1, 1 - (y / view.h) * 2), camera); return ray.ray }
  /** Where a point of the screen lies on the shell. */
  function onCase(x, y) {
    const r = cast(x, y); inv.copy(body.matrixWorld).invert()
    const t = trace(o.copy(r.origin).applyMatrix4(inv), v.copy(r.direction).transformDirection(inv))
    // the back half of the top belongs to the trolley: seen from the front, stay on the half that shows
    if (t.side < 0 && Math.abs(t.y) > B + Q * 0.5 && eye.z > 0) { t.side = 1; t.x = -t.x; t.y = Math.sign(t.y) * 9 }
    return t
  }
  const p0 = [0, 0, 0], n0 = [0, 0, 0], p1 = [0, 0, 0], p2 = [0, 0, 0], n1 = [0, 0, 0]
  const toScreen = p => { v.fromArray(p).applyMatrix4(body.matrixWorld).project(camera); return [((v.x + 1) / 2) * view.w, ((1 - v.y) / 2) * view.h] }
  /** How far "up" on the flat sheet is turned away from "up" on the screen. */
  function lean(side, x, y) {
    lay(x, y, side, p0, n0); lay(x + 1e-3, y, side, p1, n1); lay(x, y + 1e-3, side, p2, n1)
    const dot = q => (q[0] - p0[0]) * up.x + (q[1] - p0[1]) * up.y + (q[2] - p0[2]) * up.z, a = dot(p1), b = dot(p2)
    return Math.hypot(a, b) < 1e-4 ? 0 : Math.atan2(-a, b)
  }
  /** 1 where the shell faces the viewer, 0 at its outline, less behind. */
  function facing(side, x, y) { lay(x, y, side, p0, n0); v.set(eye.x - p0[0], eye.y - p0[1], eye.z - p0[2]).normalize(); return v.x * n0[0] + v.y * n0[1] + v.z * n0[2] }
  /** Screen → flat sheet around one point: for the knob and the corner, which keep working when the pointer has left the case. */
  function local(side, x, y) {
    const e = 0.02, at = (a, b) => { lay(a, b, side, p0, n0); return toScreen(p0) }
    const c = at(x, y), a = at(x + e, y), b = at(x, y + e)
    let [m, q, r, t] = [(a[0] - c[0]) / e, (b[0] - c[0]) / e, (a[1] - c[1]) / e, (b[1] - c[1]) / e], det = m * t - q * r
    if (Math.abs(det) < view.k * view.k * 0.12) { m = view.k; q = r = 0; t = -view.k; det = m * t } // seen from too flat an angle
    return { at: c, flat: (px, py) => { const X = px - c[0], Y = py - c[1]; return [(X * t - Y * q) / det, (Y * m - X * r) / det] } }
  }
  const outline = (s, turn, size) => { const c = Math.cos(turn) * size, d = Math.sin(turn) * size; return s.art.hull.map(([a, b]) => [a * c - b * d, a * d + b * c]) }
  const inside = (s, at, x, y) => { const c = Math.cos(at.turn), d = Math.sin(at.turn), X = x - at.x, Y = y - at.y; return [(X * c + Y * d) / at.size, (Y * c - X * d) / at.size] }

  /* ---------- what is under the pointer ---------- */

  let picked = null // the sticker with the line around it
  const corner = { a: 0, at: [0, 0], px: [0, 0], on: false }, knob = { a: 0, on: false }
  function find(x, y, touch) {
    if (corner.on && Math.hypot(x - corner.px[0], y - corner.px[1]) < (touch ? 30 : 17)) return { kind: 'corner', s: picked }
    const sx = (x - sheet.px.x) / sheet.px.k, sy = -(y - sheet.px.y) / sheet.px.k, { w, h, past } = sheet.now
    if (Math.abs(sx) < w / 2 + past[0] && sy > -h / 2 - past[2] && sy < h / 2 + past[1]) {
      let best = null, far = touch ? -0.13 : -0.05
      for (const s of all.values()) if (s.where === 'sheet') { const g = inside(s, s.slot, sx, sy), e = edge(s.art, ...g); if (e > far) { far = e; best = { kind: 'sheet', s, g } } }
      return best ?? { kind: 'paper' }
    }
    const t = onCase(x, y)
    if (t.miss > 0.02) return { kind: 'air' }
    let best = null, far = touch ? -0.12 : -0.03
    for (let i = stuck.list.length; i--;) {
      const p = stuck.list[i], s = all.get(p.id)
      if (p.side !== t.side || s.where !== 'case') continue
      const g = inside(s, p, t.x, t.y), e = edge(s.art, ...g)
      if (e > 0) return { kind: 'case', s, g }
      if (e > far) { far = e; best = { kind: 'case', s, g } }
    }
    return best ?? { kind: 'shell' }
  }

  /* ---------- sticking, picking, tearing off ---------- */

  const quick = t => (calm ? 0.001 : t)
  /** From where it is now to its next place, in an arc towards the viewer. */
  const fly = (s, t, far) => s.melt(quick(t), s.mesh.parent === body ? v.copy(eye).normalize().multiplyScalar(far).toArray() : [0, 0, far])
  function pick(s) {
    if (picked === s) return
    if (picked) { picked.curl.goal = 0 }
    picked = s; corner.on = knob.on = false
    if (s) { choose(s); s.curl.goal = HINT }
  }
  /** How long the fold is when the sticker is rolled back from direction `a`: a corner is a better place to start than a side. */
  function fold(s, a) {
    const c = Math.cos(a), d = Math.sin(a), line = s.reach(a).far - HINT / s.at.size; let n = 0
    for (let q = -1.6; q <= 1.6; q += 0.08) n += edge(s.art, c * line - d * q, d * line + c * q) > 0
    return n * 0.08 * s.at.size
  }
  /** Where the loose corner and the knob go: bottom right and top right on the screen, or as near to that as there is a visible corner. */
  function choose(s) {
    const { at } = s, tilt = lean(at.side, at.x, at.y), c = Math.cos(at.turn) * at.size, d = Math.sin(at.turn) * at.size
    const seen = a => { const { at: [x, y] } = s.reach(a); return facing(at.side, at.x + x * c - y * d, at.y + x * d + y * c) > 0.3 }
    const best = cost => { let a = 0, least = 1e9; for (let i = 0; i < 32; i++) { const q = near((i / 32) * TAU), k = cost(q, near(q + at.turn - tilt)) + (seen(q) ? 0 : 9); if (k < least) { least = k; a = q } } return a }
    corner.a = best((q, on) => Math.abs(near(on + Math.PI / 4)) * 0.45 + fold(s, q))
    knob.a = best((q, on) => Math.abs(near(on - Math.PI / 4)) + (Math.abs(near(q - corner.a)) < 0.9 ? 5 : 0))
    if (!s.curl.far) s.curl.turn = corner.a
  }
  /** Shows the stickers in the order they lie in. */
  function rank() { stuck.list.forEach((p, i) => { const s = all.get(p.id); if (s.rank !== i) { s.rank = i; s.dirty = true } if (s.where === 'case' && !s.land) s.mesh.renderOrder = 30 + i }) }
  function press(s, soft = 1) {
    if (calm) { s.lift = 0; return }
    s.press = { t: 0, dur: 0.3, lift: Math.max(s.lift, 0.1) }
    lay(s.at.x, s.at.y, s.at.side, p0, n0); rock.v.x += n0[2] * (p0[1] + 1.5) * 0.05 * soft; rock.v.z += -n0[0] * (p0[1] + 1.5) * 0.05 * soft
  }
  function onto(s, place) {
    Object.assign(s.at, place); s.where = 'case'; s.move(body); s.look.u.uFront.value = 0; s.look.material.depthTest = true; s.mesh.receiveShadow = true
  }
  /** Back to its place on the paper. */
  function home(s) {
    if (picked === s) pick(null)
    s.move(sheet.object); fly(s, 0.45, 0.5); s.where = 'sheet'; s.press = null; s.lift = 0; s.grab = [0, 0]; s.rank = 0; s.curl.goal = 0; shone = null
    s.mesh.renderOrder = 60; s.look.u.uFront.value = 0; s.look.material.depthTest = true; s.mesh.receiveShadow = false
  }
  function tear(s) { stuck.off(s.id); home(s); rank(); told() }
  /** Makes the picture agree with the list, after an undo or when the page opens. */
  function follow(soft = true) {
    queue = []
    for (const s of all.values()) {
      const p = stuck.find(s.id)
      if (!p) { if (s.where !== 'sheet') home(s); continue }
      const same = s.where === 'case' && p.side === s.at.side && Math.abs(p.x - s.at.x) + Math.abs(p.y - s.at.y) + Math.abs(near(p.turn - s.at.turn)) + Math.abs(p.size - s.at.size) < 1e-3
      if (same) continue
      if (soft) { s.move(body); fly(s, 0.4, 0.4) }
      onto(s, p); s.dirty = true; shone = null
    }
    rank(); told()
  }
  function undo() {
    if (!stuck.canUndo) return
    let_go(); pick(null); stuck.undo(); follow()
  }

  /** A free place for a sticker that comes over by itself: near the middle of what is in sight, on as little as possible. */
  function spot(s, size) {
    const others = stuck.list.filter(p => p.id !== s.id), side = eye.z >= 0 ? 1 : -1
    let best = null, least = 1e9
    for (let i = 0; i < 9; i++) for (let j = 0; j < 9; j++) {
      const x = lerp(-3.1, 3.1, i / 8), y = lerp(-2.1, 2.1, j / 8), turn = lean(side, x, y) + ((i * 7 + j * 3) % 5 - 2) * 0.045, pts = outline(s, turn, size), [X, Y] = settle(side, x, y, pts)
      const f = facing(side, X, Y); if (f < 0.6) continue
      let cost = Math.hypot(X - x, Y - y) + (1 - f) * 3 + off(toScreen(p0)) * 0.35
      for (const p of others) if (p.side === side) for (const [a, b] of [[0, 0], ...pts, ...pts.map(([a, b]) => [a / 2, b / 2])]) cost += edge(ART.get(p.id), ...inside(null, p, X + a, Y + b)) > 0 ? 0.35 : 0
      if (cost < least) { least = cost; best = { side, x: X, y: Y, turn, size } }
    }
    return best ?? { side, x: 0, y: 0, turn: 0, size }
  }
  const off = ([x, y]) => Math.hypot(x - view.x, y - view.y) / view.k
  /** A tap, or Enter, on a sticker of the sheet. */
  function send(s) {
    const place = spot(s, sizes.get(s.id) ?? 1)
    bring(s, place); stuck.put({ id: s.id, ...place }); rank(); s.mesh.renderOrder = 60; pick(s); told()
    s.land = calm ? 0 : 0.36
  }
  function bring(s, place) { s.move(body); fly(s, 0.42, 0.9); onto(s, place); shone = null; s.lift = 0; s.grab = [0, 0]; s.dirty = true }

  /* On the home page (`st.show`, work/stage.js) what is on the front of the case starts on the paper, and goes over by itself, one after the other. The list knows nothing of it: there it has been on the case all the time. */
  let queue = []
  function begin() {
    queue = stuck.list.filter(p => p.side > 0).map(p => all.get(p.id))
    for (const s of queue) { home(s); s.blend = null; s.mesh.renderOrder = 23 }
  }
  function perform({ t, fresh }) {
    if (fresh && !calm) begin()
    if (!queue.length || t < 0.3 + (stuck.list.filter(p => p.side > 0).length - queue.length) * 0.26) return
    const s = queue.shift()
    bring(s, stuck.find(s.id)); rank(); s.mesh.renderOrder = 60; s.land = 0.36
  }
  const sizes = new Map() // the size each was last given

  /* ---------- the hand ---------- */

  const fingers = new Map(), hand = { mode: null, s: null }, rock = { x: 0, z: 0, v: { x: 0, z: 0 } }
  const shut = new AbortController(), listen = (el, type, f, more) => el.addEventListener(type, f, { signal: shut.signal, ...more })
  const place = e => { const r = stage.canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top] }

  /** Takes a sticker off whatever it is on. `g`: the point of it that the finger holds. */
  function take(s, g, at) {
    const from = s.where, tilt = from === 'case' ? lean(s.at.side, s.at.x, s.at.y) : 0
    Object.assign(hand, { mode: 'carry', s, from, spin: near(s[from === 'case' ? 'at' : 'slot'].turn - tilt), size: from === 'case' ? s.at.size : sizes.get(s.id) ?? 1, tilt, side: s.at.side, cling: from === 'case' ? 1 : 0, on: from === 'case', vx: 0, x: at[0], y: at[1], above: 0, off: null, two: null, fresh: true })
    pick(null); s.curl.goal = 0; s.press = null
    s.move(body); s.melt(quick(0.16)); s.where = 'hand'; s.grab = g; s.cling = hand.cling; s.lift = 0.02
    if (from !== 'case') { s.at.turn = hand.spin; s.at.size = hand.size }
    s.mesh.renderOrder = 90; s.look.u.uFront.value = 1; s.look.material.depthTest = false; s.mesh.receiveShadow = false; shone = null
  }
  const q4 = new THREE.Matrix4(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3()
  function carry(dt, held) {
    const { s } = hand, [f, f2] = held ? [held] : fingers.values()
    if (!f) return
    let x = f.x, y = f.y
    if (hand.two && f2) { // two fingers: their distance and angle give size and turn
      const dx = f2.x - f.x, dy = f2.y - f.y, two = hand.two
      hand.size = clamp((two.size * Math.hypot(dx, dy)) / two.len, ...SIZE); hand.spin = snap(two.spin + near(Math.atan2(-dy, dx) - two.angle))
      x = (f.x + f2.x) / 2 + two.off[0]; y = (f.y + f2.y) / 2 + two.off[1]
    } else if (hand.off) { x += hand.off[0]; y += hand.off[1] }
    else if (f.touch) y -= hand.above = damp(hand.above, 26, 12, dt) // out from under the finger
    hand.vx = damp(hand.vx, (x - hand.x) / Math.max(dt, 1e-3) / view.k, 14, dt); hand.x = x; hand.y = y

    const t = onCase(x, y)
    // at the seam between the halves, stay on one side until the finger is clearly past it
    let side = t.side
    if (side !== hand.side && hand.cling > 0.5 && Math.abs(t.p[2]) < 0.14 && !hand.fresh) side = hand.side
    if (side !== t.side) { t.x = t.x > 0 ? -(A + Q) * 2 : (A + Q) * 2 }
    const tilt = lean(side, clamp(t.x, -4, 4), clamp(t.y, -4, 4)), turn = hand.spin + tilt
    const c = Math.cos(turn) * hand.size, d = Math.sin(turn) * hand.size, [ga, gb] = s.grab
    const rx = t.x - (ga * c - gb * d), ry = t.y - (ga * d + gb * c), [X1, Y1] = settle(side, rx, ry, outline(s, turn, hand.size))
    const strain = Math.hypot(X1 - rx, Y1 - ry) * 0.7 + t.miss * 1.5, was = hand.on
    hand.on = strain < (was ? 1.15 : 0.8)
    hand.goal = { side, x: X1, y: Y1, turn, size: hand.size }
    // a jump: over the seam, or on to the case from outside
    const jump = side !== s.at.side || Math.abs(near(tilt - hand.tilt)) > 0.5
    if (hand.on && (hand.fresh || jump || hand.cling < 0.05)) {
      if (jump && !hand.fresh && hand.cling > 0.3) fly(s, 0.16, 0.12)
      Object.assign(s.at, hand.goal)
    }
    hand.fresh = false; hand.side = side; hand.tilt = tilt
    hand.cling = calm ? +hand.on : damp(hand.cling, hand.on ? 1 : 0, 16, dt); if (Math.abs(hand.cling - +hand.on) < 0.004) hand.cling = +hand.on
    const quickly = calm ? 200 : 30
    s.at.x = damp(s.at.x, X1, quickly, dt); s.at.y = damp(s.at.y, Y1, quickly, dt); s.at.turn += near(turn - s.at.turn) * (1 - Math.exp(-quickly * dt)); s.at.size = damp(s.at.size, hand.size, quickly, dt)
    s.cling = hand.cling; s.lift = damp(s.lift, 0.3, 14, dt)

    // the flat card in front of everything, facing the viewer, its held point under the finger
    const r = cast(x, y), far = front.d / -v.copy(r.direction).transformDirection(camera.matrixWorldInverse).z, k = (view.k / front.k) * 1.04
    camera.matrixWorld.extractBasis(X, Y, Z)
    const lag = calm ? 0 : clamp(-hand.vx * 0.012, -0.35, 0.35), own = near(s.at.turn - hand.spin), ct = Math.cos(-own), st = Math.sin(-own)
    const ax = v.copy(X).multiplyScalar(ct).addScaledVector(Y, st).addScaledVector(Z, lag).clone(), ay = o.copy(Y).multiplyScalar(ct).addScaledVector(X, -st).clone()
    const at = r.origin.clone().addScaledVector(r.direction, far), c2 = Math.cos(s.at.turn) * s.at.size, d2 = Math.sin(s.at.turn) * s.at.size
    at.addScaledVector(ax, -(ga * c2 - gb * d2) * k).addScaledVector(ay, -(ga * d2 + gb * c2) * k)
    s.card.copy(inv.copy(body.matrixWorld).invert()).multiply(q4.makeBasis(ax.multiplyScalar(k), ay.multiplyScalar(k), Z.multiplyScalar(k)).setPosition(at))
    s.dirty = true

    // just past the outline of the case, the sticker pulls it round
    if (hand.on && t.miss > 0.03 && !f2) { const w = clamp((t.miss - 0.03) / 0.5) * 1.5 * -Math.sign(x - view.x); view.yaw += w * dt; view.goal = null }
  }
  /** Upright and lying flat are easy to hit. */
  const snap = a => { const r = near((a % (Math.PI / 2)) * 4) / 4, l = 0.075; return Math.abs(r) < l ? a - r * (1 - (Math.abs(r) / l) ** 3) : a }
  function drop(back, f) {
    const { s, from } = hand
    if (!back) carry(1 / 60, f) // the pointer may have moved since the last frame
    hand.mode = hand.s = hand.two = null
    if (back) { const p = stuck.find(s.id); if (p) { fly(s, 0.3, 0.2); onto(s, p); s.lift = 0; rank() } else home(s); return }
    if (!hand.on) { if (from === 'case') stuck.off(s.id); home(s); rank(); told(); return }
    s.melt(quick(0.1)); onto(s, hand.goal); sizes.set(s.id, hand.goal.size)
    stuck.put({ id: s.id, ...hand.goal }); rank(); press(s); pick(s); told()
  }

  /* the knob: turn and scale */
  function twist(f) {
    const { s } = hand, g = hand.grip, [a, b] = g.map.flat(f.x + g.off[0], f.y + g.off[1])
    const size = clamp((g.size * Math.hypot(a, b)) / g.len, ...SIZE), turn = snap(near(g.turn + Math.atan2(b, a) - g.angle - g.tilt)) + g.tilt, [x, y] = settle(g.side, g.x, g.y, outline(s, turn, size))
    Object.assign(s.at, { x, y, turn, size }); s.dirty = true
  }
  /* the loose corner: it follows the pointer, the rest comes after */
  function peel(f) {
    const { s } = hand, g = hand.grip, [dx, dy] = g.map.flat(f.x - f.x0 + g.map.at[0], f.y - f.y0 + g.map.at[1]), far = Math.hypot(dx, dy)
    const a = corner.a + s.at.turn, back = -(dx * Math.cos(a) + dy * Math.sin(a)) // how much of the pull goes back over the sticker
    const way = far > 0.02 && back > 0 ? near(Math.atan2(-dy, -dx) - a) * clamp((back / far) * 1.6 - 0.5) * clamp(far / 0.5) : 0
    s.curl.turn = corner.a + way
    s.curl.far = Math.max(HINT, rolled(far)); s.dirty = true
    if (far > g.long * 0.72) { hand.mode = hand.s = null; tear(s) }
  }

  /** Where the middle of the sticker in the hand is on the screen, if it lies along the case. */
  const middle = s => (hand.cling > 0.5 ? (lay(s.at.x, s.at.y, s.at.side, p0, n0), toScreen(p0)) : null)
  function two() {
    const [a, b] = fingers.values(), s = hand.mode === 'carry' || hand.mode === 'touch' ? hand.s : picked
    if (!s) return
    if (hand.mode !== 'carry') { const g = hand.mode === 'touch' ? hand.g : [0, 0]; take(s, g, [a.x, a.y]) }
    const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, len = Math.max(30, Math.hypot(b.x - a.x, b.y - a.y))
    // turn it around its own middle, wherever the fingers are
    s.grab = [0, 0]
    const c = middle(s) ?? [mx, my]
    hand.two = { len, angle: Math.atan2(-(b.y - a.y), b.x - a.x), size: hand.size, spin: hand.spin, off: [c[0] - mx, c[1] - my] }
  }
  function down(e) {
    if (e.button || fingers.size > 1) return
    if (queue.length) follow()
    const [x, y] = place(e), f = { x, y, x0: x, y0: y, far: 0, touch: e.pointerType !== 'mouse', id: e.pointerId }
    fingers.set(e.pointerId, f)
    if (fingers.size === 2) return two()
    const hit = find(x, y, f.touch)
    if (hit.kind === 'corner') { if (stage.state.show) stage.state.show.own = 1; const { s } = hit, r = s.reach(corner.a), g = local(s.at.side, ...corner.at); Object.assign(hand, { mode: 'peel', s, grip: { map: g, long: (r.far + s.reach(corner.a + Math.PI).far) * s.at.size } }); s.curl.goal = null }
    else if (hit.s) Object.assign(hand, { mode: 'touch', s: hit.s, g: hit.g })
    else hand.mode = hit.kind === 'paper' ? 'paper' : 'turn'
  }
  function moved(e) {
    const f = fingers.get(e.pointerId)
    if (!f) { if (e.pointerType === 'mouse') over = place(e); return }
    const [x, y] = place(e), dx = x - f.x, dy = y - f.y
    f.x = x; f.y = y; f.far += Math.abs(dx) + Math.abs(dy)
    const own = f.touch ? stage.state.show?.own ?? 1 : 1 // on the home page a finger may be turning the page instead (work/index.js)
    if (own < 0) return let_go()
    if (hand.mode === 'turn' && fingers.size === 1) {
      view.yaw += dx * 0.0085; view.goal = null
      if (!f.touch) view.el = clamp(view.el + dy * 0.004, 0.02, 0.8)
    } else if (hand.mode === 'touch' && own && f.far > (f.touch ? 7 : 4)) take(hand.s, hand.g, [f.x0, f.y0])
    else if (hand.mode === 'twist') twist(f)
    else if (hand.mode === 'peel') peel(f)
  }
  function up_(e) {
    const f = fingers.get(e.pointerId)
    if (!f) return
    fingers.delete(e.pointerId)
    const { mode, s } = hand, cancel = e.type !== 'pointerup'
    if (fingers.size) { // one finger of two has gone: the other keeps holding, from where the sticker is now
      const [rest] = fingers.values()
      if (mode === 'carry') { const c = middle(s) ?? [rest.x, rest.y]; hand.two = null; hand.off = [c[0] - rest.x, c[1] - rest.y] }
      return
    }
    if (mode === 'carry') return drop(cancel, f)
    hand.mode = hand.s = null
    if (mode === 'touch' && !cancel) { if (s.where === 'sheet') send(s); else pick(picked === s ? null : s) }
    else if (mode === 'turn') { if (f.far < 5 && !cancel) pick(null); if (cancel) view.spin = 0 }
    else if (mode === 'twist') { if (cancel) { onto(s, stuck.find(s.id)); s.dirty = true } else { sizes.set(s.id, s.at.size); stuck.put({ id: s.id, ...s.at }); rank(); told() } choose(s) }
    else if (mode === 'peel') { if (f.far < 5 && !cancel) s.strip = 0; else s.curl.goal = HINT }
  }
  function let_go() { for (const id of [...fingers.keys()]) up_({ pointerId: id, type: 'pointercancel' }) }

  let over = null, warm = null // the pointer without a button, and the sticker it is on
  listen(stage.canvas, 'pointerdown', down); listen(stage.canvas, 'pointermove', moved); listen(stage.canvas, 'pointerup', up_); listen(stage.canvas, 'pointercancel', up_)
  listen(stage.canvas, 'lostpointercapture', up_); listen(stage.canvas, 'pointerleave', () => { over = null }); listen(window, 'blur', let_go)
  // a finger on a sticker moves the sticker, not the page
  listen(stage.canvas, 'touchstart', e => { if (e.cancelable && hand.mode && hand.mode !== 'turn' && hand.mode !== 'paper' && !(stage.state.show && hand.mode === 'touch')) e.preventDefault() }, { passive: false })

  /* ---------- buttons on the page ---------- */

  const root = stage.section, dom = root.querySelector('.stk') && { undo: root.querySelector('.stk-undo'), knob: root.querySelector('.stk-knob'), keys: [...root.querySelectorAll('.stk-keys button')] }
  /** Tells the buttons what is stuck. */
  function told() {
    if (!dom) return
    dom.undo.classList.toggle('on', stuck.canUndo); dom.undo.disabled = !stuck.canUndo
    for (const b of dom.keys) b.setAttribute('aria-pressed', !!stuck.find(b.dataset.id))
  }
  if (dom) {
    listen(dom.undo, 'click', undo)
    listen(dom.knob, 'pointerdown', e => {
      if (e.button || !picked || fingers.size) return
      e.preventDefault(); dom.knob.setPointerCapture(e.pointerId)
      const s = picked, { side, x, y, turn, size } = s.at, map = local(side, x, y), [px, py] = place(e), f = { x: px, y: py, x0: px, y0: py, far: 0 }, off = [knob.px[0] - px, knob.px[1] - py], [a, b] = map.flat(...knob.px)
      fingers.set(e.pointerId, f)
      Object.assign(hand, { mode: 'twist', s, grip: { map, off, side, x, y, turn, size, len: Math.hypot(a, b), angle: Math.atan2(b, a), tilt: lean(side, x, y) } })
    })
    listen(dom.knob, 'pointermove', moved); listen(dom.knob, 'pointerup', up_); listen(dom.knob, 'pointercancel', up_); listen(dom.knob, 'lostpointercapture', up_)
    for (const b of dom.keys) {
      const s = all.get(b.dataset.id)
      listen(b, 'focus', () => { if (b.matches(':focus-visible')) show(s) })
      listen(b, 'blur', () => { if (warm === s) warm = null; s.focus = false; if (picked === s && hand.mode === null) pick(null) })
      listen(b, 'click', () => { if (s.where === 'sheet') send(s); else show(s) })
      listen(b, 'keydown', e => { if (key(s, e)) { e.preventDefault(); e.stopPropagation() } })
    }
  }
  // The home page has a case of its own, with the same stickers on it (work/): while the project's page lies on top, the key is meant for that one.
  listen(window, 'keydown', e => { if ((e.metaKey || e.ctrlKey) && !e.shiftKey && e.key.toLowerCase() === 'z' && on && !stage.state.show?.under) { e.preventDefault(); undo() } })
  /** Turns the case so that a sticker can be seen, and picks it. */
  function show(s) {
    s.focus = true
    if (s.where !== 'case') { pick(null); return }
    pick(s); lay(s.at.x, s.at.y, s.at.side, p0, n0)
    if (facing(s.at.side, s.at.x, s.at.y) < 0.75 && Math.abs(n0[1]) < 0.7) { view.goal = view.yaw + near(-Math.atan2(n0[0], n0[2]) - turned); view.spin = 0 }
  }
  function key(s, e) {
    const step = e.shiftKey ? 0.5 : 0.1, go = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] }[e.key]
    if (e.metaKey || e.ctrlKey || e.altKey || s.where !== 'case') return false
    if (e.key === 'Delete' || e.key === 'Backspace') { tear(s); return true }
    if (e.key === 'Escape') { if (picked !== s) return false; pick(null); return true }
    const turn = { '[': 1, ']': -1 }[e.key], grow = { '+': 1.08, '=': 1.08, '-': 1 / 1.08, _: 1 / 1.08 }[e.key]
    if (!go && !turn && !grow) return false
    const to = { ...s.at, turn: s.at.turn + (turn ?? 0) * (Math.PI / 24), size: clamp(s.at.size * (grow ?? 1), ...SIZE) }, t = lean(to.side, to.x, to.y)
    if (go) { to.x += go[0] * Math.cos(t) - go[1] * Math.sin(t); to.y += go[0] * Math.sin(t) + go[1] * Math.cos(t) }
    ;[to.x, to.y] = settle(to.side, to.x, to.y, outline(s, to.turn, to.size))
    s.melt(quick(0.12)); onto(s, to); sizes.set(s.id, to.size); stuck.put({ id: s.id, ...to }); rank(); show(s); told()
    return true
  }

  /* ---------- every frame ---------- */

  let turned = YAW, shone = null, on = false, seen = -1, dived = 0
  if (stage.state.w > 1) arrange(stage.state)
  follow(false); for (const s of all.values()) { s.blend = null; if (s.where === 'sheet') s.mesh.renderOrder = 23 }

  function update(st) {
    const dt = st.dt
    on = st.enter > 0.5 && st.leave < 0.5
    if (seen !== stuck.version) { seen = stuck.version; if (!hand.s) follow(false) }
    if (st.show) { perform(st.show); if (st.show.dive !== dived) { dived = st.show.dive; arrange(st) } }
    /* the case */
    if (view.goal !== null) { view.yaw = calm ? view.goal : damp(view.yaw, view.goal, 6, dt); if (Math.abs(view.goal - view.yaw) < 1e-3) view.goal = null }
    if (hand.mode === 'turn') view.spin = damp(view.spin, (view.yaw - view.last) / Math.max(dt, 1e-3), 22, dt) // how fast it goes when it is let go
    else { view.yaw += view.spin * dt; view.spin *= calm ? 0 : Math.exp(-3.4 * dt); if (Math.abs(view.spin) < 1e-3) view.spin = 0 }
    view.last = view.yaw
    const yaw = view.yaw + st.p * 0.9
    if (yaw !== turned) { kase.roll(yaw - turned); turned = yaw }
    if (view.el !== shone) { // the paper turns with the viewer and would catch more light from above; it should not get brighter for that
      shone = view.el; const k = 0.763 / (0.61 * Math.sin(shone) + 0.68 * Math.cos(shone)); sheet.dim(k)
      for (const s of all.values()) s.look.material.color.setScalar(0.73 * (s.where === 'sheet' ? k : 1))
    }
    for (let i = 0, h = Math.min(dt, 0.05) / 3; i < 3; i++) for (const a of ['x', 'z']) { rock.v[a] += (-rock[a] * 190 - rock.v[a] * 11) * h; rock[a] += rock.v[a] * h }
    kase.object.rotation.set(0, yaw, 0); body.rotation.set(rock.x, 0, rock.z)
    aim(); kase.object.updateMatrixWorld(); swung(yaw, rock.x, rock.z)
    inv.copy(body.matrixWorld).invert(); eye.copy(camera.position).applyMatrix4(inv); up.setFromMatrixColumn(camera.matrixWorld, 1).transformDirection(inv)

    if (hand.mode === 'carry') carry(dt)

    /* which one the pointer is on */
    const hit = over && !hand.mode ? find(...over, false) : null
    warm = hit?.s && hit.kind !== 'corner' ? hit.s : null

    for (const s of all.values()) {
      const c = s.curl, lit = s === warm || s.focus
      if (s.strip !== undefined) { // tapped on its loose corner: it comes off by itself
        s.strip += dt / (calm ? 0.001 : 0.3); const long = (s.reach(c.turn).far + s.reach(c.turn + Math.PI).far) * s.at.size
        c.far = lerp(HINT, long * 0.62, s.strip * s.strip); s.dirty = true
        if (s.strip >= 1) { s.strip = undefined; tear(s) }
      } else if (c.goal !== null) {
        const goal = s.where === 'sheet' ? (lit ? 0.24 : 0) : c.goal ?? 0
        if (s.where === 'sheet' && lit && c.far < 1e-3) c.turn = -Math.PI / 4
        if (c.far !== goal) { c.far = calm ? goal : damp(c.far, goal, 13, dt); if (Math.abs(c.far - goal) < 1e-3) c.far = goal; s.dirty = true }
        if (s === picked && c.far <= HINT * 1.05 && Math.abs(near(c.turn - corner.a)) > 1e-3) { c.turn = corner.a; s.dirty = true }
      }
      if (s.land) { s.land -= dt; if (s.land <= 0) { s.land = 0; s.lift = 0.05; press(s, 0.8); rank() } }
      if (s.step(dt)) light.shadow.needsUpdate = true
      s.look.u.uSize.value = s.size
      if (!s.blend && s.where === 'sheet' && s.mesh.renderOrder === 60) s.mesh.renderOrder = 23
    }
    lines[0].show(picked?.where === 'case' && picked.strip === undefined ? picked : null, hand.mode === 'peel' ? 0 : 1, dt)
    let other = null, busy = false // no line while one is in the air: it would be drawn across it
    for (const s of all.values()) { busy ||= !!s.blend; if (s !== picked && s.where !== 'hand' && (s === warm || s.focus)) other = s }
    lines[1].show(busy ? null : other, 0.5, dt)
    marks()
  }
  /** Keeps the knob and the loose corner on the sticker. */
  function marks() {
    const s = picked, show = s && s.where === 'case' && s.strip === undefined && !s.land && (hand.mode === null || hand.mode === 'twist' || hand.mode === 'peel' || hand.mode === 'turn')
    corner.on = knob.on = false
    if (show) {
      const { at } = s, tip = (a, more) => { const { at: [x, y] } = s.reach(a), X = x + (Math.cos(a) * more) / at.size, Y = y + (Math.sin(a) * more) / at.size, c = Math.cos(at.turn) * at.size, d = Math.sin(at.turn) * at.size; return [at.x + X * c - Y * d, at.y + X * d + Y * c] }
      if (!hand.mode && (facing(at.side, ...tip(knob.a, 0)) < 0.12 || facing(at.side, ...tip(corner.a, 0)) < 0.12)) choose(s)
      const k = tip(knob.a, RING), c = tip(corner.a, -0.12)
      knob.on = facing(at.side, ...k) > 0.08 && hand.mode !== 'peel'; knob.px = toScreen(p0)
      corner.on = facing(at.side, ...c) > 0.08; corner.px = toScreen(p0); corner.at = c
    }
    if (dom) { dom.knob.classList.toggle('on', knob.on); if (knob.on) dom.knob.style.transform = `translate(${knob.px[0]}px, ${knob.px[1]}px)` }
  }

  return {
    scene, camera, update,
    resize: arrange,
    holds: () => hand.mode === 'touch' || hand.mode === 'carry' || hand.mode === 'peel',
    leave() { over = null },
    dispose() {
      shut.abort(); for (const s of [...all.values(), ...lines]) s.dispose()
      kase.dispose(); sheet.dispose(); floor.geometry.dispose(); floor.material.dispose(); light.dispose()
    },
  }
}
