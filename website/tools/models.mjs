// Rebuilds the models of the keyboard and the backpack from their originals. Safe to run again: same input, same output.
//
//   node tools/models.mjs --src <folder with keycaps/ and keychains/> --lib <folder whose node_modules has
//     @gltf-transform/*, meshoptimizer and sharp> [--out public/models] [--only keychain,keys,bag]
//
// What comes out, and who loads it:
//   keychain-leather.glb  leather, hardware and stitching, shared by both dogs. Not one triangle is taken away.     the bag, close · project page
//   keychain-<dog>.glb    the pet on the leather. The only part that is reduced.                                    the bag, close · project page
//   keychain-far.glb      both keychains, light                                                                     the desk
//   keychain-bag.glb      the bag they hang from. It has no original: it is sewn in bag-maker.js                       the bag, close
//   keychain-bag-far.glb  the bag, light                                                                            the desk
//   keys/<name>.glb       one keycap, head and base apart, with its own picture                                     project page
//   keys/near.glb         all six, without pictures; heads and bases apart, because the heads turn                 the keyboard, close
//   keys/far.glb          all six, light                                                                            the desk
//
// Two things went wrong with the first export, and both are avoided here:
// 1. Reducing the leather collapsed its flat faces into long thin triangles whose normals leaned over, which showed as creases.
//    So nothing flat is reduced, and whatever is reduced is reduced with its normals in the balance.
// 2. The strongest compression level stores normals in 8 bits, which draws steps on polished metal. They get 12 bits here.
//
// Units of what comes out: 1 = 10 cm for the keychains, 1 = 1 mm for the keycaps. Up is +y, the front looks to +z.
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const arg = name => { const i = process.argv.indexOf('--' + name); return i < 0 ? undefined : process.argv[i + 1] }
const site = path.dirname(path.dirname(fileURLToPath(import.meta.url)))
const SRC = arg('src'), OUT = path.resolve(arg('out') ?? path.join(site, 'public/models')), ONLY = arg('only')?.split(',')
if (!SRC) { console.error('Where are the originals?  --src <folder with keycaps/ and keychains/>'); process.exit(1) }

const lib = createRequire(path.resolve(arg('lib') ?? site) + '/')
const { Document, Logger, NodeIO } = lib('@gltf-transform/core')
const { ALL_EXTENSIONS, EXTMeshoptCompression, EXTTextureWebP } = lib('@gltf-transform/extensions')
const { cloneDocument, dedup, prune, quantize, reorder, unpartition, weld } = lib('@gltf-transform/functions')
const { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } = lib('meshoptimizer')
const sharp = lib('sharp')
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready])
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder })

/* ---------- plain meshes: { index, position, normal, uv?, color?, mr? }, one flat array each ---------- */

const SIZE = { position: 3, normal: 3, uv: 2, color: 3, mr: 2 }
const has = m => Object.keys(SIZE).filter(k => m[k])
const count = m => m.index.length / 3

/** A primitive as a plain mesh. `turn`: (x, y, z) → [x, y, z] for positions; `spin`: the same for directions. */
function pull(node, prim, turn = (...v) => v, spin = turn) {
  const m = node.getWorldMatrix(), P = prim.getAttribute('POSITION'), N = prim.getAttribute('NORMAL'), T = prim.getAttribute('TEXCOORD_0'), n = P.getCount(), v = [0, 0, 0]
  const out = { index: Uint32Array.from(prim.getIndices().getArray()), position: new Float32Array(n * 3), normal: new Float32Array(n * 3) }
  for (let i = 0; i < n; i++) {
    P.getElement(i, v); out.position.set(turn(m[0] * v[0] + m[4] * v[1] + m[8] * v[2] + m[12], m[1] * v[0] + m[5] * v[1] + m[9] * v[2] + m[13], m[2] * v[0] + m[6] * v[1] + m[10] * v[2] + m[14]), i * 3)
    N.getElement(i, v); const w = spin(m[0] * v[0] + m[4] * v[1] + m[8] * v[2], m[1] * v[0] + m[5] * v[1] + m[9] * v[2], m[2] * v[0] + m[6] * v[1] + m[10] * v[2]), l = Math.hypot(...w) || 1
    out.normal.set([w[0] / l, w[1] / l, w[2] / l], i * 3)
  }
  if (T) { out.uv = new Float32Array(n * 2); for (let i = 0; i < n; i++) out.uv.set(T.getElement(i, []), i * 2) }
  return out
}

