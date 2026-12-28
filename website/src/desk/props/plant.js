// The only living thing in the room: a bird-of-paradise plant, tall, in the corner on the right. The young leaves stand upright in the middle and the old ones lean out.
// They sway when somebody rushes past, or when one of them is touched; every leaf has its own weight, so none moves with the next. Light comes through them from behind.
import * as THREE from 'three'
import { clamp } from '../../gl/engine.js'
import { dice, extent, feel, mesh, part, peg, sees, set, shaded, spring, spun, ware, whole } from '../craft.js'
import { leaf } from './plant/leaf.js'

const EARTH = 1.86 // height of the soil
/**
 * As in leaf.js, from the middle outwards. The walls are close on the right and behind, so the crown opens towards the room and its light.
 * The broad leaves begin above the suitcase: what stands behind the menu when one looks at that is nothing but stalks.
 */
const LEAVES = [
  { way: 60, lean: 1, arch: 9, stalk: 7.7, blade: 4.1, wide: 1.5, rolled: 1, twist: 30 },
  { way: 284, lean: 3, arch: 58, stalk: 7.3, blade: 4.8, wide: 2.35, twist: -68 },
  { way: 76, lean: 2, arch: 36, stalk: 7.2, blade: 4.5, wide: 2.2, twist: 58 },
  { way: 318, lean: 5, arch: 72, stalk: 7.0, blade: 4.7, wide: 2.3, twist: -34 },
  { way: 244, lean: 6, arch: 62, stalk: 7.0, blade: 4.4, wide: 2.15, twist: -40 },
  { way: 28, lean: 5, arch: 52, stalk: 7.0, blade: 4.3, wide: 2.1, twist: 26 },
  { way: 104, lean: 8, arch: 62, stalk: 2.5, blade: 3.3, wide: 1.75, twist: 62, old: 0.35 },
  { way: 262, lean: 18, arch: 112, stalk: 2.3, blade: 3.4, wide: 1.65, twist: -24, old: 0.8 },
]

/** Leaf green: dark and glossy above, pale and dull below, with veins that run from the rib to the rim, and lit from within where the sun stands behind it. */
function green() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.5 })
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vLeaf;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLeaf = uv;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vLeaf; vec3 through;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        bool blade = vLeaf.x > -1.0; float v = abs(vLeaf.y), q = vLeaf.x * 84.0, wide = fwidth(q), rib = 1.0 - smoothstep(0.0, 0.055, v), groove = blade ? cos(q * 6.2832) * (1.0 - smoothstep(0.25, 0.6, wide)) * (1.0 - rib) : 0.0;
        if (blade) {
          diffuseColor.rgb *= 1.0 + groove * 0.035;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.5, 0.2), rib * 0.55);
          if (!gl_FrontFacing) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1))) * vec3(1.05, 1.12, 0.94), 0.45) * 1.55;
        }
        through = blade ? diffuseColor.rgb * vec3(1.15, 1.5, 0.5) * (gl_FrontFacing ? 1.0 : 0.7) : vec3(0.0);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = blade ? (gl_FrontFacing ? 0.42 : 0.78) : 0.6;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif (blade) { vec3 px = dFdx(vViewPosition), py = dFdy(vViewPosition); float hx = dFdx(q), hy = dFdy(q); vec3 up = (cross(py, normal) * hx + cross(normal, px) * hy); float l = length(up); if (l > 1e-9) normal = normalize(normal + up / l * sin(q * 6.2832) * 0.07 * (1.0 - smoothstep(0.25, 0.6, wide)) * (1.0 - rib)); }')
      .replace('#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>
        void RE_Direct_Leaf(const in IncidentLight light, const in vec3 pos, const in vec3 nor, const in vec3 view, const in vec3 coat, const in PhysicalMaterial material, inout ReflectedLight sum) {
          RE_Direct_Physical(light, pos, nor, view, coat, material, sum);
          sum.directDiffuse += max(0.0, -dot(nor, light.direction)) * light.color * through * RECIPROCAL_PI;
        }
        #undef RE_Direct
        #define RE_Direct RE_Direct_Leaf`)
  }
  m.customProgramCacheKey = () => 'leaf'
  return m
}

