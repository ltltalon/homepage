// The number of a room, as tall as the wall and painted around its corner. It only fits together from where the camera stops, and falls apart on the way there and away,
// like the numbers painted across the walls of some car parks. So it is worked out from the camera, and again whenever the window changes.
import * as THREE from 'three'
import { ROOM } from '../layout.js'
import { onScreen, onWall } from './eye.js'
import { NUMBERS } from './letters.js'

const shapes = NUMBERS.map(loops => {
  const rings = loops.map(l => { const v = []; for (let i = 0; i < l.length; i += 2) v.push(new THREE.Vector2(l[i], l[i + 1])); return v }), all = rings.flat()
  return { wide: Math.max(...all.map(p => p.x)), list: THREE.ShapeUtils.triangulateShape(rings[0], rings.slice(1)).map(t => t.map(i => all[i])) }
})

/** The number of room `r` as triangles on the walls. `box`: the part of the screen it has, { x, y0, y1, w }. */
export function paintNumber(r, box, st) {
  const at = [], { wide, list } = shapes[r.n], high = box.y1 - box.y0, k = Math.min(high * 1.12, box.w / wide)
  const [ax, ay] = onScreen(r, -ROOM.w / 2, ROOM.h, -ROOM.d / 2, st), [bx, by] = onScreen(r, -ROOM.w / 2, 0, -ROOM.d / 2, st), left = p => (p[0] - ax) * (by - ay) - (p[1] - ay) * (bx - ax) // which side of the corner
  for (const t of list) {
    const pts = t.map(p => [box.x + p.x * k, box.y1 - p.y * high])
    for (const side of [true, false]) {
      const cut = [], s = side ? -1 : 1
      pts.forEach((p, i) => { const q = pts[(i + 1) % 3], a = left(p) * s, c = left(q) * s; if (a >= 0) cut.push(p); if (a * c < 0) { const f = a / (a - c); cut.push([p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f]) } })
      const on = cut.map(p => onWall(r, p, st, side))
      for (let i = 1; i < on.length - 1; i++) at.push(...on[0], ...on[i], ...on[i + 1])
    }
  }
  return at
}
