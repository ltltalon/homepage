// The crank toy as it stands on the desk. The files hold six rigid parts: the box, the crankshaft and the four heads, reduced to what can be seen.
// Turning the shaft is all it takes; every head sits on a crank of its own, a quarter turn after the one before.
import * as THREE from 'three'
import { model, shadows } from './engine.js'

// what the parts are made of, by column: colour (linear), metalness, roughness. The files name a column (u) and how open each point lies (v).
// The navy has a little less green in it than the real one: what the desk throws back at its front is the yellow of wood, and that would turn it into petrol.
const MADE = [[0.0062, 0.0155, 0.058, 0, 0.5], [0.753, 0.624, 0.371, 0.85, 0.28], [0.753, 0.624, 0.371, 0.63, 0.28], [0.63, 0.612, 0.56, 0, 0.6], [0.0056, 0.0125, 0.046, 0, 0.7]]
const THROW = 0.08, PHASE = [1, 2, 3, 4].map(k => k * Math.PI / 2) // the cranks lift by 8 mm

let made
function material() {
  if (made) return made
  const W = 8, H = 32, colour = new Uint16Array(W * H * 4), rest = new Uint8Array(W * 4) // half floats: few phones can blend between full ones, and the shade would come out in stripes
  for (let x = 0; x < W; x++) {
    const [r, g, b, metal, rough] = MADE[Math.min(x, MADE.length - 1)]
    rest.set([255, rough * 255, metal * 255, 255], x * 4)
    // light that bounces around in a corner takes on the colour of the thing, so the shade is not simply darker
    for (let y = 0; y < H; y++) { const o = (y + 0.5) / H, shade = c => c * Math.pow(o, 1.25 - 0.45 * Math.sqrt(c)); colour.set([shade(r), shade(g), shade(b), 1].map(v => THREE.DataUtils.toHalfFloat(v)), (y * W + x) * 4) }
  }
  const table = (data, h, type) => { const t = new THREE.DataTexture(data, W, h, THREE.RGBAFormat, type); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t }
  const mr = table(rest, 1, THREE.UnsignedByteType)
  return (made = new THREE.MeshStandardMaterial({ map: table(colour, H, THREE.HalfFloatType), metalness: 1, roughness: 1, metalnessMap: mr, roughnessMap: mr }))
}

/** `name`: 'rushmore-far' or 'rushmore-near'. */
export async function toy(name) {
  const object = (await model(name)).scene
  object.traverse(o => { if (o.isMesh) o.material = material() })
  shadows(object)
  const part = n => object.getObjectByName(n), shaft = part('shaft'), heads = [0, 1, 2, 3].map(i => part('head' + i))
  for (const h of heads) shadows(h, true, false) // their own shade is baked in; a shadow map this wide draws stripes on something this small and round
  return {
    object, shaft, heads,
    /** Turns the crank to `a`, in radians. */
    turn(a) {
      shaft.rotation.x = a
      heads.forEach((h, i) => { h.position.y = THROW * (Math.sin(a + PHASE[i]) - Math.sin(PHASE[i])) })
    },
  }
}
