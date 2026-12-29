// A 3D printer on a cabinet for drawings. It is always at work on the five letters of his name: they grow line by line where the nozzle really is,
// hop off the bed when they are done and line up in front. When the word is complete the top drawer swallows it, and it begins again. A touch makes it hurry.
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { clamp, damp, ease } from '../../gl/engine.js'
import { feel, puppet, set, shaded, spring, ware, whole } from '../craft.js'
import { CABINET, cabinet } from './printer/cabinet.js'
import { LAYER, LAYERS, LETTER, WORD, letter, point, row } from './printer/letters.js'
import { BED, FAN, GEAR, LOOM, SPOOL, TUBE, bed, fan, frame, gantry, gear, glyph, head, meter, spool } from './printer/machine.js'

const KLEIN = 0x0a37b4, Z = -0.2, BASE = CABINET.top // colour of the filament; where the machine stands on the cabinet
const PACE = 0.85, RUSH = 15 // how fast the nozzle draws, in units per second, and how many times faster in a hurry
const THICK = LAYER * LAYERS, FRONT = 1.3 // the row of letters: where their backs are
const PARK = { x: 0.5, y: 0.5, z: 0.33 }, OPEN = 1.2 // where the head waits while a letter hops off; how far the drawer comes out

/** The plastic. `done`: how much of the letter is there already. */
function plastic() {
  const done = { value: 1e9 }, m = new THREE.MeshStandardMaterial({ color: KLEIN, roughness: 0.4 })
  m.onBeforeCompile = s => {
    s.uniforms.uDone = done
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float at; varying float vAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = at;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vAt; uniform float uDone;')
      .replace('#include <color_fragment>', '#include <color_fragment>\nif (vAt > uDone) discard;\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.16, 0.36, 1.0), 0.6 * smoothstep(uDone - 0.7, uDone, vAt));') // still warm where it has just been laid
  }
  m.customProgramCacheKey = () => 'plastic'
  return { m, done }
}

/** The filament and the cables that follow the head: two soft curves in one mesh, written again whenever the head has moved. */
function hoses() {
  const N = 22, K = 6, list = [{ r: 0.022, color: KLEIN }, { r: 0.05, color: 0x26282c }], pos = new Float32Array(list.length * (N + 1) * K * 3), nor = new Float32Array(pos.length), col = new Float32Array(pos.length), index = [], c = new THREE.Color()
  list.forEach(({ color }, l) => { c.set(color); for (let i = 0; i < (N + 1) * K; i++) c.toArray(col, (l * (N + 1) * K + i) * 3); for (let i = 0; i < N; i++) for (let j = 0; j < K; j++) { const a = (l * (N + 1) + i) * K + j, b = (l * (N + 1) + i) * K + (j + 1) % K; index.push(a, b, a + K, b, b + K, a + K) } })
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(index)
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 })), p = new THREE.Vector3(), t = new THREE.Vector3(), u = new THREE.Vector3(), v = new THREE.Vector3()
  m.receiveShadow = true
  return {
    mesh: m,
    /** `curves`: four points for each of them. */
    set(curves) {
      curves.forEach(([a, b, d, e], l) => { for (let i = 0; i <= N; i++) {
        const s = i / N, q = 1 - s, w = [q * q * q, 3 * q * q * s, 3 * q * s * s, s * s * s], dw = [-3 * q * q, 3 * q * q - 6 * q * s, 6 * q * s - 3 * s * s, 3 * s * s]
        for (const k of [0, 1, 2]) { p.setComponent(k, a[k] * w[0] + b[k] * w[1] + d[k] * w[2] + e[k] * w[3]); t.setComponent(k, a[k] * dw[0] + b[k] * dw[1] + d[k] * dw[2] + e[k] * dw[3]) }
        t.normalize(); u.set(0, 0, 1).addScaledVector(t, -t.z).normalize(); v.crossVectors(t, u)
        for (let j = 0; j < K; j++) { const f = j / K * Math.PI * 2, x = Math.cos(f), y = Math.sin(f), o = ((l * (N + 1) + i) * K + j) * 3; for (const k of [0, 1, 2]) { const n = u.getComponent(k) * x + v.getComponent(k) * y; nor[o + k] = n; pos[o + k] = p.getComponent(k) + n * list[l].r } }
      } })
      g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true
    },
  }
}

