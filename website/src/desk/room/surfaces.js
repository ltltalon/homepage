// Materials of the room: card, plywood, painted steel. The patterns are drawn here, so nothing has to be downloaded.
// Plain things all share three materials, by how much they shine; their colours are in the vertices, so that a whole desk costs a handful of draw calls.
import * as THREE from 'three'
import { PAINT } from '../kit.js'
import { dice } from './parts.js'

const made = new Map()
const once = (key, make) => { if (!made.has(key)) made.set(key, make()); return made.get(key) }

export function texture(w, h, draw, repeat = true) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h
  draw(cv.getContext('2d', { willReadFrequently: true }), w, h) // drawn by the processor: the card would stand still for a quarter of a second, just when the word begins to fill
  const t = new THREE.CanvasTexture(cv)
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping
  return t
}

/** Wood grain that runs along u: long thin lines that drift, with a few darker bands. Tiles in both directions. */
const grain = () => once('grain', () => texture(1024, 512, (x, w, h) => {
  const roll = dice(3)
  x.fillStyle = '#f6f1ea'; x.fillRect(0, 0, w, h)
  for (let i = 0; i < 260; i++) {
    const y = roll() * h, a = 1 + roll() * 5, k = 1 + Math.floor(roll() * 2), p = roll() * 6.28, dark = roll()
    x.strokeStyle = `rgba(${120 + roll() * 40 | 0},${80 + roll() * 30 | 0},${40 + roll() * 30 | 0},${0.03 + dark * dark * 0.11})`
    x.lineWidth = 0.6 + roll() * roll() * 5
    for (const dy of [-h, 0, h]) {
      x.beginPath()
      for (let u = 0; u <= w; u += 32) x.lineTo(u, y + dy + Math.sin(u / w * 6.283 * k + p) * a)
      x.stroke()
    }
  }
}))
/** Plaster and card: almost nothing, just enough that a large face does not look computed. Two sizes of cloud and a little grain, all of it within two per cent. */
const fibre = () => once('fibre', () => texture(512, 512, (x, w, h) => {
  const roll = dice(5), d = x.createImageData(w, h), wave = Array.from({ length: 9 }, () => [Math.ceil(roll() * 5), Math.floor(roll() * 6 - 3), roll() * 6.283])
  // sin(across + down) = sin(across) cos(down) + cos(across) sin(down): so each wave needs its sines once per column and once per row, and not at every point
  const across = wave.map(([m, , q]) => [Math.sin, Math.cos].map(f => Float64Array.from({ length: w }, (_, i) => f(i / w * 6.283185 * m + q)))), row = new Float64Array(w)
  for (let j = 0, o = 0; j < h; j++) {
    row.fill(0)
    wave.forEach(([, n], k) => { const b = j / h * 6.283185 * n, s = Math.sin(b), c = Math.cos(b), [sin, cos] = across[k]; for (let i = 0; i < w; i++) row[i] += sin[i] * c + cos[i] * s })
    for (let i = 0; i < w; i++, o += 4) { const v = 251 + row[i] * 0.32 + (roll() - 0.5) * 3; d.data[o] = v; d.data[o + 1] = v - 0.4; d.data[o + 2] = v - 1; d.data[o + 3] = 255 }
  }
  x.putImageData(d, 0, 0)
}))

export const card = kind => once('card-' + kind, () => new THREE.MeshStandardMaterial({ color: { wall: PAINT.wall, roof: PAINT.paper }[kind], roughness: 0.95, map: fibre(), vertexColors: true }))
export const wood = kind => once('wood-' + kind, () => new THREE.MeshStandardMaterial({ color: { floor: PAINT.floor, desk: PAINT.desk }[kind], roughness: kind === 'desk' ? 0.55 : 0.72, map: grain(), vertexColors: true }))
/** Anything painted, moulded or cast. The colour comes as the `tint` of each piece. */
export const matt = () => once('matt', () => new THREE.MeshStandardMaterial({ roughness: 0.8, vertexColors: true }))
export const satin = () => once('satin', () => new THREE.MeshStandardMaterial({ roughness: 0.42, vertexColors: true }))
export const metal = () => once('metal', () => new THREE.MeshStandardMaterial({ roughness: 0.34, metalness: 0.55, vertexColors: true }))
export const steel = (color, rough = 0.5) => once('steel-' + color + rough, () => new THREE.MeshStandardMaterial({ color: PAINT[color] ?? color, roughness: rough, metalness: 0, vertexColors: true }))

/** Colours that come up again and again in the room. */
export const TONE = { frame: 0x1b1716, zinc: 0xb9b6ae, rubber: 0x2a2523, white: 0xefebe3, pale: 0xdcd6ca, ply: 0xd9b88a, oak: 0xc99f6c, roof: 0x8d989d }
/** What faces down gets the light that comes back from the floor, which is brown. This keeps the ceiling and the underside of the desk from looking dirty. */
export const PLAIN = new THREE.Color(1.1, 1.14, 1.2)
