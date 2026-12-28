// How much light arrives at a place, and from where: a grid of probes through the whole building, a few in every room. three.js picks the right ones for every point of whatever is lit.
// First version: worked out here from a simple picture of each room. The one that follows takes the numbers from the same calculation as the walls.
import * as THREE from 'three'
import { ROOM, ROOMS, STAND } from '../layout.js'

const STEP = [16.6, 15.2, 50 / 3], FROM = [-ROOM.w * 2 - 4.8 - 16.6 * 4, 0, -25], COUNT = [27, 6, 3] // four probes to a room, so that no light comes through the partitions
/**
 * three.js does not ask for the light at a point, but half a step in front of it, and where that is outside of the grid there is none at all: what looks down just above the lower floor would be black, and so would what looks out of the front of the building.
 * So the grid goes on for a step in these directions, and says there what the last probes say.
 */
const MORE = [0, 1, 1]
const lin = hex => new THREE.Color(hex)

/** three.js knows this kind of light by its flag: a texture with nine numbers for every probe and colour. */
class Grid extends THREE.Light {
  constructor(from, step, inner, more, coefficients) {
    super(0xffffff, 1)
    const count = inner.map((n, i) => n + more[i] * 2), low = from.map((v, i) => v - more[i] * step[i]), last = (i, k) => Math.min(inner[k] - 1, Math.max(0, i - more[k]))
    const [nx, ny, nz] = count, deep = nz + 2, data = new Uint16Array(nx * ny * deep * 7 * 4), half = THREE.DataUtils.toHalfFloat
    Object.assign(this, { isLightProbeGrid: true, type: 'LightProbeGrid', priority: 0, resolution: new THREE.Vector3(...count), boundingBox: new THREE.Box3(new THREE.Vector3(...low), new THREE.Vector3(...low.map((v, i) => v + step[i] * count[i]))) })
    for (let t = 0; t < 7; t++) for (let k = 0; k < deep; k++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
      const at = ((last(k - 1, 2) * inner[1] + last(y, 1)) * inner[0] + last(x, 0)) * 27, to = ((t * deep + k) * nx * ny + y * nx + x) * 4 // one more layer at either end, for the filter
      for (let c = 0; c < 4; c++) data[to + c] = half(t * 4 + c < 27 ? coefficients[at + t * 4 + c] : 0)
    }
    this.texture = new THREE.Data3DTexture(data, nx, ny, deep * 7)
    Object.assign(this.texture, { format: THREE.RGBAFormat, type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, unpackAlignment: 1, needsUpdate: true })
  }
  dispose() { this.texture.dispose() }
}

const basis = (x, y, z) => [0.282095, 0.488603 * y, 0.488603 * z, 0.488603 * x, 1.092548 * x * y, 1.092548 * y * z, 0.315392 * (3 * z * z - 1), 1.092548 * x * z, 0.546274 * (x * x - y * y)]
const DIRS = Array.from({ length: 256 }, (_, i) => { const y = 1 - (i + 0.5) / 128, r = Math.sqrt(1 - y * y), a = i * 2.39996 + 0.5; return [Math.cos(a) * r, y, Math.sin(a) * r] })

/** What is seen from `p` in the direction `d`, in the room `r`. The lamps shine from the upper left, so the wall on the right throws back more than the one on the left. */
function seen(r, p, d, out) {
  const half = [ROOM.w / 2, ROOM.d / 2], t = [d[0] > 0 ? (half[0] - p[0]) / d[0] : (-half[0] - p[0]) / d[0], d[1] > 0 ? (ROOM.h - p[1]) / d[1] : -p[1] / d[1], d[2] > 0 ? (half[1] - p[2]) / d[2] : (-half[1] - p[2]) / d[2]]
  const k = t.indexOf(Math.min(...t)), near = Math.min(...t), c = lin(r.c), white = 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b
  if (k === 1) {
    if (d[1] > 0) { const lamp = Math.abs((p[0] + d[0] * near) % 20) < 8 ? (r.up ? 2.5 : 2.1) : 0.6; return out.set(lamp, lamp, lamp * (r.up ? 1.02 : 0.93)) }
    return out.setRGB(0.6, 0.575, 0.53).lerp(c, 0.12)
  }
  if (k === 2 && d[2] > 0) return out.setRGB(0.5, 0.5, 0.52)
  const wash = (0.5 + 0.35 * (p[1] + d[1] * near) / ROOM.h) * (k === 0 ? (d[0] > 0 ? 1.7 : 0.85) : 1), fill = (k === 0 && d[0] > 0 ? 0.4 : 0.2) * (1 - white)
  return out.setRGB(c.r * wash + fill, c.g * wash + fill, c.b * wash + fill)
}

/** So much light has to reach the front and the sides of a model on the stand, on average: then white card looks the same in the black room and in the white one. */
const LEVEL = 0.43
function level(r) {
  const c = new THREE.Color(), p = [STAND.at[0], STAND.h + 6, STAND.at[2]], sides = [[0, 0, 1], [-1, 0, 0], [1, 0, 0]]
  let sum = 0
  for (const d of DIRS) { seen(r, p, d, c); for (const n of sides) sum += (0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b) * Math.max(0, n[0] * d[0] + n[1] * d[1] + n[2] * d[2]) }
  return LEVEL / (sum * 4 / DIRS.length / sides.length)
}

export function probes() {
  const [nx, ny, nz] = COUNT, all = new Float32Array(nx * ny * nz * 27), c = new THREE.Color(), gain = ROOMS.map(level)
  for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
    const at = [x, y, z].map((i, k) => FROM[k] + (i + 0.5) * STEP[k]), up = y > 2
    const r = ROOMS.filter(r => r.up === up).reduce((a, b) => (Math.abs(b.at[0] - at[0]) < Math.abs(a.at[0] - at[0]) ? b : a)), p = [Math.max(-30, Math.min(30, at[0] - r.at[0])), Math.min(38, at[1] - r.at[1]), at[2]], o = (z * nx * ny + y * nx + x) * 27
    for (const d of DIRS) { seen(r, p, d, c); basis(...d).forEach((b, i) => { const w = b * 4 * Math.PI / DIRS.length * gain[r.n]; all[o + i * 3] += c.r * w; all[o + i * 3 + 1] += c.g * w; all[o + i * 3 + 2] += c.b * w }) }
  }
  return new Grid(FROM, STEP, COUNT, MORE, all)
}
