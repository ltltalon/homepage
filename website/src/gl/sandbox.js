// A real neighbourhood as a massing model. Robots run from the gates to the doors; then the camera climbs until the model is a plan again.
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { file } from '../lib/keep.js'
import { calm, clamp, ease, easeIO, lerp, span, sun, turntable } from './engine.js'
import { bring, rehearse, turns } from './turns.js'

const N_ROBOTS = 14

/** The robot from the room, ten times too big, or nobody would find it between the towers: body, lid, six wheels, a flag. Its front looks towards +z. */
function robotShape() {
  const orange = new THREE.Color(0xff4a1c), deep = new THREE.Color(0xd93a10), ink = new THREE.Color(0x120806)
  const part = (g, color, x, y, z) => {
    g = g.index ? g.toNonIndexed() : g; g.translate(x, y, z); g.deleteAttribute('uv')
    const n = g.attributes.position.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) color.toArray(c, i * 3)
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g
  }
  const flag = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 3, 0, 0, 1.5, -4.6, 0, 3, 0, 0, 0, 0, 0, 1.5, -4.6], 3)); flag.computeVertexNormals()
  return mergeGeometries([
    part(new THREE.BoxGeometry(6, 3.6, 8.6), deep, 0, 4, 0), part(new THREE.BoxGeometry(6.4, 1.3, 9), orange, 0, 6.6, 0),
    part(new THREE.BoxGeometry(4, 1.6, 0.3), ink, 0, 4.2, 4.4),
    ...[-1, 1].flatMap(x => [-3, 0, 3].map(z => part(new THREE.CylinderGeometry(1.5, 1.5, 1.2, 12).rotateZ(Math.PI / 2), ink, x * 3.2, 1.6, z))),
    part(new THREE.BoxGeometry(0.4, 8, 0.4), ink, -2.4, 9, -3.8), part(flag, orange, -2.4, 10, -3.8),
  ])
}