/** Keep these triangles (`index`), and only the vertices they use. */
function pick(m, index) {
  const [remap, n] = MeshoptSimplifier.compactMesh(index = Uint32Array.from(index)), out = { index }
  for (const k of has(m)) {
    const s = SIZE[k], a = out[k] = new Float32Array(n * s)
    for (let i = 0; i < remap.length; i++) if (remap[i] !== 0xffffffff) for (let c = 0; c < s; c++) a[remap[i] * s + c] = m[k][i * s + c]
  }
  return out
}
function join(list) {
  const out = { index: new Uint32Array(list.reduce((s, m) => s + m.index.length, 0)) }, keys = has(list[0]).filter(k => list.every(m => m[k]))
  let i = 0, base = 0
  for (const m of list) { for (const x of m.index) out.index[i++] = x + base; base += m.position.length / 3 }
  for (const k of keys) { out[k] = new Float32Array(base * SIZE[k]); let o = 0; for (const m of list) { out[k].set(m[k], o); o += m[k].length } }
  return out
}
/** Joins vertices that sit in the same place and face the same way. The originals are cut open along the edges of their pictures. */
function sew(m) {
  const n = m.position.length / 3, ids = new Map(), to = new Uint32Array(n), first = [], seen = []
  for (let i = 0; i < n; i++) {
    const key = [0, 1, 2].map(c => Math.round(m.position[i * 3 + c] * 1e4)).join() + '|' + [0, 1, 2].map(c => Math.round(m.normal[i * 3 + c] * 8)).join() + (m.uv ? '|' + Math.round(m.uv[i * 2] * 4096) + ',' + Math.round(m.uv[i * 2 + 1] * 4096) : '')
    if (!ids.has(key)) { ids.set(key, first.length); first.push(i); seen.push(0) }
    to[i] = ids.get(key); seen[to[i]]++
  }
  const out = { index: m.index.map(i => to[i]) }
  for (const k of has(m)) { const s = SIZE[k], a = out[k] = new Float32Array(first.length * s); for (let i = 0; i < n; i++) for (let c = 0; c < s; c++) a[to[i] * s + c] += m[k][i * s + c] / seen[to[i]] }
  return out
}
/** New normals: smooth, except across edges sharper than `angle` degrees. */
function soften(m, angle = 32) {
  const P = m.position, F = m.index.length / 3, same = MeshoptSimplifier.generatePositionRemap(P, 3), face = new Float32Array(F * 3), at = new Map(), cos = Math.cos(angle * Math.PI / 180)
  for (let f = 0; f < F; f++) {
    const [a, b, c] = m.index.subarray(f * 3, f * 3 + 3).map(i => i * 3), u = [0, 1, 2].map(k => P[b + k] - P[a + k]), v = [0, 1, 2].map(k => P[c + k] - P[a + k])
    face.set([u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], f * 3)
    for (let k = 0; k < 3; k++) { const i = same[m.index[f * 3 + k]]; if (!at.has(i)) at.set(i, []); at.get(i).push(f) }
  }
  const len = f => Math.hypot(face[f * 3], face[f * 3 + 1], face[f * 3 + 2]) || 1e-12, out = { index: new Uint32Array(F * 3), position: new Float32Array(F * 9), normal: new Float32Array(F * 9) }
  if (m.uv) out.uv = new Float32Array(F * 6)
  for (let f = 0; f < F; f++) for (let k = 0; k < 3; k++) {
    const o = f * 3 + k, i = m.index[o], n = [0, 0, 0]; out.index[o] = o
    for (const g of at.get(same[i])) if ((face[f * 3] * face[g * 3] + face[f * 3 + 1] * face[g * 3 + 1] + face[f * 3 + 2] * face[g * 3 + 2]) / len(f) / len(g) > cos) for (let c = 0; c < 3; c++) n[c] += face[g * 3 + c]
    const l = Math.hypot(...n) || 1
    out.normal.set(n.map(x => x / l), o * 3); out.position.set(P.subarray(i * 3, i * 3 + 3), o * 3); if (m.uv) out.uv.set(m.uv.subarray(i * 2, i * 2 + 2), o * 2)
  }
  return sew(out)
}
const move = (m, x, y, z) => { const p = m.position.slice(); for (let i = 0; i < p.length; i += 3) { p[i] += x; p[i + 1] += y; p[i + 2] += z } return { ...m, position: p } }
/** The same colour, metalness and roughness for every vertex. */
const coat = (m, [r, g, b], metal = 0, rough = 0.6) => { const n = m.position.length / 3; m.color = new Float32Array(n * 3).map((_, i) => [r, g, b][i % 3]); m.mr = new Float32Array(n * 2).map((_, i) => (i % 2 ? rough : metal)); delete m.uv; return m }

/** Splits a mesh wherever it is not connected, and sorts the pieces into groups. `into(box)` names the group; no name drops the piece. */
function sort(m, into) {
  const n = m.position.length / 3, same = MeshoptSimplifier.generatePositionRemap(m.position, 3), up = Uint32Array.from({ length: n }, (_, i) => i)
  const root = i => { while (up[i] !== i) { up[i] = up[up[i]]; i = up[i] } return i }
  for (let i = 0; i < m.index.length; i += 3) { const a = root(same[m.index[i]]); up[root(same[m.index[i + 1]])] = a; up[root(same[m.index[i + 2]])] = a }
  const boxes = new Map()
  for (const i of m.index) {
    const r = root(same[i]), b = boxes.get(r) ?? { min: [1e9, 1e9, 1e9], max: [-1e9, -1e9, -1e9], n: 0 }
    for (let c = 0; c < 3; c++) { const x = m.position[i * 3 + c]; if (x < b.min[c]) b.min[c] = x; if (x > b.max[c]) b.max[c] = x }
    b.n++; boxes.set(r, b)
  }
  const names = new Map([...boxes].map(([r, b]) => [r, into({ min: b.min, max: b.max, tris: b.n / 3 })])), groups = {}
  for (let i = 0; i < m.index.length; i += 3) { const name = names.get(root(same[m.index[i]])); if (name) (groups[name] ??= []).push(m.index[i], m.index[i + 1], m.index[i + 2]) }
  return Object.fromEntries(Object.entries(groups).map(([k, index]) => [k, pick(m, index)]))
}

