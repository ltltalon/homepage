// The line between before and now on the project page: a thin rod with a grip in the middle. The grip follows the hand, the ends come after it
// and swing a little when it stops. It can be moved with the mouse, a finger or the keyboard, and stays where it has been put.
import { clamp, damp, ease, lerp, span } from '../engine.js'

const SWAY = 0.07 // how far it wanders from the middle by itself, in widths of the window
const STIFF = 190, DRAG = 6.2, MOST = 120 // the ends: how hard they are pulled along, what slows them down, how far behind they can be, in pixels
const HALF = 130 // half the width of the drawing that holds the bent part

/** `$`: finds an element of the stage. `words()`: [name of the left side, name of the right side]. */
export function createLine($, { calm, words }) {
  const dark = $('.ba-was'), bow = $('.ba-bow'), rod = $('.ba-line'), slider = $('.ba-line input'), handle = $('.ba-grip'), canvas = $('canvas.gl'), paths = [bow.querySelector('path'), rod.querySelector('.ba-rod path')]
  let W = 1, low = 1, grip = 1, x = 0, tip = 0, v = 0, bend = 0, drawn = null, mine = null, sway = 0, from = null, said = ''
  const edge = () => 34 / W // the grip never leaves the window
  const put = to => { mine = clamp(to, edge(), 1 - edge()) }
  /** Writes the place of the line into the slider, for the keyboard and for screen readers. */
  function tell(n = Math.round(clamp(((mine ?? x / W) - edge()) / (1 - 2 * edge())) * 50) * 2) {
    const [a, b] = words(), text = `${a} ${n}%, ${b} ${100 - n}%`
    if (text !== said) { said = text; slider.value = n; slider.setAttribute('aria-valuetext', text) }
  }
  slider.addEventListener('input', () => { const n = +slider.value; put(lerp(edge(), 1 - edge(), n / 100)); tell(n) })
  slider.addEventListener('focus', () => { if (mine === null) put(x / W); tell() }) // it does not wander off while somebody is at it
  // the grip can lie on the program, where the picture below does not hear the pointer
  handle.addEventListener('pointerdown', e => canvas.dispatchEvent(new PointerEvent(e.type, e)))

  const line = {
    /** Where it is, in pixels from the left: the grip, the ends, and any height in between. */
    get x() { return x }, get tip() { return x + bend }, get bend() { return bend }, get grip() { return grip },
    at: y => x + bend * ((y - grip) / (y < grip ? grip : low - grip)) ** 2,
    /** `w`: width of the window. `h`: height of the picture, down to the strip. */
    resize(w, h) {
      if (W > 1) x = tip = (x / W) * w; else x = tip = calm ? w / 2 : 0
      W = w; low = h; grip = Math.round(h * 0.52); drawn = null
      for (const el of [bow, rod.querySelector('.ba-rod')]) { el.setAttribute('viewBox', `${-HALF} 0 ${HALF * 2} ${low}`); el.style.height = low + 'px' }
      rod.style.setProperty('--grip', grip + 'px'); tell()
    },
    press(st) { from = { x: st.drag.x, y: st.drag.y, at: ((st.pointer.x + 1) / 2) * W, on: false } },
    release() { if (from?.on) tell(); from = null },
    tap(st) { put((st.pointer.x + 1) / 2); tell() },
    /** `enter`: how much of the stage has come into view. The line comes in from the left edge with it, and brings the old side along. */
    update(st, dt) {
      if (from && st.drag.on) { // only a movement to the side counts, up and down is for the page
        const dx = st.drag.x - from.x, dy = st.drag.y - from.y
        if (Math.abs(dx) > 5 && Math.abs(dx) > Math.abs(dy)) from.on = true
        if (from.on) put((from.at + dx) / W) // `pointer` would also follow a second finger
      }
      let goal = mine ?? 0.5
      if (mine === null && !calm) { sway += dt; goal = lerp(-0.02, 0.5 + SWAY * Math.sin(sway * 0.55), ease(span(st.enter, 0.3, 1))); tell() }
      x = damp(x, goal * W, from?.on ? 32 : 6.5, dt)
      if (calm) tip = x
      else for (let i = 0; i < 3; i++) { v += ((x - tip) * STIFF - v * DRAG) * (dt / 3); tip += v * (dt / 3) }
      bend = MOST * Math.tanh((tip - x) / MOST)
      rod.classList.toggle('is-held', !!from?.on)
      dark.style.transform = `scaleX(${Math.max(0, x - HALF + 1) / W})`
      bow.style.transform = rod.style.transform = `translateX(${x.toFixed(2)}px)`
      const b = Math.abs(bend) < 0.2 ? 0 : +bend.toFixed(1)
      if (b === drawn) return
      drawn = b
      const curve = `${b} 0Q0 ${grip / 2} 0 ${grip}Q0 ${(grip + low) / 2} ${b} ${low}` // the same curve as `at`
      paths[0].setAttribute('d', `M${-HALF} 0L${curve}H${-HALF}Z`); paths[1].setAttribute('d', 'M' + curve)
    },
  }
  return line
}
