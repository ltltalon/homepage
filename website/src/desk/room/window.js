// The window in the back wall. The picture is transparent where nothing is drawn, so the opening shows the page itself: from outside a hole in the model, from inside a sky of one colour.
// Slim steel bars, three panes across; the right-hand casement stands ajar. A curtain of thin linen hangs in front of it on rings.
import * as THREE from 'three'
import { calm, clamp, damp, lerp } from '../../gl/engine.js'
import { spring } from '../craft.js'
import { FRAME as DEEP, ROOM as R, WINDOW } from './plan.js'
import { createParts, face, moulding } from './parts.js'
import { TONE, satin, wood } from './surfaces.js'

const [L, RT, LOW, TOP] = WINDOW
const OAK = new THREE.Color(0.97, 0.99, 1.06)
const BAR = 0.065, FRAME = 0.125, ROWS = 3, COLS = 3
const ROD = { y: 7.6, z: R.back + 0.56, x0: 6.98, x1: 12.86 }

export function buildWindow(parts) {
  const iron = satin(), w = (RT - L) / COLS, h = (TOP - LOW) / ROWS, split = RT - w
  const bar = (p, x, y, sx, sy, z = DEEP, d = 0.16) => p.box(iron, [sx, sy, d], { at: [x, y, z], tint: TONE.frame })

  /* ---------- the steel frame ---------- */
  for (const x of [L + FRAME / 2, RT - FRAME / 2]) bar(parts, x, (LOW + TOP) / 2, FRAME, TOP - LOW, DEEP, 0.24)
  for (const y of [LOW + FRAME / 2, TOP - FRAME / 2]) bar(parts, (L + RT) / 2, y, RT - L, FRAME, DEEP, 0.24)
  bar(parts, split, (LOW + TOP) / 2, FRAME * 0.9, TOP - LOW, DEEP, 0.24); bar(parts, L + w, (LOW + TOP) / 2, BAR, TOP - LOW)
  for (let i = 1; i < ROWS; i++) bar(parts, (L + split) / 2, LOW + h * i, split - L, BAR)
  // the casement: hinged on the right, with a handle on its other side and a stay on the sill
  const leaf = new THREE.Group(), own = createParts(), cw = w - FRAME * 1.45, ch = TOP - LOW - FRAME * 2 - 0.03, t = 0.1
  leaf.position.set(RT - FRAME, (LOW + TOP) / 2, DEEP - 0.02)
  for (const x of [-t / 2, -cw + t / 2]) bar(own, x, 0, t, ch, 0, 0.14)
  for (const y of [-ch / 2 + t / 2, ch / 2 - t / 2]) bar(own, -cw / 2, y, cw, t, 0, 0.14)
  for (let i = 1; i < ROWS; i++) bar(own, -cw / 2, LOW + h * i - (LOW + TOP) / 2, cw, BAR * 0.9, 0, 0.12)
  own.box(iron, [0.13, 0.62, 0.05], { at: [-cw + t / 2, -0.2, 0.09], r: 0.02, tint: TONE.zinc }); own.rod(iron, 0.05, 0.16, { at: [-cw + t / 2, -0.12, 0.17], turn: [90, 0, 0], seg: 12, tint: TONE.zinc })
  own.pipe(iron, [[-cw + t / 2, -0.12, 0.25], [-cw + t / 2 + 0.04, -0.3, 0.27], [-cw + t / 2 + 0.1, -0.62, 0.24]], 0.045, { tint: TONE.zinc })
  leaf.add(own.build())
  for (const y of [LOW + 1, TOP - 1]) parts.rod(iron, 0.05, 0.42, { at: [RT - FRAME + 0.02, y, DEEP + 0.13], seg: 10, tint: TONE.frame })
  parts.box(iron, [1.1, 0.04, 0.09], { at: [split + 0.75, LOW + FRAME + 0.02, DEEP + 0.16], turn: [0, 9, 0], tint: TONE.zinc })

  /* ---------- the sill ---------- */
  const nose = [[0, -0.2], [0.24, -0.2], [0.29, -0.17], [0.31, -0.11], [0.29, -0.04], [0.24, 0], [0, 0]]
  parts.put(wood('desk'), moulding(nose, [L - 0.35, LOW, R.back], [RT + 0.35, LOW, R.back], [0, 0, 1]), { tint: OAK, on: 'wall' })
  parts.put(wood('desk'), face([[L, LOW + 0.004, R.back], [RT, LOW + 0.004, R.back], [RT, LOW + 0.004, DEEP], [L, LOW + 0.004, DEEP]], { across: [1, 0, 0], along: [0, 0, 1], scale: 9 }), { tint: OAK })

  /* ---------- rod and rings ---------- */
  parts.rod(iron, 0.055, ROD.x1 - ROD.x0, { at: [(ROD.x0 + ROD.x1) / 2, ROD.y, ROD.z], turn: [0, 0, 90], seg: 12, tint: TONE.frame })
  for (const x of [ROD.x0, ROD.x1]) parts.put(iron, new THREE.SphereGeometry(0.12, 14, 10), { at: [x, ROD.y, ROD.z], tint: TONE.frame })
  for (const x of [ROD.x0 + 0.24, ROD.x1 - 0.24]) { parts.rod(iron, 0.04, ROD.z - R.back, { at: [x, ROD.y - 0.02, (ROD.z + R.back) / 2], turn: [90, 0, 0], seg: 10, tint: TONE.frame }); parts.rod(iron, 0.15, 0.04, { at: [x, ROD.y - 0.02, R.back + 0.02], turn: [90, 0, 0], seg: 18, tint: TONE.frame }) }

  /* ---------- glass ---------- */
  const glass = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.05, depthWrite: false, toneMapped: false }); glass.userData.noShadow = true
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(split - L, TOP - LOW), glass); pane.position.set((L + split) / 2, (LOW + TOP) / 2, DEEP)
  // At night the page is ink, and the opening would be a black hole. The sky keeps some of the blue.
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(RT - L + 0.6, TOP - LOW + 0.6), new THREE.MeshBasicMaterial({ color: 0x002fa7, transparent: true, depthWrite: false, toneMapped: false })); sky.position.set((L + RT) / 2, (LOW + TOP) / 2, DEEP - 0.3); sky.visible = false; sky.renderOrder = -1

  const cloth = hangCurtain(), object = new THREE.Group(); object.add(leaf, pane, sky, cloth.object)
  const touch = new THREE.Mesh(new THREE.BoxGeometry(RT - L + 0.3, TOP - LOW + 0.3, 0.5)); touch.position.set((L + RT) / 2, (LOW + TOP) / 2, R.back); touch.visible = false
  const swing = spring(0.9, 0.22, 0.34)
  let moving = true
  return {
    object, hits: [touch, cloth.touch],
    /** A push: the casement falls to, or swings out again, and the draught takes the curtain with it. */
    push() { swing.to = swing.to > 0.1 ? 0.02 : 0.8; if (calm) swing.x = swing.to; moving = true; cloth.blow(swing.to > 0.1 ? 1 : 0.55) },
    /** `st.drawn`: how far the curtain is drawn, 0 to 1. `st.gust`: how hard somebody rushes past. True while the casement moves. */
    update(st) {
      cloth.update(st)
      sky.visible = st.ink > 0 && !st.ending; sky.material.opacity = st.ink
      if (!moving) return false
      swing.step(st.dt); if (swing.x < 0) { swing.x = 0; swing.v *= -0.3 }
      leaf.rotation.y = -swing.x; moving = !swing.still
      return true
    },
  }
}