/**
 * Fewer triangles. `tris`: how many to aim for. `error`: how far a surface may move, as a part of the whole size.
 * `normal`, `color`, `uv`: how much a change in those counts. That is what keeps flat faces flat, and puts edges where the colours change.
 */
function reduce(m, { tris, error = 0.01, normal = 0.5, color = 1, uv = 0, flags = [] }) {
  const n = m.position.length / 3, keys = [['normal', normal], ['color', color], ['uv', uv]].filter(([k, w]) => m[k] && w), stride = keys.reduce((s, [k]) => s + SIZE[k], 0)
  const attrs = new Float32Array(n * stride), weights = keys.flatMap(([k, w]) => Array(SIZE[k]).fill(w))
  for (let i = 0; i < n; i++) { let o = i * stride; for (const [k] of keys) for (let c = 0; c < SIZE[k]; c++) attrs[o++] = m[k][i * SIZE[k] + c] }
  const [index] = MeshoptSimplifier.simplifyWithAttributes(m.index, m.position, 3, attrs, stride, weights, null, Math.round(tris) * 3, error, flags)
  return pick(m, index)
}

/* ---------- pictures ---------- */

/** Fills the transparent part of a picture with the colours at its edge, so that small mip levels do not turn dark around it. */
async function bleed(image, max) {
  let { data, info } = await sharp(image).resize(max, max, { fit: 'inside', withoutEnlargement: true }).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const { width: w, height: h } = info, full = Float32Array.from(data)
  for (let i = 0; i < full.length; i += 4) { const a = full[i + 3] > 250 ? 1 : 0; full[i] *= a; full[i + 1] *= a; full[i + 2] *= a; full[i + 3] = a }
  const levels = [{ w, h, d: full }]
  while (levels.at(-1).w > 1 || levels.at(-1).h > 1) {
    const s = levels.at(-1), W = Math.max(1, s.w >> 1), H = Math.max(1, s.h >> 1), d = new Float32Array(W * H * 4)
    for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) { const o = (Math.min(H - 1, y >> 1) * W + Math.min(W - 1, x >> 1)) * 4, i = (y * s.w + x) * 4; for (let c = 0; c < 4; c++) d[o + c] += s.d[i + c] }
    for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 0) { d[i] /= d[i + 3]; d[i + 1] /= d[i + 3]; d[i + 2] /= d[i + 3]; d[i + 3] = 1 }
    levels.push({ w: W, h: H, d })
  }
  const out = Buffer.alloc(w * h * 3)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let k = 0, X = x, Y = y, i = (y * w + x) * 4
    while (!levels[k].d[i + 3]) { k++; X = Math.min(levels[k].w - 1, X >> 1); Y = Math.min(levels[k].h - 1, Y >> 1); i = (Y * levels[k].w + X) * 4 }
    for (let c = 0; c < 3; c++) out[(y * w + x) * 3 + c] = levels[k].d[i + c]
  }
  return sharp(out, { raw: { width: w, height: h, channels: 3 } })
}

const linear = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }
/** Looks up the picture at every vertex: colour goes into the mesh, and the picture is no longer needed. */
async function soak(m, image, width = 2048) {
  const { data, info } = await sharp(image).removeAlpha().resize(width, null, { withoutEnlargement: true }).raw().toBuffer({ resolveWithObject: true }), { width: w, height: h, channels: ch } = info
  const n = m.position.length / 3; m.color = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) {
    const x = Math.min(w - 1, Math.max(0, Math.floor(m.uv[i * 2] * w))), y = Math.min(h - 1, Math.max(0, Math.floor(m.uv[i * 2 + 1] * h)))
    for (let c = 0; c < 3; c++) m.color[i * 3 + c] = linear(data[(y * w + x) * ch + c])
  }
  return m
}

/** The one colour a material has when seen from far away. */
async function average(mat) {
  const base = mat.getBaseColorFactor(), map = mat.getBaseColorTexture()?.getImage()
  if (!map) return base.slice(0, 3)
  const { data, info } = await sharp(map).removeAlpha().raw().toBuffer({ resolveWithObject: true }), sum = [0, 0, 0]
  for (let i = 0; i < data.length; i++) sum[i % info.channels] += linear(data[i])
  return sum.map((s, c) => (s / (data.length / info.channels)) * base[c])
}

/* ---------- files ---------- */