/** What the head does to the light under it: a soft shade by day, and a pool of light in the evening. */
function pool() {
  const m = new THREE.ShaderMaterial({
    uniforms: { night: { value: 0 } }, transparent: true, depthWrite: false, toneMapped: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    vertexShader: 'varying vec2 v; void main() { v = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform float night; varying vec2 v; void main() { float r = length(v); gl_FragColor = vec4(vec3(1.0, 0.86, 0.66) * night * (0.10 / (r * r * 7.0 + 0.16) - 0.0145 / 1.0) * smoothstep(1.0, 0.5, r), 0.34 * (1.0 - night) * smoothstep(1.0, 0.1, r / 0.72)); }',
  }), o = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.7), m)
  o.rotation.x = -Math.PI / 2; o.renderOrder = 1
  return { object: o, night: m.uniforms.night }
}

export default async ({ renderer, calm, turn }) => {
  const shift = o => set(o, { at: [0, BASE, Z] }), lift = ([x, y, z]) => [x, y + BASE, z + Z]

  /* ---------- parts ---------- */
  const box = cabinet(), bar = meter(), all = [], places = row(); await turn()
  for (const l of WORD) { all.push(letter(l)); await turn() }
  const slow = { still: { geo: [box.still, shift(frame())] }, bed: { geo: shift(bed()), at: lift([0, BED, 0]) }, gantry: { geo: shift(gantry()), at: lift([0, BED, 0]) }, spool: { geo: shift(spool(KLEIN)), at: lift(SPOOL) }, meter: { geo: shift(bar.geo), at: lift(bar.at) } }
  box.drawers.forEach((d, i) => { slow['drawer' + i] = { geo: d.geo, at: d.at } })
  all.forEach((l, i) => { slow['glyph' + i] = { geo: shift(glyph(l.shape)) } })
  await turn()
  const tip = [0, BED, 0], onTip = o => shift(set(o, { at: tip })), at = p => lift(p.map((x, i) => x + tip[i]))
  const quick = { head: { geo: onTip(head()), at: at([0, 0, 0]) }, fan: { geo: onTip(fan()), at: at(FAN), under: 'head' }, gear: { geo: onTip(gear()), at: at(GEAR), under: 'head' } }
  const parts = [slow, quick].flatMap(l => Object.values(l)).flatMap(p => (p.geo = [p.geo].flat(Infinity).filter(Boolean)))
  await turn(); await shaded(renderer, parts, { walls: [[[0, BASE, -2.1], [0, 0, 1], 14], [[0, 0, 0], [0, 1, 0], 12]], dark: 0.3 })
  for (const l of [slow, quick]) for (const p of Object.values(l)) { p.geo = whole(p.geo); await turn() }

  const material = ware(), glow = material.userData.glow, big = puppet(slow, material), small = puppet(quick, material, { cast: false, room: 2 })
  await turn(); const hose = hoses(), light = pool(), object = new THREE.Group()

  // the letter that grows, and the ones that are done
  const wet = plastic(), dry = plastic(), grow = new THREE.Mesh(all[0].beads, wet.m), solid = all.map(l => mergeGeometries(l.solid)), sum = f => solid.reduce((s, g) => s + f(g), 0)
  const done = new THREE.BatchedMesh(WORD.length, sum(g => g.attributes.position.count), sum(g => g.index.count), dry.m)
  solid.forEach(g => { done.addInstance(done.addGeometry(g)); g.dispose() })
  done.sortObjects = done.perObjectFrustumCulled = false; done.castShadow = done.receiveShadow = grow.receiveShadow = true
  done.boundingSphere = hose.mesh.geometry.boundingSphere = big.mesh.boundingSphere
  object.add(big.mesh, small.mesh, hose.mesh, light.object, grow, done)

  /* ---------- the work ---------- */
  const N = (o, k) => o.node(k), home = (o, k) => o.node(k).userData.home, pose = new THREE.Object3D(), pivot = new THREE.Vector3(), X = new THREE.Vector3(1, 0, 0)
  let job = 2, way = 0, phase = 'draw', clock = 0, near = 1, hurry = false, haste = 0, fed = 0
  const state = WORD.map((_, i) => (i < job ? 'row' : 'none')), rock = WORD.map(() => spring(3.4, 0.16)), flight = WORD.map(() => 0), slides = box.drawers.map(() => spring(1.5, 0.8)), at0 = { x: 0, y: 0, z: 0 }, here = { x: 0, y: 0, z: 0 }

  /** Puts a finished letter somewhere: the middle of the side that was on the bed, and how far it has got up. */
  const lay = (i, x, y, z, angle) => { pose.position.set(x, y, z); pose.rotation.set(angle, 0, 0); pose.updateMatrix(); done.setMatrixAt(i, pose.matrix) }
  const inRow = (i, tilt = 0) => { // it rocks on its front or its back edge
    const edge = tilt > 0 ? THICK : 0; pivot.set(0, edge, LETTER / 2).applyAxisAngle(X, Math.PI / 2 + tilt)
    lay(i, places[i], BASE - pivot.y, FRONT + edge - pivot.z, Math.PI / 2 + tilt)
  }
  const show = i => done.setVisibleAt(i, state[i] !== 'none')

  /** The mean of where the nozzle has been just now; in a hurry the eye would not see more than that. */
  function nozzle(step) {
    const n = step > 0.05 ? 7 : 1; here.x = here.y = here.z = 0
    for (let i = 0; i < n; i++) { point(all[job].way, Math.max(0, way - step * 0.6 * i / n), at0); here.x += at0.x / n; here.z += at0.z / n; here.y += at0.y / n }
  }
  /** Bed, beam and head, `near` the letter (1) or out of its way (0). */
  function machine(step) {
    nozzle(step)
    const k = ease(near), x = PARK.x + (here.x - PARK.x) * k, y = Math.max(PARK.y * (1 - k), 0) + here.y, z = PARK.z + (-here.z - PARK.z) * k
    N(big, 'bed').position.z = home(big, 'bed').z + z; N(big, 'gantry').position.y = home(big, 'gantry').y + y; N(small, 'head').position.set(x, home(small, 'head').y + y, home(small, 'head').z)
    N(big, 'spool').rotation.x = fed * 0.14; N(small, 'gear').rotation.z = -fed * 1.7; N(big, 'meter').scale.x = clamp(way / all[job].length, 0.004)
    grow.position.set(0, BASE + BED, Z + z); light.object.position.set(x, BASE + BED + 0.006, Z)
    const top = BASE + BED + y, a = [x + TUBE[0], top + TUBE[1], Z + TUBE[2]], b = [x + LOOM[0], top + LOOM[1], Z + LOOM[2]], s = [SPOOL[0], SPOOL[1] + BASE + 0.735, SPOOL[2] + Z + 0.1]
    hose.set([[s, [s[0] + 0.5, s[1] + 0.62, s[2] + 0.1], [a[0] - 0.06, Math.max(a[1] + 1.5, s[1] + 0.2), a[2]], a], [b, [b[0] - 0.1, b[1] + 1.15, b[2] - 0.1], [-0.7, BASE + 2.9, Z - 0.8], [-1.3, BASE + 1.9, Z - 0.72]]])
    big.follow(); small.follow()
  }
  const begin = i => { job = i; way = 0; grow.geometry = all[i].beads; grow.visible = true; phase = 'draw'; all.forEach((_, k) => big.show('glyph' + k, k === i)) }
  const land = i => { state[i] = 'row'; rock[i].v = 3.2 }

  /** A letter hops off the bed, turns over once and comes down in its place. */
  function hop(i, dt) {
    const t = flight[i] = Math.min(1, flight[i] + dt / 0.9), e = t * t * (3 - 2 * t), y0 = BASE + BED, y1 = BASE + LETTER / 2
    lay(i, places[i] * e, y0 + (y1 - y0) * e + 4.4 * t * (1 - t), Z + PARK.z + (FRONT - Z - PARK.z) * e, Math.PI * 2.5 * (1 - (1 - t) ** 1.7))
    if (t === 1) { land(i); inRow(i) }
  }
  /** It tips over the edge of the cabinet and falls into the drawer. */
  function tumble(i, dt) {
    const t = flight[i] += dt, tip = clamp(t / 0.4) ** 2.4, fall = clamp((t - 0.31) / 0.2) ** 2, angle = Math.PI / 2 * (1 + tip), floor = box.drawers[0].floor
    pivot.set(0, THICK, LETTER / 2).applyAxisAngle(X, angle)
    lay(i, places[i], BASE + (floor - BASE) * fall - pivot.y, FRONT + THICK + (1.86 - FRONT - THICK) * fall + (slides[0].x - OPEN) * (fall === 1 ? 1 : 0) - pivot.z, angle)
  }

  begin(job); way = all[job].length * 0.56
  WORD.forEach((_, i) => { inRow(i); show(i) }); wet.done.value = way; machine(0)

  function skip() { // without movement: the next letter is simply there
    state[job] = 'row'; if (job === WORD.length - 1) { state.fill('none'); begin(0) } else begin(job + 1)
    way = all[job].length * 0.56; wet.done.value = way; WORD.forEach((_, i) => show(i)); machine(0)
  }

  const hit = [feel('machine', [3.7, 4, 2.7], [-0.15, BASE + 2, Z]), feel('drawers', [CABINET.w, 4.95, CABINET.d], [0, 3.4, 0])]
  let woke = true
  return {
    object, hit,
    tap(h) {
      if (h.object.userData.name === 'machine') { if (calm) { skip(); woke = true } else hurry = true; return true }
      const y = object.worldToLocal(h.point.clone()).y, k = box.drawers.reduce((best, d, i) => (Math.abs(d.at[1] - y) < Math.abs(box.drawers[best].at[1] - y) ? i : best), 0)
      if (calm) { slides[k].x = slides[k].to = slides[k].x ? 0 : 0.6; slides[k].v = 0; N(big, 'drawer' + k).position.z = home(big, 'drawer' + k).z + slides[k].x; big.follow(); woke = true } else slides[k].v += 9
      return true
    },
    update(st) {
      const dt = Math.min(st.dt, 1 / 30), n = st.night
      glow[1].setRGB(1, 1, 1).multiplyScalar(0.7 + n * 0.5); glow[2].setRGB(1, 0.9, 0.76).multiplyScalar(0.25 + n * 2.6); light.night.value = n
      if (woke) { woke = false; return true }
      if (calm || !st.seen) return false
      let moved = false, step = 0
      clock += dt; haste = damp(haste, hurry ? 1 : 0, hurry ? 3 : 5, dt)

      if (phase === 'draw') {
        near = clamp(near + dt / 0.55)
        if (near === 1) { step = dt * PACE * (1 + (RUSH - 1) * haste); way = Math.min(all[job].length, way + step); fed += step }
        if (way === all[job].length) { phase = 'done'; clock = 0 }
      } else if (phase === 'done') { // the head gets out of the way, and off it goes
        near = clamp(near - dt / 0.5)
        if (state[job] === 'none' && clock > 0.55) { state[job] = 'air'; flight[job] = 0; grow.visible = false; show(job) }
        if (state[job] === 'row') { hurry = false; if (job < WORD.length - 1) begin(job + 1); else { phase = 'pack'; clock = 0 } }
      } else { // all five are there: into the drawer
        near = clamp(near - dt / 0.5)
        if (clock > 1.1 && clock < 3) slides[0].to = OPEN
        WORD.forEach((_, i) => { if (state[i] === 'row' && clock > 1.6 + i * 0.13) { state[i] = 'fall'; flight[i] = 0 } })
        if (clock > 3) slides[0].to = 0
        if (clock > 3.2 && Math.abs(slides[0].x) < 0.03) { state.fill('none'); WORD.forEach((_, i) => show(i)); moved = true; begin(0) }
      }
      state.forEach((s, i) => {
        if (s === 'air') { hop(i, dt); moved = true } else if (s === 'fall') { tumble(i, dt); moved = true } else if (s === 'row' && !rock[i].still) { inRow(i, rock[i].step(dt) * 0.4); moved = true }
      })
      slides.forEach((s, i) => { if (s.still && s.x === s.to) return; s.step(dt); if (s.still) { s.x = s.to; s.v = 0 } if (s.x < 0) { s.x = 0; s.v = Math.abs(s.v) * 0.25 } const d = N(big, 'drawer' + i); d.position.z = home(big, 'drawer' + i).z + s.x; moved = true })
      N(small, 'fan').rotation.z -= dt * (14 + 30 * haste)
      wet.done.value = way; machine(step)
      return moved
    },
  }
}
