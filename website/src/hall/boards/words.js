// The captions, lettered on the wall under the boards. They stand in one picture that is drawn again when the language changes.
// Only those that can be read from where the camera stops are there: not smaller than 11 px, not cut off by the edge of the picture, and nothing in front of them.
import * as THREE from 'three'
import { WORKS } from '../../content/works.js'
import { lang } from '../../ui/lang.js'
import { ROOM, STOPS } from '../layout.js'
import { onScreen, standAt } from './eye.js'
import { BOARD, FAULT, HANG, crackAt } from './hang.js'
import { frame } from './wall.js'

const PX = 34, LINE = 50, WIDE = 2048 // in the picture: size of the type, height of a line, width of the picture
const SIZE = 0.86, LEAST = 11.2 // on the wall: size of the type in units, and in px of the screen at least

/** Where the caption of a board begins: at its lower left corner. Under the board that has broken it is the corner to the right of the crack, because the presenter stands in front of the left part. */
function corner(r, b, crack) {
  const y = b.y - b.h
  if (r.id !== FAULT.room) return [b.x, y]
  return [Math.max(...[y, y - FAULT.drop, y - FAULT.drop - 1.8].map(v => { const [x, half] = crackAt(v, crack); return x + half })) + 0.3, y - FAULT.drop]
}

export function captions() {
  const cv = document.createElement('canvas'), x = cv.getContext('2d'), map = new THREE.CanvasTexture(cv)
  map.colorSpace = THREE.NoColorSpace; map.anisotropy = 8; map.flipY = false
  const material = new THREE.MeshStandardMaterial({ alphaMap: map, vertexColors: true, transparent: true, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, depthWrite: false })
  const mesh = new THREE.Mesh(new THREE.BufferGeometry(), material); mesh.frustumCulled = false; mesh.raycast = () => {}; mesh.renderOrder = 1; mesh.receiveShadow = true
  const v = new THREE.Vector3(), back = new THREE.Matrix4()
  let was = '', last = null
  function lay(...how) {
    const [rooms, mode, crack, st] = last = how, list = [], font = `600 ${PX}px "RF Text", "Noto Sans SC Variable", "PingFang SC", "Microsoft YaHei", sans-serif`; was = lang(); x.font = font
    for (const o of rooms) {
      const { r } = o, size = Math.max(SIZE, LEAST / o.grain)
      if (!r.n || mode !== 'wide' || size > SIZE * 1.35) continue
      const eye = standAt(STOPS[r.n + 1], st).position
      for (const b of HANG[r.id][mode]) {
        const says = b.say !== false && WORKS[r.n - 1].cap[b.p.split('/')[1]]; if (!says) continue
        const text = says[was === 'en' ? 1 : 0], w = Math.ceil(x.measureText(text).width) + 8, m = frame(r, b.wall), [left, low] = corner(r, b, crack)
        const k = Math.min(size / PX, b.wall === 'back' ? (ROOM.w / 2 - 0.4 - left) / w : 1) // a long one ends before the corner of the room
        if (k * PX < size * 0.92) continue
        // seen from above, a board hides a strip of the wall below its edge
        v.copy(eye).applyMatrix4(back.copy(m).invert()); const off = b.paint ? 0 : BOARD.gap + BOARD.deep + b.off, x0 = left - 4 * k, y0 = low - Math.max(0.5, (v.y - low) * off / (v.z - off) + 0.1)
        const seen = (a, y, z = 0) => { v.set(a, y, z).applyMatrix4(m); return onScreen(r, v.x - r.at[0], v.y - r.at[1], v.z, st) }, [right, foot] = seen(x0 + w * k, y0 - PX * k)
        if (right > st.w - 12 || (b.behind && foot > onScreen(r, left, ...b.behind, st)[1])) continue
        list.push({ r, k, text, w, m, x0, y0 })
      }
    }
    let px = 0, row = 0
    for (const i of list) { if (px + i.w > WIDE) { px = 0; row++ } i.x = px; i.y = row; px += i.w }
    cv.width = WIDE; cv.height = Math.max(1, Math.ceil((row + 1) * LINE / 64)) * 64
    x.fillStyle = '#000'; x.fillRect(0, 0, cv.width, cv.height); x.fillStyle = '#fff'; x.font = font; x.textBaseline = 'alphabetic'
    const at = [], uv = [], nor = [], col = [], index = [], c = new THREE.Color()
    for (const { r, k, text, w, m, x0, y0, x: tx, y } of list) {
      x.fillText(text, tx + 4, y * LINE + PX)
      const n = at.length / 3
      c.set(r.i)
      for (const [a, d] of [[0, 0], [0, 1], [1, 1], [1, 0]]) { at.push(...v.set(x0 + a * w * k, y0 - d * LINE * k, 0.05).applyMatrix4(m).toArray()); nor.push(...v.set(0, 0, 1).transformDirection(m).toArray()); uv.push((tx + a * w) / cv.width, (y + d) * LINE / cv.height); col.push(c.r, c.g, c.b) }
      index.push(n, n + 1, n + 2, n, n + 2, n + 3)
    }
    mesh.geometry.dispose(); const g = mesh.geometry = new THREE.BufferGeometry().setIndex(index)
    for (const [name, a, n] of [['position', at, 3], ['normal', nor, 3], ['uv', uv, 2], ['color', col, 3]]) g.setAttribute(name, new THREE.Float32BufferAttribute(a, n))
    map.dispose(); map.needsUpdate = true; mesh.visible = list.length > 0
  }
  document.fonts.load(`600 ${PX}px "RF Text"`, 'A').then(() => last && lay(...last), () => {})
  return { mesh, lay, update() { if (last && lang() !== was) lay(...last) } }
}
