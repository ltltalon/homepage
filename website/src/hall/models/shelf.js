// What a model-maker has on the shelf. All eight models in the exhibition are made of this and of nothing else, so that they look like the work of one hand.
// Sizes are those of the room: 1 unit = 10 cm of the model as it stands there. At a stop one unit is about 20 px, so what is thinner than 0.05 cannot be seen.
import * as THREE from 'three'
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { model } from '../../gl/engine.js'
import { picture } from '../../gl/picture.js'
import { keeper } from '../../lib/keep.js'

/* ---------- materials ---------- */

/** `pattern`: drawn below, `scale`: how often it repeats per unit. `accent` stands for the colour of the project. */
const STUFF = {
  card: { color: '#efebe2', roughness: 0.94, pattern: 'fibre', scale: 0.5 }, //      museum board: walls, slabs, whatever is new
  grey: { color: '#b3afa6', roughness: 0.96, pattern: 'pulp', scale: 0.35 }, //      grey board: the city around it, what was there before
  bass: { color: '#dcbd8f', roughness: 0.78, pattern: 'grain', scale: 0.11 }, //     basswood: floors, façades, stairs
  ply: { color: '#d2ae78', roughness: 0.7, pattern: 'veneer', scale: 1 }, //         the edge of birch plywood, layer by layer: the board under every model
  walnut: { color: '#644737', roughness: 0.7, pattern: 'grain', scale: 0.11 }, //    one darker wood, where two have to be told apart
  moss: { color: '#7d8f58', roughness: 1, pattern: 'flock', scale: 0.4 }, //         lawns and planting
  soil: { color: '#8b6a50', roughness: 1, pattern: 'pulp', scale: 0.5 }, //          cork: earth where it is cut
  ink: { color: '#1a1411', roughness: 0.88, pattern: 'fibre', scale: 0.5 }, //       black card: cut faces, rails, thin lines
  metal: { color: '#a3a5a6', roughness: 0.34, metalness: 0.85 }, //                  pins, columns, rails that should shine
  clear: { color: '#dfeef0', roughness: 0.06, transparent: true, opacity: 0.26, depthWrite: false, side: THREE.DoubleSide }, // acrylic
  water: { color: '#33505a', roughness: 0.05, transparent: true, opacity: 0.9 }, //  cast resin
  accent: { color: null, roughness: 0.9, pattern: 'fibre', scale: 0.5 },
}

const made = new Map(), once = (key, make) => { if (!made.has(key)) made.set(key, make()); return made.get(key) }
const dice = seed => (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * (seed / 2147483647) }

/** Each pattern is a small picture that is multiplied over the colour. They are drawn here, so nothing has to be downloaded. */
const DRAW = {
  fibre: (x, w) => speckle(x, w, 5, 247, 8),
  pulp: (x, w) => { speckle(x, w, 7, 238, 16); const r = dice(9); for (let i = 0; i < 420; i++) { x.fillStyle = `rgba(${r() > 0.5 ? '70,60,50' : '255,252,245'},${r(0.05, 0.28)})`; x.fillRect(r(0, w), r(0, w), r(1, 4), r(1, 2)) } },
  flock: (x, w) => { speckle(x, w, 11, 214, 40); const r = dice(4); for (let i = 0; i < 90; i++) for (const [dx, dy] of WRAP) { x.fillStyle = `rgba(${r() > 0.5 ? '60,70,30' : '250,250,190'},0.028)`; x.beginPath(); x.arc(r(0, w) + dx * w, r(0, w) + dy * w, r(8, 40), 0, 7); x.fill() } },
  grain: (x, w) => {
    const r = dice(3); x.fillStyle = '#fbf8f3'; x.fillRect(0, 0, w, w)
    for (let i = 0; i < 230; i++) {
      const y = r(0, w), a = r(0.5, 4), k = Math.ceil(r(0, 2)), p = r(0, 6.28), dark = r()
      x.strokeStyle = `rgba(${r(110, 150) | 0},${r(74, 100) | 0},${r(36, 60) | 0},${0.03 + dark * dark * 0.1})`; x.lineWidth = 0.5 + r() * r() * 4
      for (const dy of [-w, 0, w]) { x.beginPath(); for (let u = 0; u <= w; u += 16) x.lineTo(u, y + dy + Math.sin(u / w * 6.2832 * k + p) * a); x.stroke() }
    }
  },
  veneer: (x, w) => { const r = dice(8); for (let i = 0; i < 9; i++) { x.fillStyle = i % 2 ? '#d6bb95' : '#fffaf0'; x.fillRect(0, i * w / 9, w, w / 9 + 1) } for (let i = 0; i < 700; i++) { x.fillStyle = `rgba(90,60,30,${r(0.02, 0.1)})`; x.fillRect(r(0, w), r(0, w), r(2, 26), 1) } },
}
const WRAP = [-1, 0, 1].flatMap(a => [-1, 0, 1].map(b => [a, b]))
function speckle(x, w, seed, from, by) {
  const r = dice(seed), d = x.createImageData(w, w), p = d.data
  for (let i = 0; i < p.length; i += 4) { const v = from + r() * by; p[i] = v; p[i + 1] = v - 0.6; p[i + 2] = v - 1.8; p[i + 3] = 255 }
  x.putImageData(d, 0, 0)
}
const pattern = name => once('pattern ' + name, () => {
  const cv = document.createElement('canvas'), w = cv.width = cv.height = name === 'grain' ? 512 : 256
  DRAW[name](cv.getContext('2d'), w)
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8
  return t
})