export default async ({ renderer, calm, place }) => {
  const roll = dice(29), data = LEAVES.map((l, i) => { const a = l.way * Math.PI / 180, r = 0.05 + i * 0.04; return leaf({ ...l, foot: [Math.sin(a) * r, EARTH - 0.1, Math.cos(a) * r], seed: 11 + i * 7 }) })

  /* ---------- the pot ---------- */
  const grey = { color: 0xcdc8bb, rough: 0.92 }, pot = [
    part(spun([[0, 0.12], [0.66, 0.12], [0.7, 0.15], [0.86, 1.0], [0.985, 1.98], [0.985, 2.02], [0.96, 2.05], [0.9, 2.05], [0.88, 2.02], [0.86, 1.7]], 48), grey),
    part(spun([[0, 0], [0.86, 0], [0.92, 0.04], [0.95, 0.14], [0.93, 0.15], [0.88, 0.06], [0, 0.06]], 40), { ...grey, color: 0xbdb8aa }),
    part(spun([[0.88, EARTH - 0.03], [0.6, EARTH + 0.02], [0.25, EARTH + 0.07], [0, EARTH + 0.09]], 26), { color: 0x43352a, rough: 1 }),
    ...Array.from({ length: 46 }, () => { const a = roll(0, 6.28), r = Math.sqrt(roll(0.12, 0.7)), k = roll(0.035, 0.075); return part(new THREE.IcosahedronGeometry(k, 0), { color: [0x6b5a49, 0x8a7a66, 0x54453a, 0xa09280][Math.floor(roll(0, 4))], rough: 1, turn: [roll(0, 90), roll(0, 90), 0], scale: [1, 0.7, 1], at: [Math.cos(a) * r, EARTH + 0.05 - r * 0.06, Math.sin(a) * r] }) }),
    // the dry sheaths the stalks grow out of
    ...data.slice(3).map((d, i) => part(peg(0.17, 0.5 - i * 0.05, 9, 0.05), { color: 0x9a8258, rough: 0.95, turn: [roll(-6, 6), roll(0, 90), roll(-6, 6)], at: [d.joints[0].x, EARTH - 0.05, d.joints[0].z] })),
  ]

  /* ---------- the leaves, all in one skin ---------- */
  const g = new THREE.BufferGeometry(), sum = k => data.flatMap(d => d[k]), index = []
  let base = 0; for (const d of data) { for (const i of d.index) index.push(i + base); base += d.pos.length / 3 }
  g.setAttribute('position', new THREE.Float32BufferAttribute(sum('pos'), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(sum('uv'), 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(sum('col'), 3)); g.setIndex(index); g.computeVertexNormals()
  const bones = [], joints = data.map(d => d.joints.reduce((chain, p, k) => { const b = new THREE.Bone(); b.position.copy(p); if (k) { b.position.sub(d.joints[k - 1]); chain[k - 1].add(b) } chain.push(b); bones.push(b); return chain }, []))
  const skin = data.flatMap((d, l) => d.skin.map((k, i) => (i % 4 < 2 ? l * 4 + k : 0)))
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skin, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sum('weight'), 4))
  await shaded(renderer, [...pot, g], { walls: [[[0, 0, 0], [0, 1, 0], 14], [[0, 7, -1.9], [0, 0, 1], 16], [[2.1, 7, 0], [-1, 0, 0], 16]], dark: 0.36 })

  const leaves = new THREE.SkinnedMesh(g, green()), object = new THREE.Group(), body = mesh(whole(pot), ware())
  for (const c of joints) leaves.add(c[0])
  leaves.updateMatrixWorld(true); leaves.bind(new THREE.Skeleton(bones)); leaves.castShadow = leaves.receiveShadow = true
  g.computeBoundingSphere(); leaves.boundingSphere = g.boundingSphere.clone(); leaves.boundingSphere.radius += 1.2
  object.add(body, leaves)

  /* ---------- how it moves ---------- */
  // every leaf leans on two springs, forward and sideways, and its blade comes after on two more
  const sway = data.map((d, i) => { const heavy = LEAVES[i].stalk / 7.6, f = 1.15 - heavy * 0.5 + roll(-0.05, 0.05); return { x: spring(f, 0.085), z: spring(f * 1.07, 0.085), fx: spring(f * 2.3, 0.13), fz: spring(f * 2.15, 0.13), wait: 0, px: 0, pz: 0, phase: roll(0, 6.28) } })
  const q = new THREE.Quaternion(), axis = new THREE.Vector3(), way = new THREE.Vector3()
  const lean = (bone, x, z) => { const a = Math.hypot(x, z); if (a < 1e-6) bone.quaternion.identity(); else bone.quaternion.copy(q.setFromAxisAngle(axis.set(z / a, 0, -x / a), a)) } // towards x and z
  function stand() { sway.forEach((s, i) => { const [a, b, c, d] = joints[i], fx = s.fx.x - s.x.x, fz = s.fz.x - s.z.x; lean(a, s.x.x * 0.4, s.z.x * 0.4); lean(b, s.x.x * 0.6, s.z.x * 0.6); lean(c, fx * 0.7, fz * 0.7); lean(d, fx * 1.1, fz * 1.1) }) }
  const much = k => Math.abs(k.x - k.to) + Math.abs(k.v) * 0.2 // how far from rest
  let awake = false, breath = 0, time = 0

  const spot = extent(place), hit = [feel('leaves', [3.4, 5.4, 3.2], [0, 11, 0]), feel('leaves', [2.2, 6.4, 2.2], [0, 5.2, 0]), feel('pot', [2, 2.1, 2], [0, 1.05, 0])]
  return {
    object, hit,
    /** The leaf that is touched goes first, away from the finger; the others follow the further off they are. */
    tap(h, st) {
      if (calm) return true
      const p = object.worldToLocal(h.point.clone()); way.copy(h.point).sub(st.camera.position).setY(0).normalize()
      sway.forEach((s, i) => { const far = joints[i][2].getWorldPosition(axis).sub(object.getWorldPosition(new THREE.Vector3())).distanceTo(p), k = 1.5 / (1 + far * 0.42); s.wait = 0.001 + far * 0.05; s.px = way.x * k + Math.cos(s.phase) * 0.22; s.pz = way.z * k + Math.sin(s.phase) * 0.22 })
      return awake = true
    },
    update(st) {
      if (calm || !sees(st, spot)) return false
      const dt = Math.min(st.dt, 1 / 30); time += dt
      const wind = st.gust > 0.02 ? st.gust : 0
      if (wind) awake = true
      if (!awake) return false
      breath = wind
      sway.forEach((s, i) => {
        if (s.wait > 0 && (s.wait -= dt) <= 0) { s.x.v += s.px; s.z.v += s.pz; s.wait = 0; s.fx.v -= s.px * 0.8; s.fz.v -= s.pz * 0.8 }
        const flutter = 0.6 + 0.4 * Math.sin(time * (3.1 + i * 0.37) + s.phase); s.x.to = breath * 0.15 * flutter; s.z.to = -breath * 0.1 * flutter
        s.x.step(dt); s.z.step(dt); s.fx.to = s.x.x; s.fz.to = s.z.x; s.fx.step(dt); s.fz.step(dt)
        for (const k of [s.x, s.z, s.fx, s.fz]) k.v *= 1 - dt * 1.6 * (1 - clamp(much(k) / 0.07)) // the last of it dies sooner than a spring alone would let it
      })
      stand()
      awake = wind > 0 || sway.some(s => s.wait > 0 || much(s.x) + much(s.z) + much(s.fx) + much(s.fz) > 0.004)
      return st.gust < 0.05 // while the camera is on its way nobody looks at the shadow of a leaf
    },
  }
}