const round = (a, step) => a.map(v => Math.round(v / step) * step)
/** Puts a plain mesh into a document. `bits`: precision of the normals. */
function push(doc, node, m, material, { bits = 12 } = {}) {
  const buffer = doc.getRoot().listBuffers()[0] ?? doc.createBuffer(), prim = doc.createPrimitive().setMaterial(material)
  const add = (name, type, array, normalized = false) => prim.setAttribute(name, doc.createAccessor().setType(type).setArray(array).setNormalized(normalized).setBuffer(buffer))
  prim.setIndices(doc.createAccessor().setType('SCALAR').setArray(m.index).setBuffer(buffer))
  add('POSITION', 'VEC3', m.position)
  if (bits > 8) { const s = 2 ** (bits - 1); add('NORMAL', 'VEC3', Int16Array.from(m.normal, v => Math.max(-32767, Math.min(32767, Math.round(v * s) * (32768 / s)))), true) } else add('NORMAL', 'VEC3', Int8Array.from(m.normal, v => Math.round(v * 127)), true)
  if (m.uv) add('TEXCOORD_0', 'VEC2', round(m.uv, 1 / 8192))
  if (m.color) add('COLOR_0', 'VEC3', Uint16Array.from(m.color, v => Math.round(Math.min(1, v) * 1023) * 64), true)
  if (m.mr) add('_MR', 'VEC2', Uint8Array.from(m.mr, v => Math.round(v * 255)), true)
  if (!node.getMesh()) node.setMesh(doc.createMesh())
  node.getMesh().addPrimitive(prim)
}

async function save(doc, name, { position = 14 } = {}) {
  const r = doc.getRoot(), file = path.join(OUT, name + '.glb')
  await doc.transform(prune({ keepAttributes: true, keepLeaves: true }), dedup())
  // Normal and roughness maps stay lossless: a lossy one shares colour between neighbouring pixels, and in those maps colour is the shape.
  for (const t of r.listTextures()) if (t.getMimeType() !== 'image/webp') t.setImage(await sharp(t.getImage()).webp({ lossless: true, effort: 6 }).toBuffer()).setMimeType('image/webp')
  if (r.listTextures().length) doc.createExtension(EXTTextureWebP).setRequired(true)
  await doc.transform(unpartition(), reorder({ encoder: MeshoptEncoder, target: 'size' }), quantize({ pattern: /^(POSITION|TEXCOORD)(_\d+)?$/, quantizePosition: position, quantizeTexcoord: 13 }))
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE })
  // nothing in the file says where it came from
  r.setExtras({}); r.getAsset().generator = ''; delete r.getAsset().copyright; delete r.getAsset().extras
  for (const list of ['listNodes', 'listMeshes', 'listMaterials', 'listScenes', 'listTextures', 'listAccessors', 'listBuffers']) for (const x of r[list]()) x.setExtras({})
  for (const x of [...r.listTextures(), ...r.listAccessors(), ...r.listMeshes(), ...r.listScenes()]) x.setName('')
  for (const t of r.listTextures()) t.setURI('')
  fs.mkdirSync(path.dirname(file), { recursive: true })
  await io.write(file, doc)
  const prims = r.listMeshes().flatMap(m => m.listPrimitives()), tris = prims.reduce((s, p) => s + p.getIndices().getCount() / 3, 0)
  if (arg('sizes')) console.log('   pictures', r.listTextures().map(t => `${t.getSize().join('x')} ${(t.getImage().length / 1024).toFixed(0)} KB`).join(', '))
  console.log(`${(name + '.glb').padEnd(26)} ${(fs.statSync(file).size / 1024).toFixed(0).padStart(5)} KB  ${String(Math.round(tris)).padStart(7)} triangles  ${prims.length} draws`)
}

const quiet = new Logger(Logger.Verbosity.ERROR)
const fresh = () => { const doc = new Document().setLogger(quiet); doc.createBuffer(); return { doc, scene: doc.createScene() } }
/** A material without pictures, for meshes that carry their colours themselves. */
const plain = doc => doc.createMaterial('paint').setBaseColorFactor([1, 1, 1, 1]).setMetallicFactor(0).setRoughnessFactor(0.6)

/* ---------- the two keychains ---------- */

const DOGS = { rocky: 'rocky-ivory', collie: 'collie-black' }
// The originals lie on their back, in metres, with the loop at −z. Stand them up, and count from the point they hang by: inside the top of the loop.
const HANG = 0.1927, up = (x, y, z) => [(x - 0.0002) * 10, (-z - HANG) * 10, y * 10], upN = (x, y, z) => [x, -z, y]
// Three links of a real chain, and where each one turns, measured down from the hanging point.
const LINKS = { cord: 0, ring: -(HANG - 0.1088) * 10, tag: -(HANG - 0.0832) * 10 }
const linkOf = ({ min, max }) => { const mid = (min[1] + max[1]) / 2; return mid > -0.9 ? 'cord' : max[1] - min[1] > 0.25 && max[1] - min[1] < 0.35 && mid > -1.05 ? 'ring' : 'tag' }
// The seven leather and metal materials get plain names, which is also how the page finds the ones to recolour.
const kind = n => /braid/i.test(n) ? 'cord' : /edge/i.test(n) ? 'edge' : /leather/i.test(n) ? 'leather' : /lining/i.test(n) ? 'lining' : /hole/i.test(n) ? 'holes' : /thread/i.test(n) ? 'thread' : /recess/i.test(n) ? 'recess' : /crystal/i.test(n) ? 'stones' : /groove/i.test(n) ? 'grooves' : /housing/i.test(n) ? 'shell' : 'metal'