export const buildSandbox = () => async ({ renderer, env, stage }) => {
  const map = await (await file(`${import.meta.env.BASE_URL}data/neighbourhood.json`)).json(), turn = turns()
  const scene = new THREE.Scene(); scene.environment = env; scene.environmentIntensity = 0.9
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -2000, 4000)
  const [W, H] = map.size, cx = 258, cy = 262
  const P = ([x, y], h = 0) => new THREE.Vector3(x - cx, h, y - cy)
  const light = sun(scene, { power: 2.7, pos: [-260, 330, -170], area: 330, map: 4096, radius: 2, bias: -0.0006 })
  light.shadow.camera.far = 1100; light.shadow.normalBias = 0.6

  const paper = new THREE.Color('#ffffff'), stone = new THREE.Color('#e8e4da'), ink = new THREE.Color('#120806')
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), new THREE.ShadowMaterial({ opacity: 0.25, color: 0x3a2a18 }))
  ground.rotation.x = -Math.PI / 2; ground.position.y = 0.3; ground.receiveShadow = true; ground.renderOrder = 2; scene.add(ground)

  /* flat shapes */
  const shape = pts => new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x - cx, -(y - cy))))
  const flat = (polys, color, y) => {
    const m = new THREE.Mesh(new THREE.ShapeGeometry(polys.map(shape)), new THREE.MeshBasicMaterial({ color, transparent: true }))
    m.rotation.x = -Math.PI / 2; m.position.y = y; scene.add(m); return m
  }
  const site = flat([map.boundary], '#efe9db', 0.05)
  const greens = flat(map.greens.filter(g => g.length > 3), '#a8c98f', 0.12)
  for (const m of [site, greens]) m.material.toneMapped = false
  const lines = (sets, color, y, opacity) => {
    const v = []
    for (const l of sets) for (let i = 1; i < l.length; i++) v.push(...P(l[i - 1], y).toArray(), ...P(l[i], y).toArray())
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3))
    const m = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color, transparent: true, opacity })); scene.add(m); return m
  }
  const kerbs = lines(map.kerbs, ink, 0.4, 0.25), walls = lines([...map.walls, [...map.boundary, map.boundary[0]]], ink, 0.45, 0.6)

  await turn()

  /* buildings: all the roofs, and all the walls */
  const wall = new THREE.MeshStandardMaterial({ color: 0xfbf7ee, roughness: 0.9 }), roof = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 })
  const roofFlat = { value: 0 }
  for (const m of [wall, roof]) m.onBeforeCompile = sh => {
    sh.uniforms.uInk = roofFlat
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uInk;')
      .replace('#include <opaque_fragment>', 'outgoingLight = mix(outgoingLight, vec3(0.0062, 0.0024, 0.0018), uInk);\n#include <opaque_fragment>')
  }
  const parts = [[], []]
  for (const [poly, h] of [...map.buildings.map(b => [b.poly, b.floors * 3]), ...map.decor.map(d => [d, 9])]) {
    const g = new THREE.ExtrudeGeometry(shape(poly), { depth: h, bevelEnabled: false })
    for (const { start, count, materialIndex } of g.groups) {
      const part = new THREE.BufferGeometry(); for (const k of ['position', 'normal']) part.setAttribute(k, new THREE.BufferAttribute(g.attributes[k].array.slice(start * 3, (start + count) * 3), 3))
      parts[materialIndex].push(part)
    }
    await turn()
  }
  const blocks = new THREE.Mesh(mergeGeometries(parts.map(p => mergeGeometries(p)), true), [roof, wall])
  blocks.rotation.x = -Math.PI / 2; blocks.castShadow = blocks.receiveShadow = true; scene.add(blocks); await turn()

  /* routes: shortest paths from each gate to every building */
  const near = {}
  for (const [a, b] of map.edges) {
    const d = Math.hypot(map.nodes[a][0] - map.nodes[b][0], map.nodes[a][1] - map.nodes[b][1])
    ;(near[a] ??= []).push([b, d]); (near[b] ??= []).push([a, d])
  }
  function route(from, to) {
    const dist = { [from]: 0 }, prev = {}, open = new Set([from])
    while (open.size) {
      let u = null; for (const k of open) if (u === null || dist[k] < dist[u]) u = k
      open.delete(u); if (u === to) break
      for (const [v, d] of near[u] ?? []) if (!(v in dist) || dist[u] + d < dist[v]) { dist[v] = dist[u] + d; prev[v] = u; open.add(v) }
    }
    if (!(to in dist)) return null
    const path = [to]; while (path[0] !== from) path.unshift(prev[path[0]])
    return path.map(k => P(map.nodes[k]))
  }
  const jobs = []
  for (const g of map.gates) for (const b of map.buildings) { const r = route(g.node, b.node); if (r?.length > 1) jobs.push({ r, len: r.reduce((s, p, i) => s + (i ? p.distanceTo(r[i - 1]) : 0), 0) }); await turn() }
  jobs.sort((a, b) => a.len - b.len)
  const short = jobs.filter(j => j.len > 40 && j.len < 260)
  const orange = new THREE.MeshBasicMaterial({ color: 0xff4a1c, toneMapped: false })
  const fleet = new THREE.InstancedMesh(robotShape(), new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, side: THREE.DoubleSide }), N_ROBOTS)
  fleet.castShadow = true; fleet.frustumCulled = false; scene.add(fleet)
  const spot = new THREE.Object3D()
  const robots = Array.from({ length: N_ROBOTS }, (_, i) => ({ job: short[(i * 37) % short.length], d: (i * 53) % 90, back: false, wait: 0, turn: null }))
  const gates = map.gates.map(g => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(9, 9, 1.4, 40), orange); m.position.copy(P(g.at, 0.8)); m.receiveShadow = true; scene.add(m); return m
  })
  const here = new THREE.Vector3(), ahead = new THREE.Vector3()
  function along(r, d, to) {
    for (let i = 1; i < r.length; i++) { const L = r[i].distanceTo(r[i - 1]); if (d <= L) { ahead.subVectors(r[i], r[i - 1]); return to.lerpVectors(r[i - 1], r[i], d / L) } d -= L }
    return to.copy(r.at(-1))
  }

  const hand = turntable({ yaw: 0.005, pitch: 0.003, maxPitch: 0.3, home: true })
  const right = new THREE.Vector3(), up = new THREE.Vector3(), dir = new THREE.Vector3(), v = new THREE.Vector3()
  const hull = map.boundary.flatMap(p => [P(p), P(p, 40)])
  const rim = map.boundary.flatMap(([x, y], i, all) => { const [a, b] = all[(i + 1) % all.length], n = Math.ceil(Math.hypot(a - x, b - y) / 12); return Array.from({ length: n }, (_, j) => [lerp(x, a, j / n), lerp(y, b, j / n)]) }).flatMap(p => [P(p), P(p, 40)])
  const door = gates.map(g => g.position).reduce((a, b) => (b.x - b.z > a.x - a.z ? b : a)) // the gate on the right, where the robot from the index drives in
  let night = -1, scale = 0
  const aside = [{ x: 0, up: 0 }, { x: 0, up: 0 }] // how far the model, and the plan, make way for the words, in px

  /** Fits the neighbourhood into the free part of the screen, at `p` of the way from the model to the plan. Returns how far up the camera has climbed, and the metres in one px. */
  function aim(st, p, yaw = 0, pitch = 0) {
    const top = easeIO(span(p, 0.5, 0.78)), r = 900
    const el = clamp(lerp(0.62 + pitch, Math.PI / 2, top), 0.25, Math.PI / 2), az = lerp(-0.62 + p * 0.5 + yaw, 0, top)
    camera.position.set(Math.sin(az) * Math.cos(el) * r, Math.sin(el) * r, Math.cos(az) * Math.cos(el) * r)
    camera.up.set(-Math.sin(az), 0, -Math.cos(az)); if (el < 1.5) camera.up.set(0, 1, 0)
    camera.lookAt(0, 0, 0); camera.updateMatrixWorld()
    camera.matrixWorld.extractBasis(right, up, dir)
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9
    for (const c of hull) { v.copy(c); const x = v.dot(right), y = v.dot(up); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y) }
    const pad = st.portrait ? { x: 14, t: lerp(100, Math.min(142, st.h * 0.2), top), b: st.h - st.floor + 10 } : { x: st.w * 0.08, t: lerp(st.h * 0.15, 78, top), b: lerp(st.h * 0.17 + aside[0].up, 28 + aside[1].up, top) }
    const w = st.w - pad.x * 2, h = st.h - pad.t - pad.b, k = Math.max((x1 - x0) / w, (y1 - y0) / h), x = st.portrait ? 0 : lerp(st.w * -0.035 + aside[0].x, st.w * 0.02 + aside[1].x, top)
    camera.left = (x0 + x1) / 2 - (st.w / 2 + x) * k; camera.right = camera.left + st.w * k
    camera.top = (y0 + y1) / 2 + (pad.t + h / 2) * k; camera.bottom = camera.top - st.h * k
    return { top, k }
  }

  /** The words stand in the two lower corners, and the scale of the plan in the upper right one. The model moves to the side until it is clear of them, and gets smaller if there is not enough room. */
  function makeWay(st) {
    const cap = stage.section.querySelector('.cap'), left = cap.querySelector('.cap-l'), notes = cap.querySelectorAll('.note'), key = stage.section.querySelector('.plan-key')
    aside.forEach((a, i) => {
      a.x = a.up = 0
      if (st.portrait) return
      const l = { x: cap.offsetLeft + left.offsetLeft + left.offsetWidth + 18, y: cap.offsetTop + left.offsetTop - 12 }, r = { x: cap.offsetLeft + notes[i].offsetLeft - 18, y: cap.offsetTop + notes[i].offsetTop - 12 }
      for (let n = 0; n < 12; n++) {
        const { k } = aim(st, i ? 1 : 0.06)
        let from = -1e9, to = 1e9
        const top = { x: key.offsetLeft + key.offsetWidth - 100 / k - 18, y: i ? key.offsetTop + key.offsetHeight + 12 : -1e9 }
        for (const c of rim) {
          const x = (v.copy(c).dot(right) - camera.left) / k, y = (camera.top - v.dot(up)) / k
          from = Math.max(from, (y > l.y ? l.x : 12) - x)
          if (y > r.y) to = Math.min(to, r.x - x)
          if (y < top.y) to = Math.min(to, top.x - x)
        }
        if (from <= to) { a.x = clamp(0, from, to); return }
        a.up += st.h * 0.03
      }
    })
  }

  // Handed over to the graphics card one by one. Left to the first picture, all of it would go at once, in the middle of the way there.
  await bring(renderer, scene, camera, scene, turn)
  for (const o of [...scene.children]) if (o.material) { await rehearse(renderer, scene, o); await turn() }

  return {
    scene, camera, resize: makeWay,
    update(st) {
      const p = st.p, s = hand.step(st), { top, k } = aim(st, p, s.yaw, s.pitch), draw = ease(span(p, 0.66, 0.84))
      // While the section comes up, the picture opens out from that gate; at rest it stands as it always did.
      const close = calm ? 1 : 1 + 1.7 * (1 - ease(st.enter)), gx = door.dot(right), gy = door.dot(up)
      if (close > 1) { camera.left = gx + (camera.left - gx) / close; camera.right = gx + (camera.right - gx) / close; camera.top = gy + (camera.top - gy) / close; camera.bottom = gy + (camera.bottom - gy) / close }
      camera.updateProjectionMatrix()

      // ink replaces light: buildings go black, colour drains out of the ground
      roofFlat.value = draw; light.shadow.autoUpdate = draw < 1 // on the plan there are none
      ground.material.opacity = 0.25 * (1 - draw)
      site.material.opacity = greens.material.opacity = 1 - draw
      kerbs.material.opacity = lerp(0.25, 0.5, draw)
      const on = Math.round(draw * 100)
      if (on !== night) stage.section.style.setProperty('--draw', draw.toFixed(2))
      if (on !== night || Math.abs(k - scale) > 1e-3) stage.section.style.setProperty('--m100', (100 / k).toFixed(1) + 'px')
      night = on; scale = k

      robots.forEach((b, i) => {
        if (b.wait > 0) b.wait -= st.dt
        else {
          b.d += st.dt * 26
          if (b.d >= b.job.len) { b.d = 0; b.wait = 0.8; b.back = !b.back; if (!b.back) b.job = short[Math.floor(Math.random() * short.length)]; else b.wait = 0.5 }
        }
        along(b.job.r, b.back ? b.job.len - b.d : b.d, here)
        // round the corner rather than on the spot
        const goal = Math.atan2(ahead.x, ahead.z) + (b.back ? Math.PI : 0), off = Math.atan2(Math.sin(goal - (b.turn ?? goal)), Math.cos(goal - (b.turn ?? goal)))
        b.turn = (b.turn ?? goal) + off * (1 - Math.exp(-7 * st.dt))
        spot.position.copy(here); spot.rotation.y = b.turn; spot.updateMatrix(); fleet.setMatrixAt(i, spot.matrix)
      })
      fleet.instanceMatrix.needsUpdate = true
    },
  }
}
