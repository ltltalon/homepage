// How far back a camera has to stand for something to fill its part of the screen, in plain numbers: the opening draws the room before three is there.
const RAD = Math.PI / 180

/** The picture of a camera that looks at `look` from `d` away, turned to the side by `az` and up by `el`, in radians. What it gives takes a point into that picture, in px from its middle. `k`: px per unit at a distance of 1. */
export function eye([lx, ly, lz], az, el, d, k) {
  const sa = Math.sin(az), ca = Math.cos(az), se = Math.sin(el), ce = Math.cos(el)
  return (x, y, z, out) => {
    x -= lx; y -= ly; z -= lz
    const near = k / (d - sa * ce * x - se * y - ca * ce * z)
    out[0] = (ca * x - sa * z) * near; out[1] = (sa * se * x - ce * y + ca * se * z) * near
    return out
  }
}
/** Px per unit at a distance of 1, for a picture `h` px high. */
export const scale = (h, fov) => h / 2 / Math.tan(fov / 2 * RAD)

/**
 * Steps back until all the `corners` fit `box`, a part of the screen in px, and shifts the picture so that they sit there: standing on its lower edge if it is `low`, else hanging from its upper one.
 * Gives the distance `d` and the shift, `sx` and `sy`.
 */
export function fit(box, { look, az, el, fov, from = 90 }, { w, h }, corners) {
  const k = scale(h, fov), o = [0, 0]
  let d = from, x0, x1, y0, y1
  for (let n = 0; n < 4; n++) {
    const at = eye(look, az * RAD, el * RAD, d, k); x0 = y0 = 1e9; x1 = y1 = -1e9
    for (const c of corners) { at(...c, o); x0 = Math.min(x0, o[0]); x1 = Math.max(x1, o[0]); y0 = Math.min(y0, o[1]); y1 = Math.max(y1, o[1]) }
    if (n < 3) d *= Math.max((x1 - x0) / (box.x1 - box.x0), (y1 - y0) / (box.y1 - box.y0))
  }
  return { d, sx: (box.x0 + box.x1 - w) / 2 - (x0 + x1) / 2, sy: (box.low ? box.y1 - y1 : box.y0 - y0) - h / 2 }
}