async function keychains() {
  const open = async f => { const d = (await io.read(path.join(SRC, 'keychains', f + '.glb'))).setLogger(quiet); await d.transform(weld()); return d }
  const prims = d => d.getRoot().listNodes().flatMap(node => (node.getMesh()?.listPrimitives() ?? []).map(prim => ({ node, prim, mat: prim.getMaterial() })))
  const docs = Object.fromEntries(await Promise.all(Object.entries(DOGS).map(async ([k, f]) => [k, await open(f)])))

  /* everything but the pet, once */
  const links = {}
  for (const { node, prim, mat } of prims(docs.rocky)) {
    if (!mat.getName()) continue
    const k = kind(mat.getName()), whole = pull(node, prim, up, upN)
    for (const [link, m] of Object.entries(sort(whole, linkOf))) (links[link] ??= []).push([k, m])
  }
  {
    // Start from a copy of the original, so that every setting of its materials comes along; then put our own nodes in.
    const doc = cloneDocument(docs.rocky), r = doc.getRoot(), mats = {}
    for (const m of r.listMaterials()) if (m.getName()) (mats[kind(m.getName())] ??= m).setName(kind(m.getName()))
    for (const x of [...r.listScenes(), ...r.listNodes(), ...r.listMeshes()]) x.dispose()
    const scene = doc.createScene()
    for (const [link, y] of Object.entries(LINKS)) {
      const joint = doc.createNode(link).setTranslation([0, y, 0]), body = doc.createNode(''); joint.addChild(body); scene.addChild(joint)
      const by = {}; for (const [k, m] of links[link]) (by[k] ??= []).push(m)
      for (const [k, list] of Object.entries(by)) push(doc, body, move(join(list), 0, -y, 0), mats[k])
    }
    await save(doc, 'keychain-leather')
  }

  /* the pets */
  const pets = {}
  for (const [dog, src] of Object.entries(docs)) {
    const [front, back] = prims(src).filter(p => !p.mat.getName()).map(p => ({ ...p, m: move(pull(p.node, p.prim, up, upN), 0, -LINKS.tag, 0) }))
    pets[dog] = { front, back }
    const { doc, scene } = fresh(), node = doc.createNode('pet'); scene.addChild(node)
    const picture = doc.createTexture('').setMimeType('image/webp').setImage(await (await bleed(front.mat.getBaseColorTexture().getImage(), 1024)).webp({ quality: 88 }).toBuffer())
    const face = doc.createMaterial('pet').setBaseColorTexture(picture).setMetallicFactor(front.mat.getMetallicFactor()).setRoughnessFactor(front.mat.getRoughnessFactor())
    const under = doc.createMaterial('pet-back').setBaseColorFactor(back.mat.getBaseColorFactor()).setMetallicFactor(back.mat.getMetallicFactor()).setRoughnessFactor(back.mat.getRoughnessFactor())
    push(doc, node, reduce(front.m, { tris: 150000, error: 0.0006, normal: 0.35, uv: 0, flags: ['LockBorder'] }), face, { bits: 10 })
    delete back.m.uv
    push(doc, node, reduce(back.m, { tris: 100, error: 0.0004, flags: ['LockBorder'] }), under, { bits: 8 }) // flat, against the leather
    await save(doc, 'keychain-' + dog)
  }

  /* from across the desk: colours in the vertices, one material, no stitches */
  const tone = {}
  for (const [dog, src] of Object.entries(docs)) {
    tone[dog] = {}
    for (const { mat } of prims(src)) if (mat.getName()) tone[dog][kind(mat.getName())] ??= await average(mat)
  }
  const METAL = { shell: [[0.72, 0.76, 0.8], 1, 0.24], metal: [[0.8, 0.82, 0.84], 1, 0.22], recess: [[0.1, 0.13, 0.16], 1, 0.3], stones: [[0.75, 0.78, 0.82], 1, 0.3] }
  const SHARE = { leather: 2600, edge: 700, lining: 500, cord: 900, shell: 700, metal: 1500, recess: 500, stones: 110 }
  const { doc, scene } = fresh(), mat = plain(doc)
  for (const dog of Object.keys(DOGS)) for (const [link, y] of Object.entries(LINKS)) {
    const node = doc.createNode(`${dog}-${link}`).setTranslation([0, y, 0]), body = doc.createNode(''); node.addChild(body); scene.addChild(node)
    const all = Object.entries(Object.groupBy(links[link], ([k]) => k)).filter(([k]) => SHARE[k]).map(([k, list]) => {
      const m = join(list.map(([, m]) => m)), whole = Object.values(links).flat().filter(([q]) => q === k).reduce((s, [, m]) => s + count(m), 0)
      delete m.uv
      const less = reduce(move(m, 0, -y, 0), { tris: SHARE[k] * count(m) / whole, error: 0.02, normal: 0.7 })
      return METAL[k] ? coat(less, ...METAL[k]) : coat(less, tone[dog][k], 0, 0.62)
    })
    if (link === 'tag') {
      const { front, back } = pets[dog]
      const f = reduce(await soak(front.m, await (await bleed(front.mat.getBaseColorTexture().getImage(), 1024)).png().toBuffer()), { tris: 4200, error: 0.03, normal: 0.25, color: 1.2 }), b = reduce(back.m, { tris: 120, error: 0.02 })
      const face = f.color; coat(f, [1, 1, 1], 0.1, 0.5); f.color = face
      all.push(f, coat(b, [0.5, 0.5, 0.5], 0.1, 0.5))
    }
    push(doc, body, join(all), mat, { bits: 10 })
  }
  await save(doc, 'keychain-far', { position: 13 })
}

