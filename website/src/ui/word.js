// Giant words that always span the full width. Roboto Flex has a width axis, so the same word can be
// tall and condensed or low and wide without distortion; `squash` slides it from one to the other.
import bearings from './bearings.json'

const cache = new Map()
let probe = null // made when it is needed: opening/early.js also runs where there is no page

// Letter-spacing in em. Added by hand rather than measured: with letter-spacing set, Safari draws kerned text but measures it unkerned.
const TRACK = 0.008
const AXIS = [25, 40, 55, 70, 85, 100, 115, 130, 151]

/** Advance width of `text` per 1px of font size, at each step of the width axis. */
function widths(text, wght) {
  const key = wght + text
  if (!cache.has(key)) {
    probe ??= Object.assign(document.createElement('span'), { className: 'probe', lang: 'en' })
    if (!probe.isConnected) document.body.append(probe)
    probe.style.fontWeight = wght
    cache.set(key, AXIS.map(w => {
      probe.textContent = text
      probe.style.fontVariationSettings = `'wdth' ${w}`
      return probe.getBoundingClientRect().width / 200
    }))
  }
  return cache.get(key)
}
export const forget = () => cache.clear()
export const unset = el => { for (const k of ['fontSize', 'fontVariationSettings', 'marginInlineStart']) el.style[k] = '' }

/** Blank space left of the first and right of the last letter, in em, so the ink itself touches both margins. */
const side = (ch, right, wdth) => {
  const b = bearings[ch]; if (!b) return 0
  const o = right ? 1 : 0
  return wdth < 100 ? b[o] + (b[2 + o] - b[o]) * (wdth - 25) / 75 : b[2 + o] + (b[4 + o] - b[2 + o]) * (wdth - 100) / 51
}

const at = (text, wdth, wght) => {
  const t = widths(text, wght)
  let i = AXIS.findIndex(w => w >= wdth); if (i < 1) i = 1
  const f = (wdth - AXIS[i - 1]) / (AXIS[i] - AXIS[i - 1])
  return t[i - 1] + (t[i] - t[i - 1]) * f - side(text[0], false, wdth) - side(text.at(-1), true, wdth) + TRACK * (text.length - 1)
}

/** Font size and width-axis value that make `text` exactly `width` px wide and as close as possible to `cap` px tall. */
export function solve(text, width, cap, wght = 1000) {
  const CAP = 0.711 // cap height of Roboto Flex, in em
  let lo = AXIS[0], hi = AXIS.at(-1)
  const size = w => width / at(text, w, wght)
  if (size(lo) * CAP <= cap) return { size: size(lo), wdth: lo }
  if (size(hi) * CAP >= cap) return { size: size(hi), wdth: hi }
  for (let i = 0; i < 14; i++) { const m = (lo + hi) / 2; if (size(m) * CAP > cap) lo = m; else hi = m }
  return { size: size(hi), wdth: hi }
}

/** Lowest and tallest cap height at which `text` still spans `width`. */
export const range = (text, width) => [AXIS.at(-1), AXIS[0]].map(w => width / at(text, w, 1000) * 0.711)

export function setWord(el, width, cap) {
  const { size, wdth } = solve(el.dataset.word, width, cap, el.dataset.wght)
  if (el.dataset.wght) el.style.fontWeight = el.dataset.wght
  el.style.fontSize = size.toFixed(2) + 'px'
  el.style.fontVariationSettings = `'wdth' ${wdth.toFixed(2)}`
  el.style.marginInlineStart = (-side(el.dataset.word[0], false, wdth) * size).toFixed(2) + 'px'
  return size
}
