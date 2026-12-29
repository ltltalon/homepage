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
const PARTS = DIRS.map(d => basis(...d).map(b => b * 4 * Math.PI / DIRS.length)) // what one of them adds to the nine numbers

/** The colours of a room as numbers: its walls, how bright they are, and its floor. */
function paints(r) {
  const { r: red, g, b } = new THREE.Color(r.c)
  return { up: r.up, wall: [red, g, b], white: 0.2126 * red + 0.7152 * g + 0.0722 * b, floor: [[0.6, red], [0.575, g], [0.53, b]].map(([own, wall]) => own + (wall - own) * 0.12) }
}

/** What is seen from `p` in the direction `d`, in a room with these `paints`, written into `out`. The lamps shine from the upper left, so the wall on the right throws back more than the one on the left. There are 124,000 of these looks: so it makes no objects. */
function seen({ up, wall, white, floor }, p, d, out) {
  const x = d[0], y = d[1], z = d[2], side = ((x > 0 ? ROOM.w / 2 : -ROOM.w / 2) - p[0]) / x, high = y > 0 ? (ROOM.h - p[1]) / y : -p[1] / y, deep = ((z > 0 ? ROOM.d / 2 : -ROOM.d / 2) - p[2]) / z, near = Math.min(side, high, deep)
  if (near !== side && near === high) {
    if (y < 0) { out[0] = floor[0]; out[1] = floor[1]; out[2] = floor[2]; return }
    const lamp = Math.abs((p[0] + x * near) % 20) < 8 ? (up ? 2.5 : 2.1) : 0.6; out[0] = out[1] = lamp; out[2] = lamp * (up ? 1.02 : 0.93); return
  }
  if (near !== side && z > 0) { out[0] = out[1] = 0.5; out[2] = 0.52; return }
  const lit = near === side && x > 0, wash = (0.5 + 0.35 * (p[1] + y * near) / ROOM.h) * (near === side ? (lit ? 1.7 : 0.85) : 1), fill = (lit ? 0.4 : 0.2) * (1 - white)
  for (let i = 0; i < 3; i++) out[i] = wall[i] * wash + fill
}

/** So much light has to reach the front and the sides of a model on the stand, on average: then white card looks the same in the black room and in the white one. */
const LEVEL = 0.43
function level(paint) {
  const c = [0, 0, 0], p = [STAND.at[0], STAND.h + 6, STAND.at[2]], sides = [[0, 0, 1], [-1, 0, 0], [1, 0, 0]]
  let sum = 0
  for (const d of DIRS) { seen(paint, p, d, c); for (const n of sides) sum += (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]) * Math.max(0, n[0] * d[0] + n[1] * d[1] + n[2] * d[2]) }
  return LEVEL / (sum * 4 / DIRS.length / sides.length)
}

/** `turn`: see gl/turns.js. */
export async function probes(turn) {
  const [nx, ny, nz] = COUNT, all = new Float32Array(nx * ny * nz * 27), c = [0, 0, 0], paint = ROOMS.map(paints), gain = paint.map(level)
  for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
    const at = [x, y, z].map((i, k) => FROM[k] + (i + 0.5) * STEP[k]), up = y > 2
    const r = ROOMS.filter(r => r.up === up).reduce((a, b) => (Math.abs(b.at[0] - at[0]) < Math.abs(a.at[0] - at[0]) ? b : a)), p = [Math.max(-30, Math.min(30, at[0] - r.at[0])), Math.min(38, at[1] - r.at[1]), at[2]], o = (z * nx * ny + y * nx + x) * 27, much = gain[r.n]
    for (let d = 0; d < DIRS.length; d++) { seen(paint[r.n], p, DIRS[d], c); for (let i = 0; i < 9; i++) { const w = PARTS[d][i] * much, k = o + i * 3; all[k] += c[0] * w; all[k + 1] += c[1] * w; all[k + 2] += c[2] * w } }
    await turn()
  }
  return new Grid(FROM, STEP, COUNT, MORE, all)
}
