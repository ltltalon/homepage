// How the thing on the first stage of a page makes its entrance: it comes up from under the edge of the screen, turning, and settles like something that has a weight.
// It hangs on a spring, and the page moves the other end. So it can be called back at any moment, and swings on a little when the page stands already.
import { Quaternion, Vector3 } from 'three'

const SPRING = 110, DAMP = 12.5 // about one swing past its place
const LOW = 1.06, TURN = -0.95 // screens it starts below its place, and how far it is turned away there
const UP = new Vector3(0, 1, 0)

export function createEntry(stage) {
  let x = 0, v = 0, goal = 0 // 1: out of sight, 0: in its place
  let low = LOW, away = 0, w = 0, from = [0, 1] // 1: where `nudge` has put it, 0: in its place
  let ahead = false
  const at = new Vector3(), way = new Quaternion()
  /** What hangs into the picture from above ends where the picture does. */
  const cut = y => { stage.canvas.style.clipPath = y > 0 ? `inset(${y.toFixed(1)}px 0 0)` : '' }
  /** On its way it passes in front of the words, which are printed on the page. An empty canvas does not, nor one that stands still: there are links among them. */
  const pass = () => { const on = !!stage.view && x > 0.05; if (on !== ahead) { ahead = on; stage.canvas.style.zIndex = on ? 1 : '' } }
  function pose({ camera }, st) {
    const h = Math.min(st.dt, 0.05) / 4
    for (let i = 0; i < 4; i++) { v += ((goal - x) * SPRING - v * DAMP) * h; x += v * h; w -= (away * SPRING + w * DAMP) * h; away += w * h }
    if (!goal && [x, away].every(v => Math.abs(v) < 3e-4) && Math.abs(v) + Math.abs(w) < 3e-3) { x = v = away = w = 0; stage.pose = null; pass(); cut(0); stage.canvas.style.transition = ''; return }
    // it is the camera that goes round, and shifts its picture: the stage itself knows nothing of it
    at.copy(camera.position); way.copy(camera.quaternion)
    const down = x * low * st.h + away * from[0], show = () => { camera.updateProjectionMatrix(); camera.updateMatrixWorld() }
    camera.position.applyAxisAngle(UP, TURN * x); camera.rotateOnWorldAxis(UP, TURN * x)
    camera.zoom = 1 + away * (from[1] - 1)
    if (camera.view) camera.view.offsetY -= down
    show(); pass(); cut(x * low * st.h)
    return () => { camera.position.copy(at); camera.quaternion.copy(way); camera.zoom = 1; if (camera.view) camera.view.offsetY += down; show() }
  }
  return {
    /** Puts it somewhere at once. */
    set(place) { x = goal = place; v = away = w = 0; stage.pose = place ? pose : null; stage.canvas.style.transition = place ? 'none' : ''; pass(); cut(place * 1e4) }, // it need not fade in as well
    /** Moves the end of the spring. */
    to(place) { goal = place; if (goal || x) stage.pose = pose },
    /** It stands `px` too low, `size` times as large, and goes to its place from there. */
    nudge(px, size) { if (Math.abs(px) > 0.5 || Math.abs(size - 1) > 1e-3) { from = [px, size]; away = 1; w = 0; stage.pose = pose } },
    /** Where the upper end of its picture is, in screens from the top: it need not start any lower than that takes. */
    crown(y) { low = Math.min(LOW, 1.05 - y) },
  }
}