/* ---------- the six keycaps ---------- */

const flat = image => sharp(image).flatten({ background: '#ffffff' }).png({ compressionLevel: 0 }).toBuffer()
/** Cuts every triangle of a mesh into smaller ones until no side is longer than `side`, so that a pattern can live in the vertices. */
function fine(m, side = 0.22) {
  const keys = has(m), v = Object.fromEntries(keys.map(k => [k, [...m[k]]])), index = [], mids = new Map()
  const far = (a, b) => Math.hypot(v.position[a * 3] - v.position[b * 3], v.position[a * 3 + 1] - v.position[b * 3 + 1], v.position[a * 3 + 2] - v.position[b * 3 + 2])
  const mid = (a, b) => {
    const key = a < b ? a * 4194304 + b : b * 4194304 + a
    if (!mids.has(key)) { mids.set(key, v.position.length / 3); for (const k of keys) for (let c = 0; c < SIZE[k]; c++) v[k].push((v[k][a * SIZE[k] + c] + v[k][b * SIZE[k] + c]) / 2) }
    return mids.get(key)
  }
  const cut = (a, b, c) => {
    const ab = far(a, b), bc = far(b, c), ca = far(c, a), most = Math.max(ab, bc, ca)
    if (most <= side) index.push(a, b, c)
    else if (most === ab) { const x = mid(a, b); cut(a, x, c); cut(x, b, c) } else if (most === bc) { const x = mid(b, c); cut(a, b, x); cut(a, x, c) } else { const x = mid(c, a); cut(a, b, x); cut(x, b, c) }
  }
  for (let i = 0; i < m.index.length; i += 3) cut(m.index[i], m.index[i + 1], m.index[i + 2])
  return { index: Uint32Array.from(index), ...Object.fromEntries(keys.map(k => [k, Float32Array.from(v[k])])) }
}
/**
 * The base carries a pattern of flat blots. Cuts the mesh along their outlines, so that every triangle has one colour and the outlines stay sharp
 * however few triangles are left.
 */
