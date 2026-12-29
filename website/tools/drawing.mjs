// The first picture of the page as a drawing, for the opening: every line one can see of the room, as a chain of points. Writes src/opening/lines.js.
// To be run again when something in the room has changed: start the page with `npm run dev -- --port 5190`, then
//   node tools/drawing.mjs [--page http://127.0.0.1:5190/] [--playwright <folder of playwright-core>]
// It needs Chrome. Nobody loads this file.
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

const arg = (name, or) => { const i = process.argv.indexOf('--' + name); return i < 0 ? or : process.argv[i + 1] }
const root = path.resolve(import.meta.dirname, '..'), from = arg('playwright', 'playwright-core')
const { chromium } = await import(from === 'playwright-core' ? from : pathToFileURL(path.join(from, 'index.mjs')).href)

const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--ignore-gpu-blocklist'] })
const page = await browser.newPage({ viewport: { width: 1456, height: 867 }, deviceScaleFactor: 1 })
page.on('pageerror', e => console.log('!', e.message))
await page.goto(arg('page', 'http://127.0.0.1:5190/') + '#desk') // not at the first stop: there the opening would be on, and wait for these lines
await page.waitForFunction(() => { const v = window.__site?.engine?.stages.find(s => s.section.matches('.desk'))?.view; return v && !v.busy && v.pieces.every(q => q.is && q.slot.visible) }, null, { timeout: 90000 })
await page.evaluate(() => { const v = __site.engine.stages.find(s => s.section.matches('.desk')).view; v.figure.hold(true); __site.steps.go('intro', { instant: true }) })
await page.waitForTimeout(3000)

/* ---------- what can be seen, pixel by pixel: where it is in the room, which way it faces, what it belongs to, its plain colour ---------- */

await page.evaluate(async () => {
  const names = performance.getEntriesByType('resource').map(e => e.name), THREE = await import(names.find(n => /deps\/three\.js/.test(n)) ?? names.find(n => /three/.test(n)))
  const E = __site.engine, r = E.renderer, v = E.stages.find(s => s.section.matches('.desk')).view, { scene } = v
  E.frame = () => {}; await new Promise(requestAnimationFrame)
  for (const hand of v.pieces.find(q => q.id === 'clock').is.object.children.slice(2, 5)) hand.visible = false // they stand elsewhere the next time
  // the side it is seen from is always the same, only the distance differs: a long lens from far off does for all screens
  const W = 4096, H = 3712, cam = new THREE.PerspectiveCamera(1, W / H, 60, 220), look = new THREE.Vector3(1.6, 2.2, 3), D = 134
  cam.quaternion.copy(v.camera.quaternion); cam.position.copy(look).addScaledVector(new THREE.Vector3(0, 0, 1).applyQuaternion(cam.quaternion), D); cam.fov = THREE.MathUtils.radToDeg(2 * Math.atan(18.2 / D)); cam.updateProjectionMatrix(); cam.updateMatrixWorld()

  const groups = ['room', ...v.pieces.filter(q => q.id !== 'room').map(q => q.id), 'figure', 'chair'], slot = new Map(v.pieces.map(q => [q.slot, q.id])), mats = new Map()
  const of = o => { for (let q = o; q; q = q.parent) { if (slot.has(q) && slot.get(q) !== 'room') return slot.get(q); if (q.userData.chair) return 'chair' } return o.isSkinnedMesh ? 'figure' : 'room' }
  const see = o => { for (let q = o; q; q = q.parent) if (!q.visible) return false; return true }
  const list = []
  scene.traverse(o => {
    if (!(o.isMesh || o.isLine || o.isPoints || o.isSprite)) return
    const m = [o.material].flat()[0]
    if (!o.isMesh || !m || m.isShadowMaterial || (m.transparent && (m.opacity < 0.6 || !m.isMeshStandardMaterial)) || m.colorWrite === false) { o.visible = false; return }
    if (see(o)) { if (!mats.has(m)) mats.set(m, mats.size); list.push({ o, g: groups.indexOf(of(o)), m: mats.get(m), side: m.side }) }
  })
  const pos = new THREE.ShaderMaterial({ uniforms: { id: { value: 0 } }, vertexShader: `
#include <common>
#include <batching_pars_vertex>
#include <skinning_pars_vertex>
#include <morphtarget_pars_vertex>
varying vec3 vW; varying vec3 vN;
void main() {
#include <batching_vertex>
#include <beginnormal_vertex>
#include <morphinstance_vertex>
#include <morphnormal_vertex>
#include <skinbase_vertex>
#include <skinnormal_vertex>
#include <begin_vertex>
#include <morphtarget_vertex>
#include <skinning_vertex>
 vec4 w = vec4(transformed, 1.0); vec3 n = objectNormal;
#ifdef USE_BATCHING
 w = batchingMatrix * w; n = mat3(batchingMatrix) * n;
#endif
#ifdef USE_INSTANCING
 w = instanceMatrix * w; n = mat3(instanceMatrix) * n;
#endif
 w = modelMatrix * w; vW = w.xyz; vN = mat3(modelMatrix) * n; gl_Position = projectionMatrix * viewMatrix * w; }`, fragmentShader: 'varying vec3 vW; varying vec3 vN; uniform float id; layout(location = 1) out vec4 two; void main() { gl_FragColor = vec4(vW, id); vec3 n = normalize(vN); two = vec4(gl_FrontFacing ? n : -n, 1.0); }' })
  for (const l of list) l.o.onBeforeRender = () => { pos.uniforms.id.value = 1 + l.g + l.m * 64; pos.uniformsNeedUpdate = true; pos.side = l.side }
  const target = new THREE.WebGLRenderTarget(W, H, { count: 2, type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, colorSpace: THREE.NoColorSpace })
  scene.background = null; scene.overrideMaterial = pos; r.setRenderTarget(target); r.setClearColor(0, 0); r.clear(); r.render(scene, cam)
  const P = new Float32Array(W * H * 4), N = new Float32Array(W * H * 4), A = new Uint8Array(W * H * 4)
  await r.readRenderTargetPixelsAsync(target, 0, 0, W, H, P, undefined, 0); await r.readRenderTargetPixelsAsync(target, 0, 0, W, H, N, undefined, 1)
  scene.overrideMaterial = null; for (const l of list) l.o.onBeforeRender = () => {}

  // colours without light
  scene.traverse(o => { if (o.isLight) o.intensity = 0 }); scene.environment = null; scene.add(new THREE.AmbientLight(0xffffff, Math.PI)); r.toneMapping = THREE.NoToneMapping
  for (const l of list) for (const m of [l.o.material].flat()) if (m.aoMap) m.aoMapIntensity = 0
  const plain = new THREE.WebGLRenderTarget(W, H, { samples: 4, type: THREE.UnsignedByteType, colorSpace: THREE.SRGBColorSpace }); r.setRenderTarget(plain); r.setClearColor(0, 0); r.clear(); r.render(scene, cam)
  await r.readRenderTargetPixelsAsync(plain, 0, 0, W, H, A)
  window.__X = { P, N, A, W, H, groups, THREE, cam }
})

