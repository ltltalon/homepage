// How the lines of the opening are written down: as text, a digit or two for every number, so that they come with the page itself. Used by tools/drawing.mjs to write them and by draw.js to read them.
import { STOPS } from '../desk/layout.js'

const DIGITS = "#%&()*+,-./0123456789:;=?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[]^_abcdefghijklmnopqrstuvwxyz{|}~", HALF = DIGITS.length / 2 // the upper half says that more follows

/** A whole number as digits: small ones, above or below zero, take only one. */
export function code(v) {
  let s = ''
  for (v = v < 0 ? -2 * v - 1 : 2 * v; v >= HALF; v = Math.floor(v / HALF)) s += DIGITS[HALF + v % HALF]
  return s + DIGITS[v]
}
/** Reads them one after the other. */
export function reader(text) {
  const worth = new Uint8Array(128); [...DIGITS].forEach((d, i) => { worth[d.charCodeAt(0)] = i })
  let i = 0
  return () => {
    let v = 0, k = 1, d
    do { d = worth[text.charCodeAt(i++)]; v += (d % HALF) * k; k *= HALF } while (d >= HALF)
    return v % 2 ? -(v + 1) / 2 : v / 2
  }
}

const { look: LOOK, az, el } = STOPS[0], RAD = Math.PI / 180, [sa, ca, se, ce] = [Math.sin(az * RAD), Math.cos(az * RAD), Math.sin(el * RAD), Math.cos(el * RAD)]
/** A point of the room as the camera of the first picture has it: across, up, and towards the camera, from the point it looks at. */
export const turned = ([x, y, z]) => { x -= LOOK[0]; y -= LOOK[1]; z -= LOOK[2]; return [ca * x - sa * z, -sa * se * x + ce * y - ca * se * z, sa * ce * x + se * y + ca * ce * z] }