async function inlay(m, image, w = 2048) {
  const { data } = await sharp(image).flatten({ background: '#ffffff' }).resize(w, w).raw().toBuffer({ resolveWithObject: true }), n = m.position.length / 3
  const px = (u, v) => Math.min(w - 1, Math.max(0, Math.floor(v * w))) * w + Math.min(w - 1, Math.max(0, Math.floor(u * w)))
  /* the few colours of the pattern, most common first */
  const found = []
  for (let i = 0; i < n; i++) {
    const o = px(m.uv[i * 2], m.uv[i * 2 + 1]) * 3, c = [data[o], data[o + 1], data[o + 2]], near = found.find(f => Math.hypot(f.c[0] - c[0], f.c[1] - c[1], f.c[2] - c[2]) < 26)
    if (near) near.n++; else found.push({ c, n: 1 })
  }
  const colors = found.filter(f => f.n > n * 0.012).sort((a, b) => b.n - a.n).map(f => f.c)
  /* a map of them; then every pixel follows the majority around it, which removes the thin lines where two colours blend into a third */
  let map = new Uint8Array(w * w)
  for (let i = 0; i < map.length; i++) { let best = 1e9; colors.forEach((c, k) => { const d = (c[0] - data[i * 3]) ** 2 + (c[1] - data[i * 3 + 1]) ** 2 + (c[2] - data[i * 3 + 2]) ** 2; if (d < best) { best = d; map[i] = k } }) }
  for (let pass = 0; pass < 2; pass++) {
    const from = map, votes = new Uint8Array(colors.length); map = from.slice()
    for (let y = 5; y < w - 5; y++) for (let x = 5; x < w - 5; x++) {
      const i = y * w + x; if (from[i - 5] === from[i + 5] && from[i] === from[i - 5] && from[i - 5 * w] === from[i + 5 * w] && from[i] === from[i - 5 * w]) continue
      votes.fill(0); for (let b = -5; b <= 5; b++) for (let a = -5; a <= 5; a++) votes[from[i + b * w + a]]++
      map[i] = votes.indexOf(Math.max(...votes))
    }
  }
  const label = (u, v) => map[px(u, v)]

  const P = [...m.position], N = [...m.normal], U = [...m.uv], cuts = new Map(), out = { position: [], normal: [], color: [], index: [] }, ids = new Map()
  const blend = (a, b, t) => { for (const [arr, s] of [[P, 3], [N, 3], [U, 2]]) for (let c = 0; c < s; c++) arr.push(arr[a * s + c] * (1 - t) + arr[b * s + c] * t); return P.length / 3 - 1 }
  const of = i => label(U[i * 2], U[i * 2 + 1])
  /** Where the colour changes between two corners. Both triangles on the edge get the same point. */
  const cut = (a, b) => {
    if (a > b) [a, b] = [b, a]
    const key = a * 4194304 + b
    if (!cuts.has(key)) { const la = of(a); let lo = 0, hi = 1; for (let i = 0; i < 9; i++) { const t = (lo + hi) / 2; if (label(U[a * 2] * (1 - t) + U[b * 2] * t, U[a * 2 + 1] * (1 - t) + U[b * 2 + 1] * t) === la) lo = t; else hi = t } cuts.set(key, blend(a, b, (lo + hi) / 2)) }
    return cuts.get(key)
  }
  const put = (l, ...tri) => { for (const i of tri) { const key = i * 16 + l; if (!ids.has(key)) { ids.set(key, out.position.length / 3); out.position.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); out.normal.push(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]); out.color.push(...colors[l].map(linear)) } out.index.push(ids.get(key)) } }
  for (let i = 0; i < m.index.length; i += 3) {
    let [a, b, c] = m.index.subarray(i, i + 3), [x, y, z] = [of(a), of(b), of(c)]
    if (x === y && y === z) { put(x, a, b, c); continue }
    if (x !== y && y !== z && z !== x) { const ab = cut(a, b), bc = cut(b, c), ca = cut(c, a); put(x, a, ab, ca); put(y, ab, b, bc); put(z, ca, bc, c); put(x, ab, bc, ca); continue }
    if (x === z) [a, b, c, x, y, z] = [c, a, b, z, x, y]; else if (y === z) [a, b, c, x, y, z] = [b, c, a, y, z, x] // now a and b share a colour
    const ac = cut(a, c), bc = cut(b, c)
    put(x, a, b, bc); put(x, a, bc, ac); put(z, ac, bc, c)
  }
  return { index: Uint32Array.from(out.index), position: Float32Array.from(out.position), normal: Float32Array.from(out.normal), color: Float32Array.from(out.color) }
}
/** The base without its hollow inside: once it sits on a keyboard, nobody sees that. */
function outside(m) {
  const P = m.position, N = m.normal, keep = []
  for (let i = 0; i < m.index.length; i += 3) {
    const [a, b, c] = m.index.subarray(i, i + 3), at = k => (P[a * 3 + k] + P[b * 3 + k] + P[c * 3 + k]) / 3, no = k => N[a * 3 + k] + N[b * 3 + k] + N[c * 3 + k]
    const x = at(0), z = at(2), side = Math.max(Math.abs(x), Math.abs(z)), wall = 9 - 3.4 * (at(1) / 9.8) - 1.1
    if (no(1) > 0.6 * 3 ? at(1) > 7 : side > wall && no(0) * x + no(2) * z > 0) keep.push(a, b, c)
  }
  return pick(m, keep)
}

const CAPS = ['golden', 'corgi', 'samoyed', 'orange-cat', 'man-red-beard', 'man-black-hair']

async function keys() {
  const near = fresh(), far = fresh(), nearMat = plain(near.doc), farMat = plain(far.doc)
  for (const name of CAPS) {
    const src = (await io.read(path.join(SRC, 'keycaps', name + '.glb'))).setLogger(quiet); await src.transform(weld())
    const get = part => { const node = src.getRoot().listNodes().find(n => n.getName() === part), prim = node.getMesh().listPrimitives()[0]; return { m: pull(node, prim), image: prim.getMaterial().getBaseColorTexture().getImage(), rough: prim.getMaterial().getRoughnessFactor() } }
    const head = get('keycap-head'), base = get('keycap-base')

    /* the full one: head and base are two nodes, because the project page takes them apart */
    const { doc, scene } = fresh()
    for (const [part, { m, image, rough }, size, quality, tris] of [['head', head, 1536, 80, 36000], ['base', base, 2048, 80, 1e9]]) {
      const node = doc.createNode(part), body = doc.createNode(''); node.addChild(body); scene.addChild(node)
      const picture = doc.createTexture('').setMimeType('image/webp').setImage(await sharp(image).flatten({ background: '#ffffff' }).resize(size, size, { withoutEnlargement: true, kernel: 'lanczos3' }).webp({ quality, effort: 6 }).toBuffer())
      push(doc, body, tris < count(m) ? reduce(m, { tris, error: 0.004, normal: 0.3, uv: 0.4 }) : m, doc.createMaterial(part).setBaseColorTexture(picture).setMetallicFactor(0).setRoughnessFactor(rough), { bits: part === 'base' ? 12 : 9 })
    }
    await save(doc, 'keys/' + name)

    /* the ones on the desk: colours in the vertices. The head's picture is a patchwork of hundreds of small islands; seen from far, its mip levels would mix them up. */
    const h = await soak(head.m, await flat(head.image), 4096), b = await inlay(fine(soften(outside(base.m)), 0.4), base.image)
    delete h.uv
    for (const [out, mat, headTris, error, baseTris, baseError] of [[near, nearMat, 20000, 0.05, 1600, 0.012], [far, farMat, 3400, 0.6, 420, 0.03]]) {
      const parts = { head: reduce(sew(h), { tris: headTris, error, normal: 0.25, color: 1.4 }), base: reduce(b, { tris: baseTris, error: baseError, normal: 0.5, color: 0 }) }
      if (arg('sizes')) console.log('   ', name, count(h), count(b), '→', Object.values(parts).map(count).join(' + '))
      for (const [part, m] of Object.entries(parts)) {
        const node = out.doc.createNode(`${name}-${part}`), body = out.doc.createNode(''); node.addChild(body); out.scene.addChild(node)
        push(out.doc, body, m, mat, { bits: 9 })
      }
    }
  }
  await save(near.doc, 'keys/near', { position: 13 })
  await save(far.doc, 'keys/far', { position: 12 })
}

