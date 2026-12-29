// How a sticker gets round an edge, as a model that follows the scroll: half of the shell laid out flat, folded up with the stickers on it,
// and its corners covered at the end. All of it comes from the functions the suitcase itself uses, `lay` and `settle`.
import * as THREE from 'three'
import { ease, lerp, span, stand, sun, turntable, watch } from '../engine.js'
import { ART, pictures } from './art.js'
import { guard } from './case.js'
import { A, B, C, GUARD, Q, SHELL, lay, settle } from './shell.js'
import { grid, vinyl } from './sticker.js'

const X = A + Q + C, Y = B + Q + C, INK = '#1b6f7a'
const steps = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n)

/** The flat sheet: a cross of five panels with the rounded edges between them. `aFlat` is the place on the sheet, which never changes. */
function net() {
  const across = lim => [...new Set([-lim, ...steps(-(A + Q), -A, 12), 0, ...steps(A, A + Q, 12), lim].filter(v => Math.abs(v) <= lim + 1e-9))]
  const up = steps(B, B + Q, 12), flat = [], index = []
  const patch = (us, vs) => { const from = flat.length / 3; for (const v of vs) for (const u of us) flat.push(u, v, 0); const n = us.length; for (let j = 0; j < vs.length - 1; j++) for (let i = 0; i < n - 1; i++) { const a = from + j * n + i; index.push(a, a + 1, a + n + 1, a, a + n + 1, a + n) } }
  patch(across(X), [-B, 0, B]); patch(across(A), [...up, Y]); patch(across(A), [-Y, ...up.map(v => -v).reverse()])
  const g = new THREE.BufferGeometry()
  g.setAttribute('aFlat', new THREE.Float32BufferAttribute(flat, 3)); g.setAttribute('position', new THREE.Float32BufferAttribute(flat.length, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(flat.length, 3)); g.setIndex(index)
  for (const k of ['position', 'normal']) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(flat.length), 3).setUsage(THREE.DynamicDrawUsage))
  return g
}
/** Folds every point of a geometry with `aFlat` by `k`; aFlat.z is how far above the sheet it is. */
function fold(g, k) {
  const { aFlat, position, normal } = g.attributes, p = position.array, n = normal.array
  for (let i = 0; i < p.length; i += 3) { const h = aFlat.array[i + 2]; lay(aFlat.array[i], aFlat.array[i + 1], 1, p, n, i, k); p[i] += n[i] * h; p[i + 1] += n[i + 1] * h; p[i + 2] += n[i + 2] * h }
  position.needsUpdate = normal.needsUpdate = true
}

/** Drawn like a cutting pattern: the grid every sticker is placed on, dashes where it will bend, a firm outline. */
function paper() {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, side: THREE.DoubleSide })
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aFlat;\nvarying vec2 vFlat;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFlat = aFlat.xy;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec2 vFlat;
float ink(float d, float w, float px) { return 1.0 - smoothstep(w * px, (w + 1.0) * px, abs(d)); } // a line w pixels wide on either side`)
      .replace('#include <map_fragment>', /* glsl */`{
  vec2 f = vFlat, a = abs(f), px = max(fwidth(f), 1e-5);
  float bend = max(step(${A.toFixed(4)}, a.x) * step(a.x, ${(A + Q).toFixed(4)}), step(${B.toFixed(4)}, a.y) * step(a.y, ${(B + Q).toFixed(4)}));
  vec2 cell = abs(fract(f / 0.3 + vec2(0.5, 0.0)) - 0.5) * 0.3, c = 0.15 - cell;
  float thin = max(ink(c.x, 0.0, px.x), ink(c.y, 0.0, px.y));
  float dash = max(max(ink(a.x - ${A.toFixed(4)}, 0.6, px.x), ink(a.x - ${(A + Q).toFixed(4)}, 0.6, px.x)) * step(0.4, fract(f.y / 0.16)), max(ink(a.y - ${B.toFixed(4)}, 0.6, px.y), ink(a.y - ${(B + Q).toFixed(4)}, 0.6, px.y)) * step(0.4, fract(f.x / 0.16)));
  float ex = a.y > ${B.toFixed(4)} ? ${A.toFixed(4)} - a.x : ${X.toFixed(4)} - a.x, ey = a.x > ${A.toFixed(4)} ? ${B.toFixed(4)} - a.y : ${Y.toFixed(4)} - a.y;
  float rim = max(ink(ex, 1.6, px.x), ink(ey, 1.6, px.y));
  vec3 blue = vec3(0.42, 0.68, 0.78), dark = vec3(0.011, 0.159, 0.195);
  diffuseColor.rgb = mix(blue, vec3(0.27, 0.56, 0.68), bend * 0.75);
  diffuseColor.rgb = mix(diffuseColor.rgb, dark, thin * 0.42);
  diffuseColor.rgb = mix(diffuseColor.rgb, dark, max(dash, rim));
  if (!gl_FrontFacing) diffuseColor.rgb = vec3(0.62, 0.78, 0.82);
}`)
  }
  return m
}