/**
 * One of the materials above, or 'accent', which needs a `color`. `ao`: a picture of how open every point lies, in the first uv of the mesh; it may also be in the vertex colours.
 * The patterns need no uv: they lie flat on every face, by its place in the model. The grain of wood runs along the longer way of the board, x or, with `along: 'z'`, z.
 */
export function stuff(name, { color, ao = null, shaded = false, along = 'x', ...more } = {}) {
  const { pattern: drawn, scale, ...is } = STUFF[name]
  return once(['stuff', name, color, ao?.uuid, shaded, along, JSON.stringify(more)].join(), () => {
    const m = new THREE.MeshStandardMaterial({ ...is, ...more, color: color ?? is.color ?? '#ffffff', vertexColors: shaded, aoMap: ao })
    if (!drawn && !ao) return m
    if (drawn) m.defines = { ...m.defines, PATTERN: '' }
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, { uPattern: { value: drawn ? pattern(drawn) : null }, uScale: { value: scale ?? 1 } })
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt, vFace;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = position; vFace = normal;')
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt, vFace; uniform sampler2D uPattern; uniform float uScale;')
        .replace('#include <color_fragment>', `#include <color_fragment>
        #ifdef PATTERN
        { // the face decides which two of the three directions count; the slopes are taken before that, or every edge would show a line
          vec3 n = abs(vFace), dx = dFdx(vAt) * uScale, dy = dFdy(vAt) * uScale, p = vAt * uScale; vec2 at, ax, ay;
          if (n.y > n.x && n.y > n.z) { at = p.xz; ax = dx.xz; ay = dy.xz; ${along === 'z' ? 'at = at.yx; ax = ax.yx; ay = ay.yx;' : ''} } else if (n.x > n.z) { at = p.zy; ax = dx.zy; ay = dy.zy; } else { at = p.xy; ax = dx.xy; ay = dy.xy; }
          diffuseColor.rgb *= textureGrad(uPattern, at, ax, ay).rgb;
        }
        #endif
        #ifdef USE_AOMAP
        diffuseColor.rgb *= pow(texture2D(aoMap, vAoMapUv).r, 0.55); // the lamp's shadow is too coarse for corners this small
        #endif`)
    }
    m.customProgramCacheKey = () => `shelf ${along} ${!!drawn}`
    return m
  })
}

/* ---------- models from a file ---------- */

export const meshes = o => { const all = []; o.traverse(x => { if (x.isMesh) all.push(x) }); return all }

/** Positions come packed into 16 bits, and the node scales them back. The patterns need them at their real size. */
function unpack(o) {
  const k = o.scale.x
  if (k === 1 && !o.geometry.attributes.position.normalized) return
  const p = o.geometry.attributes.position, a = new Float32Array(p.count * 3)
  for (let i = 0; i < p.count; i++) { a[i * 3] = p.getX(i) * k; a[i * 3 + 1] = p.getY(i) * k; a[i * 3 + 2] = p.getZ(i) * k }
  o.geometry = o.geometry.clone(); o.geometry.setAttribute('position', new THREE.BufferAttribute(a, 3)); o.scale.setScalar(1)
  o.geometry.computeBoundingBox(); o.geometry.computeBoundingSphere()
}

