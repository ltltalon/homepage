// The stickers themselves: where each one lies in the picture, how large it is, and how far any point of it is from its cut edge.
import * as THREE from 'three'
import { insist, keeper } from '../../lib/keep.js'
import ATLAS from './atlas.json' with { type: 'json' }

const { size: [W, H], unit, reach, list } = ATLAS
/** How far from its cut edge a sticker still knows the distance to it. The clear margin around the art is this wide. */
export const REACH = reach

/** `w`, `h`: size with the clear margin. `hull`: the outline, as seen from the middle. `uv`: place in the picture, as [left, bottom, width, height]. */
export const ART = new Map(list.map(a => [a.id, {
  id: a.id, w: a.w / unit, h: a.h / unit, hull: a.hull,
  uv: [a.x / W, 1 - (a.y + a.h) / H, a.w / W, a.h / H],
  far: Math.max(...a.hull.map(p => Math.hypot(...p))),
}]))

const picture = async (name, color) => {
  const t = await insist(() => new THREE.TextureLoader().loadAsync(`${import.meta.env.BASE_URL}stickers/${name}.webp`))
  if (color) t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}
const keep = keeper()
/** The two pictures every sticker is drawn with. `small` is enough for the desk. */
export const pictures = small => keep(small ? 'small' : 'full', async () => {
  const [map, cut] = await Promise.all([picture(small ? 'art-small' : 'art', true), keep('cut', () => picture('cut'))])
  return { map, cut }
})

let field = null, fw = 0, fh = 0
/** Reads the distances into memory, for `edge` below. */
export async function measureCuts() {
  if (field) return
  const { cut } = await pictures(), c = document.createElement('canvas')
  fw = c.width = cut.image.width; fh = c.height = cut.image.height
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(cut.image, 0, 0)
  const px = g.getImageData(0, 0, fw, fh).data
  field = new Uint8Array(fw * fh); for (let i = 0; i < field.length; i++) field[i] = px[i * 4]
}
/** How far inside its cut edge a point of a sticker lies; negative outside. `x`, `y`: from the middle, at size 1. */
export function edge({ w, h, uv: [u, v, uw, vh] }, x, y) {
  const a = x / w + 0.5, b = y / h + 0.5
  if (a < 0 || a > 1 || b < 0 || b > 1) return -reach
  const i = Math.min(fw - 1, Math.floor((u + a * uw) * fw)), j = Math.min(fh - 1, Math.floor((1 - v - b * vh) * fh))
  return (field[j * fw + i] / 255 - 0.5) * 2 * reach
}
