// Makes the copies of the largest pictures that a phone loads: half as wide and half as high. src/lib/small.js has the list of them. Safe to run again: same input, same output.
//
//   node tools/small.mjs --lib <folder whose node_modules has sharp> [--only figure,relief]
//
// A copy lies beside its original, in a folder `small`. In a model only the large pictures change; everything else is copied byte for byte, packed as it is.
// The smaller picture is what a graphics card makes of the larger one for its next level: four pixels become one, by the light in them. So what is seen from further away looks exactly as it does with the original.
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const arg = name => { const i = process.argv.indexOf('--' + name); return i < 0 ? undefined : process.argv[i + 1] }
const site = path.dirname(path.dirname(fileURLToPath(import.meta.url))), root = path.join(site, 'public'), ONLY = arg('only')?.split(',')
const sharp = createRequire(path.resolve(arg('lib') ?? site) + '/')('sharp')
globalThis.matchMedia ??= () => ({ matches: false }) // the list lives in a module of the page, which asks what kind of screen this is
const { HALF } = await import('../src/lib/small.js')

const LARGE = 1500 // px on the longer side. What is smaller stays as it is
const DATA = /models\/hall\// // pictures that are not colours but numbers: how much light falls somewhere
const EVEN = /building-light/ // light on large, even walls: with less than this one would see squares on them
const NEAR = /robot/ // looked at from so near that its colours stay as large as they are, or the stripes on it would be soft

const light = Float64Array.from({ length: 256 }, (_, i) => { const c = i / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 }), plain = Float64Array.from({ length: 256 }, (_, i) => i / 255)
const back = c => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055)

/** Half the size, every pixel the mean of those it stands for. `data`: they are numbers, not colours. */
async function halve(image, { data, quality }) {
  const { data: from, info: { width: w, height: h, channels: k } } = await sharp(image).removeAlpha().raw().toBuffer({ resolveWithObject: true })
  if (Math.max(w, h) < LARGE) return null
  const W = w >> 1, H = h >> 1, lin = data ? plain : light, out = Buffer.alloc(W * H * k)
  /** Which pixels one of the new ones covers, and how much of each: with an odd number of them it is a little more than two. */
  const cover = (n, N) => Array.from({ length: N }, (_, i) => { const a = i * n / N, b = (i + 1) * n / N, list = []; for (let p = Math.floor(a); p < b - 1e-9; p++) list.push([p, (Math.min(b, p + 1) - Math.max(a, p)) * N / n]); return list })
  const xs = cover(w, W), ys = cover(h, H)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) for (let c = 0; c < k; c++) {
    let sum = 0
    for (const [j, v] of ys[y]) for (const [i, u] of xs[x]) sum += lin[from[(j * w + i) * k + c]] * u * v
    out[(y * W + x) * k + c] = Math.round((data ? sum : back(sum)) * 255)
  }
  return sharp(out, { raw: { width: W, height: H, channels: k } }).webp({ quality, effort: 6, smartSubsample: true }).toBuffer()
}

/** The same model with smaller pictures. The file is a list of numbered pieces: those with pictures are exchanged, and all of them move up. */
async function model(file, { near, quality }) {
  const n = file.readUInt32LE(12), json = JSON.parse(file.toString('utf8', 20, 20 + n)), bin = file.subarray(28 + n)
  const source = t => json.textures[t.index].extensions?.EXT_texture_webp?.source ?? json.textures[t.index].source
  const colours = new Set(json.materials.flatMap(m => [m.pbrMetallicRoughness?.baseColorTexture, m.emissiveTexture]).filter(Boolean).map(source))
  // a piece lies where its view says, or, if it is packed, where the packing says
  const places = json.bufferViews.map(v => v.extensions?.EXT_meshopt_compression ?? v), pieces = places.map(p => bin.subarray(p.byteOffset ?? 0, (p.byteOffset ?? 0) + p.byteLength))
  for (const [i, { bufferView }] of json.images.entries()) if (!near || !colours.has(i)) pieces[bufferView] = await halve(pieces[bufferView], { data: !colours.has(i), quality }) ?? pieces[bufferView]
  const parts = []; let at = 0
  for (const i of places.map((_, i) => i).sort((a, b) => (places[a].byteOffset ?? 0) - (places[b].byteOffset ?? 0))) {
    places[i].byteOffset = at; places[i].byteLength = pieces[i].length
    const gap = -pieces[i].length & 3; parts.push(pieces[i], Buffer.alloc(gap)); at += pieces[i].length + gap
  }
  json.buffers[0].byteLength = at
  const text = Buffer.from(JSON.stringify(json)), head = Buffer.concat([text, Buffer.alloc(-text.length & 3, ' ')]), start = Buffer.alloc(20), next = Buffer.alloc(8)
  start.write('glTF'); start.writeUInt32LE(2, 4); start.writeUInt32LE(28 + head.length + at, 8); start.writeUInt32LE(head.length, 12); start.write('JSON', 16)
  next.writeUInt32LE(at, 0); next.write('BIN\0', 4)
  return Buffer.concat([start, head, next, ...parts])
}

const kb = n => (n / 1024).toFixed(0).padStart(5) + ' KB'
for (const name of HALF) {
  if (ONLY && !ONLY.some(o => name.includes(o))) continue
  const file = fs.readFileSync(path.join(root, name)), to = path.join(root, name.replace(/[^/]+$/, 'small/$&')), quality = +(arg('quality') ?? (EVEN.test(name) ? 97 : 86))
  const out = name.endsWith('.glb') ? await model(file, { near: NEAR.test(name), quality }) : await halve(file, { data: DATA.test(name), quality })
  fs.mkdirSync(path.dirname(to), { recursive: true }); fs.writeFileSync(to, out)
  console.log(name.padEnd(48), kb(file.length), '→', kb(out.length))
}