/* ---------- the bag ---------- */

const hex = h => [h >> 16 & 255, h >> 8 & 255, h & 255].map(linear)
// what the parts are made of: [metal, rough]
const STUFF = { canvas: [0, 0.92], webbing: [0, 0.86], zip: [0, 0.9], pull: [0, 0.7], thread: [0, 0.8], teeth: [0.4, 0.45], metal: [0.7, 0.4], tube: [0, 0.62], cap: [0, 0.5] }
const WOVEN = new Set(['canvas', 'webbing', 'zip', 'pull', 'thread'])
const YARD = 8 // the threads are counted in units of 10 cm; a file wants them between 0 and 1

async function bag() {
  const { normals, probe, sew, sky } = await import('./bag-maker.js')
  const ground = { position: [-9, 0, -9, 9, 0, -9, 9, 0, 9, -9, 0, 9], index: [0, 2, 1, 0, 3, 2] }
  /** Everything of one kind in one mesh, in its own colours, with the light that reaches it. */
  const bake = (parts, all) => join(parts.map(p => {
    const normal = normals(p), open = sky(p, normal, all.bvh, p.name === 'thread' ? { rays: 24 } : {}), m = coat({ index: Uint32Array.from(p.index), position: p.position, normal }, hex(p.tint), ...STUFF[p.name])
    for (let i = 0; i < open.length; i++) { const k = 0.3 + 0.7 * open[i] ** 1.25; m.color[i * 3] *= k; m.color[i * 3 + 1] *= k; m.color[i * 3 + 2] *= k }
    if (p.uv && WOVEN.has(p.name)) m.uv = Float32Array.from(p.uv, v => 0.5 + v / YARD)
    return m
  }))
  /** Where the keychains hang, and the front of the bag as a grid of heights, which is what they swing against. */
  const hold = (doc, scene, { hang, front }) => {
    hang.forEach((p, i) => scene.addChild(doc.createNode('hang-' + i).setTranslation(p)))
    const position = [], index = [], X = 31, Y = 36
    for (let j = 0; j < Y; j++) for (let i = 0; i < X; i++) { const x = (i - 15) * 0.1, y = j * 0.1; position.push(x, y, front.front(x, Math.max(0.12, y)) ?? -0.8) }
    for (let j = 0; j < Y - 1; j++) for (let i = 0; i < X - 1; i++) { const a = j * X + i; index.push(a, a + 1, a + X, a + 1, a + X + 1, a + X) }
    const node = doc.createNode('front'), m = { index: Uint32Array.from(index), position: Float32Array.from(position), normal: new Float32Array(position.length).map((_, i) => (i % 3 === 2 ? 1 : 0)) }
    scene.addChild(node); push(doc, node, m, plain(doc).setName('front'), { bits: 8 })
  }
  {
    const parts = sew(), all = probe(ground, ...parts.filter(p => p.name !== 'thread')), { doc, scene } = fresh()
    for (const [name, list] of [['cloth', parts.filter(p => WOVEN.has(p.name))], ['hard', parts.filter(p => !WOVEN.has(p.name))]]) {
      const node = doc.createNode(name), m = bake(list, all); if (name === 'cloth') delete m.mr
      scene.addChild(node); push(doc, node, m, plain(doc).setName(name), { bits: 10 })
    }
    hold(doc, scene, parts)
    await save(doc, 'keychain-bag')
  }
  {
    const parts = sew({ near: false }), all = probe(ground, ...parts), { doc, scene } = fresh(), node = doc.createNode('bag'); scene.addChild(node)
    const less = list => { const m = bake(list, all); delete m.uv; return m }
    const cloth = parts.filter(p => p.name === 'canvas'), rest = parts.filter(p => p.name !== 'canvas')
    push(doc, node, join([reduce(less(cloth), { tris: 9000, error: 0.02, normal: 0.5, color: 0.8 }), reduce(less(rest), { tris: 5200, error: 0.02, normal: 0.4, color: 0.5 })]), plain(doc), { bits: 9 })
    hold(doc, scene, parts)
    await save(doc, 'keychain-bag-far', { position: 13 })
  }
}

/* ---------- */

const JOBS = { keychain: keychains, keys, bag }
for (const [name, job] of Object.entries(JOBS)) if (!ONLY || ONLY.includes(name)) await job()