/* ---------- edges, and from edges to chains ---------- */

const made = await page.evaluate(() => {
  const { P, N, A, W, H, groups, cam, THREE } = __X, n = W * H, E = new Uint8Array(n), f = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion), z = new Float32Array(n), of = i => (P[i * 4 + 3] - 1) % 64
  for (let i = 0, k = 0; i < n; i++, k += 4) z[i] = P[k + 3] ? P[k] * f.x + P[k + 1] * f.y + P[k + 2] * f.z : 1e6
  const [FACE, RUG, CASE, CLOCK, PRINTER] = ['figure', 'rug', 'suitcase', 'clock', 'printer'].map(x => groups.indexOf(x))
  // 1: outlines, 2: folds
  const test = (i, j) => {
    const a = i * 4, b = j * 4, ia = P[a + 3], ib = P[b + 3]
    if (!ia && !ib) return
    if (!ia || !ib) { E[ia ? i : j] = 1; return }
    const dx = P[b] - P[a], dy = P[b + 1] - P[a + 1], dz = P[b + 2] - P[a + 2], cut = !N[a] && !N[a + 1] && !N[a + 2], cut2 = !N[b] && !N[b + 1] && !N[b + 2], near = z[i] <= z[j] ? i : j
    if (cut !== cut2) { E[near] = 1; return }
    if (cut) { if (Math.abs(z[i] - z[j]) > 0.25) E[near] = 1; return }
    const da = Math.abs(N[a] * dx + N[a + 1] * dy + N[a + 2] * dz), db = Math.abs(N[b] * dx + N[b + 1] * dy + N[b + 2] * dz), dot = N[a] * N[b] + N[a + 1] * N[b + 1] + N[a + 2] * N[b + 2]
    if (Math.max(da, db) > 0.09) { E[near] = 1; return }
    if ((of(i) === RUG || of(j) === RUG) && Math.min(P[a + 1], P[b + 1]) < -7.2) return
    if (dot < 0.8 || (ia !== ib && of(i) !== of(j))) { if (!E[near]) E[near] = 2 }
  }
  for (let y = 0; y < H - 1; y++) for (let x = 0; x < W - 1; x++) { const i = y * W + x; test(i, i + 1); test(i, i + W) }
  // 3: edges of colour, on what is painted more than built
  const L = new Float32Array(n), want = new Uint8Array(n), mag = new Float32Array(n), dir = new Uint8Array(n), limits = new Map([[FACE, 46], [CASE, 60], [CLOCK, 70], [PRINTER, 60]])
  for (let i = 0; i < n; i++) L[i] = A[i * 4] * 0.3 + A[i * 4 + 1] * 0.59 + A[i * 4 + 2] * 0.11
  for (let y = 3; y < H - 3; y++) for (let x = 3; x < W - 3; x++) {
    const i = y * W + x; if (!P[i * 4 + 3]) continue; const t = limits.get(of(i)); if (!t) continue
    const gx = L[i + 2] + 0.7 * (L[i + 2 + W * 2] + L[i + 2 - W * 2]) - L[i - 2] - 0.7 * (L[i - 2 + W * 2] + L[i - 2 - W * 2]), gy = L[i + W * 2] + 0.7 * (L[i + W * 2 + 2] + L[i + W * 2 - 2]) - L[i - W * 2] - 0.7 * (L[i - W * 2 + 2] + L[i - W * 2 - 2]), m = Math.hypot(gx, gy)
    if (m < t * 2.4) continue
    mag[i] = m; dir[i] = (((Math.atan2(gy, gx) + Math.PI) / Math.PI * 4 + 0.5) | 0) % 4
  }
  const STEP = [1, W + 1, W, W - 1], near = (i, r, by, yes) => { for (let b = -r; b <= r; b += by) for (let a = -r; a <= r; a += by) if (yes(E[i + b * W + a])) return true; return false }
  for (let y = 4; y < H - 4; y++) for (let x = 4; x < W - 4; x++) { const i = y * W + x; if (!mag[i] || E[i]) continue; const s = STEP[dir[i]]; if (mag[i] >= mag[i + s] && mag[i] > mag[i - s] && mag[i] >= mag[i + 2 * s] && mag[i] > mag[i - 2 * s] && !near(i, 4, 2, e => e === 1 || e === 2)) want[i] = 1 }
  for (let i = 0; i < n; i++) if (want[i]) E[i] = 3
  // 4: what is inked on the faces of the cut
  const cut = i => P[i * 4 + 3] && !N[i * 4] && !N[i * 4 + 1] && !N[i * 4 + 2]
  for (let y = 3; y < H - 3; y++) for (let x = 3; x < W - 3; x++) { const i = y * W + x; if (!E[i] && cut(i) && L[i] >= 84 && !near(i, 3, 1, e => e === 1)) E[i] = 4 }
  // the folds of his clothes, where the surface turns within a few pixels
  const folds = []
  for (let y = 4; y < H - 4; y++) for (let x = 4; x < W - 4; x++) {
    const i = y * W + x; if (E[i] || of(i) !== FACE) continue
    for (const s of [1, W]) { const a = (i - 3 * s) * 4, b = (i + 3 * s) * 4; if (P[a + 3] !== P[i * 4 + 3] || P[b + 3] !== P[i * 4 + 3]) continue; if (N[a] * N[b] + N[a + 1] * N[b + 1] + N[a + 2] * N[b + 2] < 0.55 && Math.abs(z[i - 3 * s] - z[i + 3 * s]) < 0.12 && !near(i, 4, 1, e => e === 1 || e === 3)) { folds.push(i); break } }
  }
  for (const i of folds) E[i] = 2
  // thin (Zhang and Suen)
  let marks = []; for (let i = 0; i < n; i++) if (E[i]) marks.push(i)
  for (let round = 0, more = true; more && round < 12; round++) { more = false; for (const half of [0, 1]) { const off = []; for (const i of marks) { if (!E[i]) continue; const q = [i + W, i + W + 1, i + 1, i - W + 1, i - W, i - W - 1, i - 1, i + W - 1].map(k => (E[k] ? 1 : 0)); let b = 0, a = 0; for (let k = 0; k < 8; k++) { b += q[k]; if (!q[k] && q[(k + 1) % 8]) a++ } if (b < 2 || b > 6 || a !== 1) continue; if (half ? q[0] * q[2] * q[6] || q[0] * q[4] * q[6] : q[0] * q[2] * q[4] || q[2] * q[4] * q[6]) continue; off.push(i) } for (const i of off) E[i] = 0; if (off.length) more = true } marks = marks.filter(i => E[i]) }
  // follow
  const around = [1, W, -1, -W, W + 1, W - 1, -W + 1, -W - 1], used = new Uint8Array(n), deg = i => { let d = 0; for (const s of around) if (E[i + s]) d++; return d }, chains = []
  const go = (i, first) => { const c = [i]; used[i] = 1; let at = i; if (first !== undefined) { c.push(first); used[first] = 1; at = first } while (true) { let next = -1, best = 9; const p0 = c[Math.max(0, c.length - 6)], vx = (at % W) - (p0 % W), vy = (at / W | 0) - (p0 / W | 0); for (const s of around) { const j = at + s; if (!E[j] || used[j]) continue; const sx = (j % W) - (at % W), sy = (j / W | 0) - (at / W | 0), l = Math.hypot(vx, vy) || 1, turn = 1 - (vx * sx + vy * sy) / l / Math.hypot(sx, sy); if (turn < best) { best = turn; next = j } } if (next < 0 || (c.length > 6 && best > 1.25)) break; used[next] = 1; c.push(next); at = next } return c }
  for (const i of marks) if (!used[i] && deg(i) === 1) chains.push(go(i))
  for (const i of marks) if (!used[i]) { const c = go(i); let back = -1; for (const s of around) if (E[i + s] && !used[i + s]) { back = i + s; break } if (back >= 0) { used[i] = 0; const d = go(i, back); chains.push([...d.reverse(), ...c.slice(1)]) } else chains.push(c) }
  // smooth in the picture, keep where they are in the room, and drop what one would not miss
  const smooth = (xy, closed, R = 4) => xy.map((q, k) => { let a = 0, b = 0, m = 0; for (let d = -R; d <= R; d++) { let j = k + d; if (closed) j = (j + xy.length) % xy.length; else if (j < 0 || j >= xy.length) continue; const w = R + 1 - Math.abs(d); a += xy[j][0] * w; b += xy[j][1] * w; m += w } return [a / m, b / m] })
  const fewer = (s, most) => { const keep = new Uint8Array(s.length), stack = [[0, s.length - 1]]; keep[0] = keep[s.length - 1] = 1; while (stack.length) { const [a, b] = stack.pop(); let far = 0, k = -1; const dx = s[b][0] - s[a][0], dy = s[b][1] - s[a][1], l = Math.hypot(dx, dy); for (let j = a + 1; j < b; j++) { const d = l > 1 ? Math.abs((s[j][0] - s[a][0]) * dy - (s[j][1] - s[a][1]) * dx) / l : Math.hypot(s[j][0] - s[a][0], s[j][1] - s[a][1]); if (d > far) { far = d; k = j } } if (far > most) { keep[k] = 1; stack.push([a, k], [k, b]) } } return keep }
  const out = []
  for (const c of chains) {
    if (c.length < 16) continue
    const type = [0, 0, 0, 0, 0], gs = new Map(); for (const i of c) { type[E[i] || 1]++; gs.set(of(i), (gs.get(of(i)) ?? 0) + 1) }
    const g = [...gs].sort((a, b) => b[1] - a[1])[0][0], t = type.indexOf(Math.max(...type)), closed = Math.abs((c[0] % W) - (c.at(-1) % W)) < 3 && Math.abs((c[0] / W | 0) - (c.at(-1) / W | 0)) < 3 && c.length > 40
    const xy = c.map(i => [i % W, i / W | 0]), s = smooth(xy, closed)
    if (!closed) { s[0] = xy[0]; s[s.length - 1] = xy.at(-1) }
    const keep = fewer(s, 1.6), pts = []; let len = 0, last = null
    for (let k = 0; k < s.length; k++) if (keep[k]) { if (last) len += Math.hypot(s[k][0] - last[0], s[k][1] - last[1]); last = s[k]; pts.push([...s[k], ...P.slice(c[k] * 4, c[k] * 4 + 3)]) }
    if (len >= [0, 22, 22, 26, 14][t]) out.push({ g, t, pts })
  }
  // the rug is all wool: its lines are given, as far as they can be seen
  const cm = new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse), v = new THREE.Vector3()
  const free = q => { v.set(...q).applyMatrix4(cm); const x = Math.round((v.x + 1) / 2 * W), y = Math.round((v.y + 1) / 2 * H), d = q[0] * f.x + q[1] * f.y + q[2] * f.z; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (z[(y + b) * W + x + a] > d - 0.12) return [x, y]; return null }
  const given = (t, a, b) => { const n = Math.ceil(Math.hypot(a[0] - b[0], a[2] - b[2]) / 0.05); let from = null, last = null; const end = () => { if (from && last && last.k - from.k > 5) out.push({ g: RUG, t, pts: [[...from.xy, ...from.q], [...last.xy, ...last.q]] }); from = last = null }; for (let k = 0; k <= n; k++) { const q = [0, 1, 2].map(j => a[j] + (b[j] - a[j]) * k / n), xy = free(q); if (xy) { from ??= { k, xy, q }; last = { k, xy, q } } else end() } end() }
  { const y = -7.33, X = 6.75, Z = 4.25, c = 7.35, box = (m, t) => { const a = X - m, b = Z - m; given(t, [-a, y, c - b], [a, y, c - b]); given(t, [a, y, c - b], [a, y, c + b]); given(t, [a, y, c + b], [-a, y, c + b]); given(t, [-a, y, c + b], [-a, y, c - b]) }
    box(0, 1); box(0.5, 2); for (let i = -4; i <= 4; i++) given(3, [i * 1.25, y, c - Z + 0.5], [i * 1.25, y, c + Z - 0.5]); for (let i = -2; i <= 2; i++) given(3, [-X + 0.5, y, c + i * 1.25], [X - 0.5, y, c + i * 1.25]) }

  // all round the outside: the shape that hides what stands behind the model
  const full = i => P[i * 4 + 3] > 0, ring = []
  { const turn = [1, 1 - W, -W, -W - 1, -1, W - 1, W, W + 1]; let start = 0; while (!full(start)) start++ // the lowest row it touches, from the left
    let at = start, way = 0; do { ring.push(at); for (let k = 0; k < 8; k++) { const d = (way + 6 + k) % 8 /* clockwise from behind */, j = at + turn[(8 - d) % 8]; if (full(j)) { at = j; way = d; break } } } while (at !== start && ring.length < 60000) }
  const rs = smooth(ring.map(i => [i % W, i / W | 0]), true, 2), rk = fewer(rs, 1.6), edge = []; for (let k = 0; k < rs.length; k++) if (rk[k]) edge.push([...rs[k], ...P.slice(ring[k] * 4, ring[k] * 4 + 3)])
  return { W, H, groups, lines: out, edge, around: ring.length }
})
await browser.close()

