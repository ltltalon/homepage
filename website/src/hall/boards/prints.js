// The pictures on the boards. From afar they all come out of one small file. When the camera is about to arrive in a room its own are loaded, just as large as they will be on the screen, and they are let go again two rooms on.
import * as THREE from 'three'
import SIZE from '../../img.json' with { type: 'json' }
import { insist, file } from '../../lib/keep.js'
import ATLAS from './atlas.json' with { type: 'json' }

/** Corners of a picture in the small file, from its upper left one: [u0, v0, u1, v1], v down. */
export function small({ p, cut }) {
  const [x, y, w, h] = ATLAS.at[p], [W, H] = ATLAS.size, e = 0.5
  return [(x + e + cut[0] * (w - e * 2)) / W, (y + e + cut[1] * (h - e * 2)) / H, (x + e + cut[2] * (w - e * 2)) / W, (y + e + cut[3] * (h - e * 2)) / H]
}

const dress = t => Object.assign(t, { colorSpace: THREE.SRGBColorSpace, anisotropy: 8, flipY: false, needsUpdate: true })
/** The look of a print: on a board it is lit like everything else; `paint`: on the wall itself only its ink is there, and the wall shows through. */
export const print = (map, paint) => (paint
  ? new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false, blending: THREE.MultiplyBlending, premultipliedAlpha: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })
  : new THREE.MeshStandardMaterial({ map, roughness: 0.82 }))

export const smallOnes = async () => dress(await insist(() => new THREE.TextureLoader().loadAsync(`${import.meta.env.BASE_URL}models/hall/boards.webp`)))

/** A picture `wide` px wide, no larger than it is. */
export async function large(p, wide) {
  const [w, h] = SIZE[p], k = Math.min(1, Math.ceil(wide / 64) * 64 / w), blob = await (await file(`${import.meta.env.BASE_URL}img/${p}.webp`)).blob()
  const size = { resizeWidth: Math.round(w * k), resizeHeight: Math.round(h * k), resizeQuality: 'high' }
  const image = await createImageBitmap(blob, k < 1 ? size : {}).catch(() => createImageBitmap(blob))
  const map = dress(new THREE.Texture(image)); map.onUpdate = () => { image.close?.(); map.onUpdate = null } // the graphics card has it now
  return map
}
