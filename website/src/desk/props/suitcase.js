// The suitcase beside the desk. It wears whatever is stuck on it at the moment, here or on its own page.
import * as THREE from 'three'
import { clamp, ease } from '../../gl/engine.js'
import { ART, pictures } from '../../gl/stickers/art.js'
import { buildCase } from '../../gl/stickers/case.js'
import { lay } from '../../gl/stickers/shell.js'
import { stuck } from '../../gl/stickers/state.js'
import { grid, vinyl } from '../../gl/stickers/sticker.js'

/** Every sticker on the case as one mesh, in the order they lie on top of each other. */
function wrap(list) {
  const pos = [], nor = [], flat = [], uv = [], index = [], p = [0, 0, 0], n = [0, 0, 0]
  list.forEach(({ id, side, x, y, turn, size }, rank) => {
    const g = grid(ART.get(id), 0.1), c = Math.cos(turn) * size, s = Math.sin(turn) * size, from = pos.length / 3, lift = 0.008 + rank * 0.002
    for (let i = 0; i < g.n; i++) {
      const a = g.base[i * 2], b = g.base[i * 2 + 1], fx = x + a * c - b * s, fy = y + a * s + b * c
      lay(fx, fy, side, p, n)
      pos.push(p[0] + n[0] * lift, p[1] + n[1] * lift, p[2] + n[2] * lift); nor.push(...n); flat.push(fx, fy, 0)
    }
    uv.push(...g.uv); for (const i of g.index) index.push(i + from)
  })
  const g = new THREE.BufferGeometry()
  for (const [name, a, k] of [['position', pos, 3], ['normal', nor, 3], ['aFlat', flat, 3], ['uv', uv, 2]]) g.setAttribute(name, new THREE.Float32BufferAttribute(a, k))
  g.setIndex(index)
  return g
}

const OUT = 0.6, IN = 0.05 // how far the trolley handle is out: standing in the room, and when the camera comes to look at the case

export default async ({ renderer, calm, turn }) => {
  const kase = await buildCase({ pull: OUT, plain: true, turn }), { object, body, hit } = kase
  const skin = vinyl(await pictures(true)); await turn()
  const stickers = new THREE.Mesh(wrap(stuck.list), skin.material); await turn()
  stickers.receiveShadow = true; body.add(stickers)
  let shown = stuck.version, yaw = 0, spin = 0, last = 0, fingers = 0
  return {
    object, hit,
    /** Sharper print for the close look. */
    async detail() { const { map } = await pictures(); await turn(); renderer.initTexture(map); skin.material.map = map },
    press(hit, st) { last = st.drag.x; spin = 0; fingers++; return true },
    release() { fingers = 0 },
    tap: () => fingers > 1, // one that comes down while another is turning the case does not open the page
    update(st) {
      if (shown !== stuck.version) { shown = stuck.version; stickers.geometry.dispose(); stickers.geometry = wrap(stuck.list) }
      const was = yaw
      if (st.held) {
        const by = (st.drag.x - last) * 0.0085; last = st.drag.x; yaw += by
        spin += (by / Math.max(st.dt, 1e-3) - spin) * (1 - Math.exp(-22 * st.dt))
      } else if (st.focus > 0.5) { yaw += spin * st.dt; spin *= calm ? 0 : Math.exp(-3.4 * st.dt); if (Math.abs(spin) < 1e-3) spin = 0 }
      else if (yaw) { // nobody looks at it any more: it goes back to how it stood
        spin = 0; yaw = Math.atan2(Math.sin(yaw), Math.cos(yaw)); yaw *= calm ? 0 : Math.exp(-3 * st.dt); if (Math.abs(yaw) < 1e-3) yaw = 0
      }
      const pull = kase.pull; kase.pull = OUT + (IN - OUT) * ease(clamp(st.focus * 1.25 - 0.15))
      if (yaw !== was) { kase.roll(yaw - was); object.rotation.y = yaw }
      return yaw !== was || pull !== kase.pull
    },
  }
}