/**
 * Gives everything in a loaded model the material its name asks for: 'card', 'grey', 'bass', 'moss' … as above. 'card.x' is card too; what comes after the dot only keeps the two apart.
 * A mesh with vertex colours is shaded by them. `ao`: a picture for all of it, in the first uv. `room`: the room it stands in, for 'accent'. `also`: { name: material } for whatever else there is.
 */
async function make(scene, { room, turn, ao = null, also = {} }) {
  for (const o of meshes(scene)) {
    unpack(o)
    const full = o.material.name, name = full.split('.')[0], shaded = !!o.geometry.attributes.color
    o.material = also[full] ?? also[name] ?? stuff(STUFF[name] ? name : 'card', { ao: o.geometry.attributes.uv ? ao : null, shaded, ...(name === 'accent' && { color: room.c }) })
    if (!STUFF[name] && !also[full] && !also[name]) console.warn('[hall]', room.id, 'has no material for', full)
    o.castShadow = !o.material.transparent; o.receiveShadow = true
    await turn()
  }
}

/**
 * A model in two versions: `hall/<name>-far.glb` at once, and `hall/<name>.glb` when the camera is about to arrive.
 * Both have the same moving parts, under the same names; `part(name)` always gives the one that is showing.
 * `ctx`: what the scene gives to every model. `dress(scene, fine)`: called for either long before it shows, for whatever has to be done to it. Return { ao, also } for `make`, if needed, and `take`, for what has to happen at the moment it takes over.
 * `detail(more)`: brings the finer one, and shows it when all of it is on the graphics card. `more` makes what is going to change together with it, as one object: that goes there as well, and is what comes back.
 */
export async function pair(name, { room, turn, bring }, dress) {
  const object = new THREE.Group(); let now = null, parts = {}
  async function show(file, fine, more) {
    const { scene } = await model('hall/' + file), next = scene.clone(); let made
    await turn(); const { take, ...look } = await dress?.(next, fine) ?? {}
    await make(next, { room, turn, ...look })
    if (now) { // the finer one takes over in the middle of whatever is moving
      await bring(next); made = await more?.(); if (made) await bring(made)
      const was = parts; parts = {}
      next.traverse(o => { const old = o.name && now.getObjectByName(o.name); if (old && !old.isMesh) { o.position.copy(old.position); o.quaternion.copy(old.quaternion); o.visible = old.visible } })
      object.remove(now); Object.keys(was).forEach(k => delete was[k])
    }
    take?.(); object.add(now = next)
    return made
  }
  await show(name + '-far', false)
  const detail = more => { shade(name).catch(() => {}); return show(name, true, more) } // its picture sets out together with the model, not after it
  return { object, part: n => (parts[n] ??= now.getObjectByName(n)), detail }
}

const keep = keeper()
/** The picture that belongs to a model, `hall/<name>.webp`: how open every point lies. */
export const shade = name => keep(name, () => picture(`models/hall/${name}.webp`, { srgb: false, flip: false, anisotropy: 4 }))

/* ---------- what stands around ---------- */

/** The board under every model: birch plywood, 30 × 18, as thick as `BOARD`. Its top is at y = BOARD, and the model stands on that. */
export const BOARD = 0.9
export function board(w = 30, d = 18) {
  const g = new THREE.BoxGeometry(w, BOARD, d).translate(0, BOARD / 2, 0), i = g.index.array
  g.setIndex([...i.slice(0, 12), ...i.slice(24), ...i.slice(12, 24)]); g.clearGroups(); g.addGroup(0, 24, 0); g.addGroup(24, 12, 1) // the four edges, then top and bottom: drawn in two goes instead of six
  const m = new THREE.Mesh(g, [stuff('ply'), stuff('bass')]) // one layer of veneer is a ninth of a unit
  m.castShadow = m.receiveShadow = true
  return m
}