/* ---------- packed: seen from where the camera is, in eightieths of a unit across and up, and in eighths to the back, where it hardly matters ---------- */

const { code, turned } = await import('../src/opening/pack.js')
// in the order they are drawn: what holds the room comes first, he comes last. `roof` is what comes down from above
const ORDER = ['room', 'roof', 'rug', 'printer', 'shelf', 'basket', 'relief', 'clock', 'plant', 'hooks', 'monitor', 'keyboard', 'rushmore', 'sketchbook', 'cup', 'backpack', 'suitcase', 'chair', 'figure'], WITH = { mouse: 'keyboard', lamp: 'monitor' }
const sheets = ORDER.map(name => [name, [[], [], [], []]])
for (const { g, t, pts } of made.lines) {
  const name = made.groups[g], room = pts.map(p => p.slice(2)), roof = name === 'room' && Math.min(...room.map(q => q[1])) > 9.4 && room[0][2] < 2.8
  sheets[ORDER.indexOf(roof ? 'roof' : WITH[name] ?? name)][1][t - 1].push(room.map(turned))
}
const fine = ([a, b, c]) => [Math.round(a * 80), Math.round(b * 80), Math.round(c * 8)]
/** First where every line begins, seen from the end of the one before; then how long each is, and its steps. */
const pack = lines => {
  let was = [0, 0, 0], first = '', rest = ''
  const step = p => { const s = p.map((v, i) => code(v - was[i])).join(''); was = p; return s }
  for (const l of lines) { const [p, ...more] = l.map(fine); first += step(p); rest += code(more.length) + more.map(step).join('') }
  return first + rest
}
const kinds = sheets.map(([name, of]) => `  ${name}: [${of.map(l => l.length)}],`).join('\n')
fs.writeFileSync(path.join(root, 'src/opening/lines.js'), `// Written by tools/drawing.mjs: the room as it is seen first, in lines. How it is packed: pack.js.
/** How many lines there are of each thing: outlines, folds, colours, and what is inked on the cut. In the order they are drawn. */
export const SHEETS = {
${kinds}
}
export const LINES = '${pack(sheets.flatMap(([, of]) => of.flat()))}'
/** All round the outside. */
export const EDGE = '${pack([made.edge.map(p => turned(p.slice(2)))])}'
`)
console.log(`${made.lines.length} lines, ${made.lines.reduce((s, l) => s + l.pts.length, 0)} points; ${made.edge.length} points round the outside, of ${made.around}`)
