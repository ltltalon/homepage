// The page around the room, at any time of the day: its colour, the big name on it, and the little disc between the two words of the button.
// In the evening a shadow comes in from the right, where the sun goes down, and what it has passed keeps the blue that sinks out of the page. In the morning the light comes from the left.
// Only while the time changes is any of this written into the page. By day and by night the styles hold: styles/desk.css.
import { clamp, ease, lerp, span } from '../gl/engine.js'

const L = c => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4), S = c => 255 * (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055)
/** Colours on the way: [when, '#…'], …. Mixed as light; mixed as numbers they would go through mud. */
function dyes(...stops) {
  const list = stops.map(([at, c]) => [at, [1, 3, 5].map(i => L(parseInt(c.slice(i, i + 2), 16) / 255))])
  return at => {
    let i = 0
    while (i < list.length - 2 && at > list[i + 1][0]) i++
    const [a, x] = list[i], [b, y] = list[i + 1], t = clamp((at - a) / (b - a))
    return `rgb(${x.map((c, n) => S(lerp(c, y[n], t)).toFixed(1)).join(' ')})`
  }
}
const CHALK = '#fff6ec', BLUE = '#002fa7', INK = '#120806'
// first the evening, then the morning
const GROUND = [dyes([0, BLUE], [0.4, '#0a2383'], [0.72, '#11123f'], [1, INK]), dyes([0, BLUE], [0.3, '#1c3ca4'], [0.66, '#231f58'], [1, INK])] // by how much of it is ink
const SUN = [dyes([0.04, CHALK], [0.26, '#ffdca6'], [0.42, '#ffab5e'], [0.58, '#ff4a1c']), dyes([1.28, '#ff8f7a'], [1.42, '#ffb79c'], [1.58, '#ffe2cf'], [1.78, CHALK])] // the colour of what is still in the sun, or already
const EDGE = [p => 1 - span(p, 0.2, 0.62), p => span(p, 1.26, 1.66)], LEAN = [106, 74] // how much of the name that is, from the left; the edge leans the way the light falls

/** The sun, and the moon that is left of it when something round has moved in front: `k` from 0 to 1. */
function disc(k) {
  const r = 4.7, bite = 4.3, d = lerp(r + bite, 2.9, ease(k))
  if (d > r + bite - 0.02) return `M0-${r}A${r} ${r} 0 1 1 0 ${r}A${r} ${r} 0 1 1 0-${r}Z`
  const a = (d * d + r * r - bite * bite) / 2 / d, h = Math.sqrt(r * r - a * a), c = Math.cos(0.6), s = Math.sin(-0.6), move = 1.1 * ease(k) // what is left moves into the middle
  const at = (x, y) => `${(x * c - y * s + move * c).toFixed(2)} ${(x * s + y * c + move * s).toFixed(2)}`
  return `M${at(a, h)}A${r} ${r} 0 ${a > 0 ? 1 : 0} 1 ${at(a, -h)}A${bite} ${bite} 0 ${d < a ? 1 : 0} 0 ${at(a, h)}Z`
}

export function createPaper(section, hours) {
  const name = section.querySelector('.desk-word .fit'), path = section.querySelector('.hour path'), theme = document.querySelector('meta[name="theme-color"]'), plain = theme?.content
  let was = -1, over = false
  return {
    /** Every frame. `here`: the top of the screen shows this part of the page. What the browser paints around the page then goes along. */
    frame(here) {
      const { p, ink } = hours.now
      if (p === was && here === over) return
      const day = p === 0, rest = day || p === 1, i = +(p > 1), ground = rest ? '' : GROUND[i](ink)
      if (p !== was) {
        section.dataset.hour = ink > 0.5 ? 'night' : 'day'
        section.style.background = ground; name.classList.toggle('is-turning', !rest)
        if (rest) name.style.backgroundImage = ''; else { const x = (ease(EDGE[i](p)) * 100).toFixed(2); name.style.backgroundImage = `linear-gradient(${LEAN[i]}deg, ${SUN[i](p)} ${x}%, ${BLUE} calc(${x}% + 1px))` }
        path.setAttribute('d', disc(p <= 1 ? clamp(p / 0.86) : clamp((1.8 - p) / 0.75)))
      }
      const around = here && !day ? ground || INK : ''
      document.body.style.background = around; if (theme) theme.content = around || plain
      was = p; over = here
    },
  }
}
