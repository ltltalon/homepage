// The delivery robot again, as a side elevation. After the last room it has driven out through the left wall of the building (hall/way.js), and it comes into the index
// from the right, still going left. It pushes the title of number 0 together, its own project, and parks at the end of the line. Measures as in hall/robot.js, 100 units to 10 cm, nose to the left.
// No imports: the drawing is printed at build time, where there is no browser.
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t

const LONG = 331, HIGH = 305, TALL = 193 // length, height with the flag, height of the closed lid, which is as tall as a letter
const HINGE = '282 139', WIDE = 48 /* degrees */, WHEELS = [50, 146, 242], R = 44

const dots = [0, 1, 2, 3, 4].map(k => `<circle cx="${(Math.cos(k * 1.2566) * 19).toFixed(1)}" cy="${(Math.sin(k * 1.2566) * 19).toFixed(1)}" r="4.6" fill="${k ? '#120806' : '#ff4a1c'}"/>`).join('')
const tower = (x, w, h) => `<path d="M${x} 150v${-h}h${w * 0.4}v-6h${w * 0.6}v${h + 6}z"/>`

export const GUIDE = `<svg class="guide" viewBox="0 0 ${LONG} ${HIGH}" aria-hidden="true">
<path d="M279 208V3" stroke="#120806" stroke-width="5"/><path d="M279 5l68 19-68 20z" fill="#ff4a1c"/>
<g stroke="#120806" stroke-width="4"><path d="M288 205l5-132h26l-5 132z" fill="#fff"/><path d="M304 205l7-152h25l-7 152z" fill="#9cc8d8"/></g>
<path d="M283 193h46v36q0 6-6 6h-40z" fill="#120806"/><path d="M21 226h250v27H21z" fill="#120806"/>
<g class="guide-body">
<g class="guide-town" transform="translate(0 72)" fill="#fff" stroke="#120806" stroke-width="4" stroke-linejoin="round">${[[28, 30, 34], [66, 34, 52], [108, 30, 44], [146, 34, 66], [188, 34, 74], [230, 32, 58]].map(a => tower(...a)).join('')}</g>
<path d="M12 141H280q10 0 9 10l-10 70q-2 11-13 11H27q-11 0-13-11L3 151q-1-10 9-10z" fill="#ff4a1c"/>
<path d="M4 158l7 48 7 0-3-48z" fill="#120806"/><path d="M73 183h62M73 196h62" stroke="#120806" stroke-width="5.5"/>
<path fill="#fff" fill-rule="evenodd" d="M165 183a23 30 0 1 0 46 0a23 30 0 1 0-46 0zM180.500 183a7.500 15 0 1 0 15 0a7.500 15 0 1 0-15 0z"/>
<path class="guide-lid" d="M10 112H282q9 0 9 9v8q0 9-9 9H10q-9 0-9-9v-8q0-9 9-9z" fill="#ff4a1c"/>
</g>
${WHEELS.map(x => `<g transform="translate(${x} ${HIGH - R})"><g class="guide-wheel"><circle r="${R}" fill="#120806"/><circle r="28" fill="#fff"/>${dots}</g></g>`).join('')}
</svg>`

/** How much of the line it takes, in cap heights: itself, and the room it leaves to the letters. */
export const NEEDS = (LONG + 42) / TALL

export function createGuide(svg) {
  const wheels = [...svg.querySelectorAll('.guide-wheel')], lid = svg.querySelector('.guide-lid'), town = svg.querySelector('.guide-town'), body = svg.querySelector('.guide-body')
  let open = 0, was = null, dip = 0, speed = 0, scale = 1
  return {
    /** Where its nose is, on a line `width` wide with letters `cap` tall. `e`: 0 still outside, 1 parked. `out`: from the end of the line to the edge of the screen. */
    nose: (e, width, cap, out) => lerp(width + out, width - LONG / TALL * cap, e),
    /** `x`: its nose, `y`: the line it stands on. */
    set(x, y, cap, dt) {
      const k = scale = cap / TALL
      svg.style.transform = `translate(${x.toFixed(2)}px, ${(y - HIGH * k).toFixed(2)}px) scale(${k.toFixed(4)})`
      const turn = x / (R * k) * 180 / Math.PI
      for (const w of wheels) w.setAttribute('transform', `rotate(${turn.toFixed(1)})`)
      // the body leans into the brakes and swings back
      const v = was === null || !dt ? 0 : (x - was) / k / dt; was = x
      const push = clamp((v - speed) / 900, -4, 4); speed = v
      dip += (push - dip) * 0.35
      body.setAttribute('transform', `rotate(${dip.toFixed(2)} 146 240)`)
      return Math.abs(dip) > 0.02 || Math.abs(v) > 1
    },
    /** Opens the lid while somebody points at the line, as far as the `room` above the letters allows (px). True as long as it moves. */
    lid(on, dt, room = 1e4) {
      const goal = on ? clamp(Math.asin(clamp((room / scale + 7) / 281, 0, 1)) * 180 / Math.PI / WIDE, 0, 1) : 0
      if (Math.abs(goal - open) < 0.002 && open === goal) return false
      const next = open + (goal - open) * (1 - Math.exp(-11 * dt))
      open = Math.abs(goal - next) < 0.002 ? goal : next
      lid.setAttribute('transform', `rotate(${(open * WIDE).toFixed(2)} ${HINGE})`)
      town.setAttribute('transform', `translate(0 ${((1 - open) * 72).toFixed(1)})`)
      return true
    },
  }
}
