// The top bar lies on the picture. Its ink is dark, unless something dark has come to rest under it: then its left or right half turns light.
// Where neither ink can be read the whole way, a veil comes down behind that half, in the colour of what is clear there.
// Reading a picture back is slow, so it takes three looks per stop, each later than the last: things may still be arriving.
// In a room at night (`data-hour`) whatever no lamp reaches is black, and the stem of a plant swallows a letter: it looks twice as closely, and where a step cannot be read at all, that one is enough for the veil.
import { PHONE, is } from '../lib/screen.js'

const L = c => (c / 255) ** 2.2

/** `section`: a stage with one canvas. */
export function createInk(section) {
  const nav = document.querySelector('.nav'), gl = section.querySelector('.gl'), $ = q => nav.querySelector(q)
  /** What lies behind a part of the bar, in `n` steps from left to right: its colour, and the contrast of either ink on it. */
  function under(a, b, n) {
    const { left, top, height } = a.getBoundingClientRect(), width = b.getBoundingClientRect().right - left, k = gl.width / gl.clientWidth, g = document.createElement('canvas').getContext('2d')
    g.canvas.width = n; g.canvas.height = 1; g.imageSmoothingQuality = 'high'
    g.fillStyle = getComputedStyle(section).backgroundColor; g.fillRect(0, 0, n, 1)
    g.drawImage(gl, left * k, (top + height * 0.25) * k, width * k, height * 0.5 * k, 0, 0, n, 1)
    const d = g.getImageData(0, 0, n, 1).data
    return Array.from({ length: n }, (_, i) => {
      const rgb = [...d.slice(i * 4, i * 4 + 3)], l = 0.2126 * L(rgb[0]) + 0.7152 * L(rgb[1]) + 0.0722 * L(rgb[2]) + 0.05
      return { rgb, light: 0.98 / l, dark: l / 0.053 }
    })
  }
  function best(steps) {
    const sum = ink => steps.reduce((s, x) => s + Math.min(x[ink], 4.5), 0) // beyond 4.5 it does not get better
    return sum('light') > sum('dark') ? 'light' : 'dark'
  }
  function veil(steps, ink, night) {
    const clear = steps.filter(x => x[ink] > 3), lost = steps.length - clear.length + (night && steps.filter(x => x[ink] <= 2).length)
    return lost > 1 && clear.length > 0 && `rgb(${[0, 1, 2].map(i => Math.round(clear.reduce((s, x) => s + x.rgb[i], 0) / clear.length))})`
  }
  let mine = false // the veil belongs to the bar, and another picture may have asked for one meanwhile
  function look() {
    const night = section.dataset.hour === 'night', n = night ? 32 : 16, half = { mark: under($('.nav-mark'), $('.nav-mark'), n), menu: under($('nav'), $('.lang'), n) }, names = Object.keys(half)
    const one = night && is(PHONE) && best([...half.mark, ...half.menu]) // on a phone the whole bar has the ink of its left half (bar.js): with a lit wall there and the dark window on the right, both have to agree
    for (const n of names) { const ink = one || best(half[n]); half[n] = { ink, veil: veil(half[n], ink, night) } }
    section.style.setProperty('--nav', names.map(n => half[n].ink).join(' '))
    for (const n of names) if (half[n].veil) nav.style.setProperty('--veil-' + n, half[n].veil)
    nav.dataset.veil = names.filter(n => half[n].veil).join(' '); mine = true
  }
  function drop() { section.style.removeProperty('--nav'); if (mine) delete nav.dataset.veil; mine = false }

  let rest = 0, due = 0.25, was = false
  return {
    /** Every frame. `still`: the camera stands; `on`: there is a picture under the bar. */
    frame(still, on, dt) {
      on &&= section.classList.contains('is-ready') // an empty canvas says nothing
      if (!still || on !== was) { this.again(); was = on }
      if (still && on && gl.width && rest < due && (rest += dt) >= due) { look(); if (due < 6) due *= 5 }
    },
    /** What is under the bar has changed. */
    again() { if (rest) drop(); rest = 0; due = 0.25 },
  }
}