/** A sticker on the sheet. `at(x, y, turn, lift)` puts it somewhere else. */
function sticker(id, files, rank) {
  const art = ART.get(id), g = grid(art, 0.09), b = new THREE.BufferGeometry(), wide = () => new THREE.BufferAttribute(new Float32Array(g.n * 3), 3).setUsage(THREE.DynamicDrawUsage)
  for (const k of ['aFlat', 'position', 'normal']) b.setAttribute(k, wide())
  b.setAttribute('uv', new THREE.BufferAttribute(g.uv, 2)); b.setIndex(g.index)
  const skin = vinyl(files), mesh = new THREE.Mesh(b, skin.material); mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.renderOrder = 10 + rank
  return {
    art, mesh, geometry: b, material: skin.material,
    at(x, y, turn, size, lift) {
      const c = Math.cos(turn) * size, s = Math.sin(turn) * size, f = b.attributes.aFlat.array
      for (let i = 0; i < g.n; i++) { const u = g.base[i * 2], v = g.base[i * 2 + 1]; f[i * 3] = x + u * c - v * s; f[i * 3 + 1] = y + u * s + v * c; f[i * 3 + 2] = lift + 0.01 + rank * 0.004 }
      b.attributes.aFlat.needsUpdate = true; skin.u.uSize.value = size
    },
    hull: (turn, size) => art.hull.map(([u, v]) => [(u * Math.cos(turn) - v * Math.sin(turn)) * size, (u * Math.sin(turn) + v * Math.cos(turn)) * size]),
  }
}

export const buildFold = () => async ({ env, stage }) => {
  const files = await pictures(), { scene, camera, need, aim } = stand(env, { fov: 20, w: 7.4, h: 10.2, power: 0.85 })
  const light = sun(scene, { power: 1.7, pos: [-5, 9, 11], area: 5, map: 1024, radius: 4 }), moved = watch(light)
  const model = new THREE.Group(); scene.add(model)
  const sheet = new THREE.Mesh(net(), paper()); sheet.receiveShadow = true; sheet.frustumCulled = false; model.add(sheet)

  const track = sticker('loop', files, 0), name = sticker('talon', files, 1), dot = sticker('scale', files, 2), stickers = [track, name, dot]
  for (const s of stickers) model.add(s.mesh)

  const where = { track: settle(1, A + Q * 0.5, 0.2, track.hull(0.1, 1.15)), name: settle(1, -0.1, B + Q * 0.5, name.hull(-0.05, 0.8)) }

  /* the corners: a guard on each, and the bit of edge behind it that is on no panel either */
  const steel = new THREE.MeshStandardMaterial({ color: 0xd8d3c8, roughness: 0.36, metalness: 0.55, vertexColors: true }), blue = new THREE.MeshStandardMaterial({ color: new THREE.Color(0.27, 0.56, 0.68), roughness: 0.85, side: THREE.DoubleSide })
  const metal = guard(), strip = new THREE.BufferGeometry(), sp = [], sn = [], si = [], N = 10
  for (let i = 0; i <= N; i++) for (const z of [0, C - GUARD + 0.02]) { const t = (i / N) * (Math.PI / 2), c = Math.cos(t), s = Math.sin(t); sp.push(A + c * SHELL.r, B + s * SHELL.r, z); sn.push(c, s, 0); if (i < N && z) { const a = i * 2; si.push(a, a + 2, a + 3, a, a + 3, a + 1) } }
  strip.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); strip.setAttribute('normal', new THREE.Float32BufferAttribute(sn, 3)); strip.setIndex(si)
  const corners = [[1, 1], [-1, 1], [1, -1], [-1, -1]].map(([sx, sy]) => {
    const g = new THREE.Group(), m = new THREE.Mesh(metal, steel), e = new THREE.Mesh(strip, blue)
    g.scale.set(sx, sy, 1); g.userData = { sx, sy }; m.castShadow = true; m.receiveShadow = e.receiveShadow = true; g.add(m, e); model.add(g); return g
  })
  steel.side = THREE.DoubleSide

  const hand = turntable({ yaw: 0.006, pitch: 0.003, maxPitch: 0.3, home: true }), word = stage.section.querySelector('.word')
  let shown = '', last = -1
  return {
    scene, camera,
    update(st) {
      const { p } = st, k = ease(span(p, 0.27, 0.6)), turn = hand.step(st), swing = ease(span(p, 0.22, 0.6))
      if (p !== last) { // nothing in here moves by itself
        last = p
        const come = (a, b) => 1.6 * (1 - ease(span(p, a, b))) ** 2
        track.at(...where.track, 0.1, 1.15, come(0.02, 0.13)); name.at(...where.name, -0.05, 0.8, come(0.09, 0.2))
        // towards the corner, and what becomes of it when the guard is in the way
        const go = ease(span(p, 0.74, 0.97)), [x, y] = settle(1, lerp(-0.45, A + 0.55, go), lerp(-0.7, B - 0.35, go), dot.hull(0.1, 0.9)), here = span(p, 0.6, 0.7)
        dot.at(x, y, 0.1, 0.9, 1.6 * (1 - ease(here)) ** 2); dot.mesh.visible = here > 0
        for (const s of stickers) fold(s.geometry, k)
        fold(sheet.geometry, k)
        corners.forEach((c, i) => {
          const t = span(p, 0.6 + i * 0.015, 0.7 + i * 0.015), away = 1.5 * (1 - ease(t)) ** 2, { sx, sy } = c.userData
          c.visible = t > 0.02; c.position.set(sx * away, sy * away, away)
        })
        const text = Math.round(k * 90) + '°'
        if (text !== shown) shown = word.dataset.word = word.textContent = text
      }
      model.position.z = lerp(-SHELL.d / 2, -SHELL.d / 4, k); moved(p)
      need.az = swing * 0.72 + turn.yaw + (st.pointer.over ? st.pointer.x * 0.05 : 0); need.el = swing * 0.42 + turn.pitch
      need.w = lerp(7.4, 6.4, k); need.h = lerp(10.2, 8.4, k); need.y = lerp(-0.35, -0.3, k)
      aim(st)
    },
    dispose() { light.dispose(); for (const s of stickers) { s.geometry.dispose(); s.material.dispose() } sheet.geometry.dispose(); sheet.material.dispose(); metal.dispose(); strip.dispose(); steel.dispose(); blue.dispose() },
  }
}