/* ---------- the curtain ---------- */

const CLOTH = { long: 7.6, x0: 7.2, narrow: 1.5, wide: 2.25, top: ROD.y - 0.13, bottom: 0.42, folds: 9 }

/** Linen, thin enough for the blue to come through. It hangs in folds from its rings; how deep they are follows from how far it is drawn, because the cloth stays as long as it is. */
function hangCurtain() {
  const object = new THREE.Group(), tall = CLOTH.top - CLOTH.bottom, g = new THREE.PlaneGeometry(1, 1, CLOTH.folds * 12, 18)
  // four more corners: the soft shadow the cloth leaves on the wall behind it, drawn along with it
  const uv = [...g.attributes.uv.array], n = uv.length / 2; uv.push(2, 0, 3, 0, 3, 1, 2, 1)
  const sheet = new THREE.BufferGeometry(); sheet.setAttribute('position', new THREE.BufferAttribute(new Float32Array((n + 4) * 3), 3)); sheet.setAttribute('normal', new THREE.BufferAttribute(new Float32Array((n + 4) * 3).map((_, i) => +(i % 3 === 2)), 3))
  sheet.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); sheet.setIndex([n, n + 1, n + 2, n, n + 2, n + 3, ...g.index.array])
  const uniforms = { wide: { value: CLOTH.narrow }, deep: { value: 0.3 }, time: { value: 0 }, wind: { value: 0 }, sway: { value: 0 } }
  const material = new THREE.MeshStandardMaterial({ color: 0xfffaf0, roughness: 0.95, side: THREE.DoubleSide, transparent: true })
  material.userData.noShadow = true
  material.onBeforeCompile = s => {
    Object.assign(s.uniforms, uniforms)
    const bend = /* glsl */`
      uniform float wide, deep, time, wind, sway; varying vec3 vCloth; varying vec2 vWall;
      // from the ring (t = 0) to the hem (t = 1): the folds start even and grow uneven on the way down. In w: how far in a fold it is
      vec4 hang(vec2 at) {
        float s = at.x, t = at.y, turn = s * ${(CLOTH.folds * 2 * Math.PI).toFixed(4)};
        float loose = smoothstep(0.05, 1.0, t), uneven = 1.0 + loose * (0.24 * sin(s * 17.0 + 1.0) + 0.18 * sin(s * 29.0));
        float drift = loose * (0.5 * sin(s * 9.0 + time * 0.7) + 0.35 * sin(s * 5.0 - time * 0.43));
        float wave = sin(turn + drift), z = deep * uneven * wave + deep * 0.2 * sin(turn * 2.0 + 1.3) * loose;
        // the draught fills it like a sail: the whole cloth leans into the room, waves run down it, and its free edge flaps. It does not get any longer, so the hem rises
        float run = sin(time * 5.2 - t * 6.0 + s), push = wind * t * (0.62 + 0.38 * t + 0.2 * run) + abs(sway) * 0.3 * t * t;
        float side = sway * 1.3 * t * t + wind * s * s * smoothstep(0.0, 0.35, t) * (0.5 * t + 0.13 * run);
        float x = wide * s + deep * 0.3 * cos(turn + drift) * loose + wide * 0.02 * sin(t * 5.0 + s * 8.0) + side;
        float lift = (push * push + side * side) / (2.0 * ${tall.toFixed(3)} * max(t, 0.2));
        return vec4(${CLOTH.x0.toFixed(3)} + x, ${CLOTH.top.toFixed(3)} - t * ${tall.toFixed(3)} + 0.012 * sin(turn) * (1.0 - t) + lift, ${ROD.z.toFixed(3)} + z * mix(0.7, 1.0, loose) + push, wave);
      }`
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + bend)
      .replace('#include <beginnormal_vertex>', /* glsl */`
        vec2 at = vec2(uv.x, 1.0 - uv.y); vec4 here = hang(at); vec3 dx = hang(at + vec2(0.002, 0.0)).xyz - here.xyz, dy = hang(at + vec2(0.0, 0.01)).xyz - here.xyz;
        vec3 objectNormal = normalize(cross(dy, dx)); vCloth = vec3(at, here.w); vWall = vec2(0.0);
        if (uv.x > 1.5) {
          vWall = vec2(uv.x - 2.5, uv.y - 0.5) * 2.0; objectNormal = vec3(0.0, 0.0, 1.0);
          here.xyz = vec3(${(CLOTH.x0 - 0.18).toFixed(3)} + wide * 0.5 + vWall.x * (wide * 0.5 + 0.75), ${((CLOTH.top + CLOTH.bottom) / 2 - 0.2).toFixed(3)} + vWall.y * ${(tall / 2 + 0.5).toFixed(3)}, ${(R.back + 0.012).toFixed(3)});
        }`)
      .replace('#include <begin_vertex>', 'vec3 transformed = here.xyz;').replace('#include <fog_vertex>', '#include <fog_vertex>\nif (uv.x > 1.5) vCloth = vec3(here.xy, 9.0);')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float wide, deep; varying vec3 vCloth; varying vec2 vWall;')
      .replace('#include <color_fragment>', /* glsl */`#include <color_fragment>
        if (vCloth.z > 5.0) {
          // the shadow stays on the plaster and leaves the opening alone
          vec2 in1 = step(vec2(${L.toFixed(3)}, ${LOW.toFixed(3)}), vCloth.xy) * step(vCloth.xy, vec2(${RT.toFixed(3)}, ${TOP.toFixed(3)}));
          if (in1.x * in1.y > 0.5) discard;
          vec2 e = smoothstep(vec2(1.0), vec2(1.0 - 0.75 / (wide * 0.5 + 0.75), 0.82), abs(vWall));
          diffuseColor = vec4(0.09, 0.05, 0.03, 0.3 * e.x * e.y);
        } else {
          // woven: threads both ways, thicker ones now and then. The hem and the upper edge are sewn double
          vec2 th = vCloth.xy * vec2(${(CLOTH.long * 26).toFixed(1)}, ${(tall * 26).toFixed(1)}), fw = fwidth(th);
          float slub = 0.5 + 0.5 * sin(floor(th.x) * 12.99) * sin(floor(th.y) * 4.1 + floor(th.x) * 0.7), hem = max(step(0.955, vCloth.y), step(vCloth.y, 0.03));
          float weave = mix(1.0, 0.93 + 0.1 * slub, 1.0 - smoothstep(0.3, 0.9, max(fw.x, fw.y)));
          // little light gets into the folds, and what does has been through the cloth
          float into = smoothstep(0.75, -0.9, vCloth.z) * min(1.0, deep * 4.2);
          diffuseColor.rgb *= weave * (1.0 - 0.05 * hem) * mix(vec3(1.0), vec3(0.6, 0.55, 0.49), into);
          diffuseColor.a = mix(0.88, 0.97, max(hem, into));
        }`)
  }
  const cloth = new THREE.Mesh(sheet, material); cloth.frustumCulled = false; cloth.receiveShadow = true; cloth.renderOrder = 2
  // rings: they slide with the cloth
  const ring = new THREE.TorusGeometry(0.105, 0.02, 6, 18).rotateY(Math.PI / 2), rings = new THREE.InstancedMesh(ring, satin(), CLOTH.folds + 1), m4 = new THREE.Matrix4()
  ring.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(ring.attributes.position.count * 3).fill(0.16), 3)); rings.frustumCulled = false
  object.add(cloth, rings)
  // a plain sheet for the pointer
  const touch = new THREE.Mesh(new THREE.PlaneGeometry(1, 1)); touch.visible = false; object.add(touch)
  let drawn = 0, last = -1, wind = 0, kick = 0
  const sway = spring(0.55, 0.16)
  const set = () => {
    const wide = lerp(CLOTH.narrow, CLOTH.wide, drawn), step = CLOTH.long / CLOTH.folds, half = wide / CLOTH.folds
    uniforms.wide.value = wide; uniforms.deep.value = Math.sqrt(Math.max(0.0004, step * step - half * half)) / 4.3 // half a fold is a slope as long as the cloth it takes
    for (let i = 0; i <= CLOTH.folds; i++) rings.setMatrixAt(i, m4.makeTranslation(CLOTH.x0 + wide * Math.min(0.995, i / CLOTH.folds + 0.004), ROD.y - 0.05, ROD.z))
    rings.instanceMatrix.needsUpdate = true
    touch.scale.set(wide, tall, 1); touch.position.set(CLOTH.x0 + wide / 2, (CLOTH.top + CLOTH.bottom) / 2, ROD.z + 0.2)
  }
  return {
    object, touch,
    blow(k) { kick = Math.max(kick, k); sway.v -= k * 2.2 },
    update({ t, dt, gust = 0, drawn: goal = 0 }) {
      const before = drawn
      drawn = calm ? goal : damp(drawn, goal, 2.6, dt)
      if (Math.abs(drawn - last) > 0.0004) { last = drawn; set() }
      if (calm) return
      kick = damp(kick, 0, 0.8, dt); wind = damp(wind, clamp(gust * 0.8 + kick), 3, dt)
      sway.to = clamp((drawn - before) / Math.max(dt, 0.004) * -0.5, -0.5, 0.5); sway.step(dt)
      uniforms.time.value = t; uniforms.wind.value = 0.05 + wind * 1.35; uniforms.sway.value = clamp(sway.x, -0.6, 0.6)
    },
  }
}