const v = new THREE.Vector3(), c = new THREE.Color(), up = new THREE.Vector3(0, 1, 0), holder = new THREE.Object3D()
const wobble = (x, y, z, s) => Math.sin(x * 2.1 + s) * Math.sin(y * 2.7 + s * 1.7) * Math.sin(z * 2.3 + s * 2.3)
/** A tuft of lichen on a pin, one unit high: 1,300 triangles, or 500. */
function tree(seed, fine) {
  const ball = new THREE.IcosahedronGeometry(1, fine ? 7 : 4); ball.deleteAttribute('uv'); ball.deleteAttribute('normal')
  const g = mergeVertices(ball), p = g.attributes.position, shade = new Float32Array(p.count * 3)
  for (let i = 0; i < p.count; i++) {
    const n = v.fromBufferAttribute(p, i).normalize(), big = wobble(n.x * 1.7, n.y * 1.7, n.z * 1.7, seed) * 0.34, mid = wobble(n.x * 4.4, n.y * 4.4, n.z * 4.4, seed * 2.1) * 0.24, small = wobble(n.x * 9.5, n.y * 9.5, n.z * 9.5, seed * 3.7) * 0.15
    const k = THREE.MathUtils.clamp(0.62 + 0.3 * n.y + mid * 0.7 + small * 1.9, 0.2, 1.15), r = 0.33 * (1 + big + mid + small)
    shade.set([k, k, k * 0.94], i * 3) // hollows are dark, and so is the underside
    p.setXYZ(i, n.x * r, n.y * r * (n.y < 0 ? 0.72 : 0.98) + 0.63, n.z * r)
  }
  g.setAttribute('color', new THREE.BufferAttribute(shade, 3)); g.computeVertexNormals()
  const pin = new THREE.CylinderGeometry(0.018, 0.026, 0.46, 6, 1, true).translate(0, 0.23, 0); pin.deleteAttribute('uv'); pin.setAttribute('color', new THREE.BufferAttribute(new Float32Array(pin.attributes.position.count * 3).fill(0.2), 3))
  return mergeGeometries([g, pin])
}
const SHAPES = [1, 2.4, 4.1], shape = (seed, fine) => once('tree ' + seed + fine, () => tree(seed, fine))
/** Trees, in three shapes, as three meshes. `list`: [x, y, z, height] of each. `color`: one tone or several, taken in turn. `fine`: for the version seen from nearby; the same list and seed give the same trees. */
export function trees(list, { color = ['#8a9a5b', '#7a8c4f', '#99a466', '#6d8049'], seed = 1, wide = 1, fine = false } = {}) {
  const r = dice(seed * 977), tones = [color].flat(), shapes = SHAPES.map(s => shape(s, fine)), group = new THREE.Group()
  shapes.forEach((g, k) => {
    const mine = list.filter((_, i) => i % 3 === k); if (!mine.length) return
    const m = new THREE.InstancedMesh(g, stuff('moss', { color: '#ffffff', shaded: true }), mine.length)
    mine.forEach(([x, y, z, h], i) => {
      holder.position.set(x, y, z); holder.quaternion.setFromAxisAngle(up, r(0, 6.28)); holder.scale.set(h * wide * r(0.85, 1.15), h, h * wide * r(0.85, 1.15)); holder.updateMatrix()
      m.setMatrixAt(i, holder.matrix); m.setColorAt(i, c.set(tones[Math.floor(r(0, tones.length))]))
    })
    m.castShadow = m.receiveShadow = true; m.computeBoundingSphere(); group.add(m)
  })
  return group
}

/** People, cut from card: `list`: [x, y, z, facing in degrees] of each, `h`: how tall. They are far too small for faces. The mesh that comes back can be moved with `setMatrixAt`. */
export function folk(list, { h = 0.34, color = '#1a1411' } = {}) {
  const g = once('person', () => {
    const body = new THREE.LatheGeometry([[0, 0], [0.09, 0], [0.12, 0.3], [0.155, 0.62], [0.13, 0.74], [0.05, 0.79], [0, 0.79]].map(p => new THREE.Vector2(...p)), 10).scale(1, 1, 0.62), head = new THREE.SphereGeometry(0.095, 10, 8).translate(0, 0.905, 0)
    for (const x of [body, head]) x.deleteAttribute('uv')
    return mergeGeometries([body, head])
  })
  const m = new THREE.InstancedMesh(g, stuff('card', { color: '#ffffff' }), list.length), tones = [color].flat()
  list.forEach(([x, y, z, turn = 0], i) => { holder.position.set(x, y, z); holder.quaternion.setFromAxisAngle(up, turn * Math.PI / 180); holder.scale.setScalar(h); holder.updateMatrix(); m.setMatrixAt(i, holder.matrix); m.setColorAt(i, c.set(tones[i % tones.length])) })
  m.castShadow = true; m.frustumCulled = false
  return m
}

/** Fills the shelf ahead: every pattern, and the trees for both versions. All rooms need them, and each takes a while to draw. `turn`: see gl/turns.js. */
export async function stock(turn) {
  for (const name in DRAW) { pattern(name); await turn() }
  for (const fine of [false, true]) for (const seed of SHAPES) { shape(seed, fine); await turn() }
}
