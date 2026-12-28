// The top bar lies on the picture. Its ink is dark, unless something dark has come to rest under it: then its left or right half turns light.
// Where neither ink can be read the whole way, a veil comes down behind that half, in the colour of what is clear there.
// Reading a picture back is slow, so it takes three looks per stop, each later than the last: things may still be arriving.
const L = c => (c / 255) ** 2.2

/** `section`: a stage with one canvas. */
export function createInk(section) {
  const nav = document.querySelector('.nav'), gl = section.querySelector('.gl'), $ = q => nav.querySelector(q)
  function under(a, b) {
    const { left, top, height } = a.getBoundingClientRect(), width = b.getBoundingClientRect().right - left, k = gl.width / gl.clientWidth, g = document.createElement('canvas').getContext('2d')
    g.canvas.width = 16; g.canvas.height = 1; g.imageSmoothingQuality = 'high'
    g.fillStyle = getComputedStyle(section).backgroundColor; g.fillRect(0, 0, 16, 1)
    g.drawImage(gl, left * k, (top + height * 0.25) * k, width * k, height * 0.5 * k, 0, 0, 16, 1)
    const d = g.getImageData(0, 0, 16, 1).data, look = Array.from({ length: 16 }, (_, i) => {
      const rgb = [...d.slice(i * 4, i * 4 + 3)], l = 0.2126 * L(rgb[0]) + 0.7152 * L(rgb[1]) + 0.0722 * L(rgb[2]) + 0.05
      return { rgb, light: 0.98 / l, dark: l / 0.053 } // contrast of either ink on it
    })
    const sum = ink => look.reduce((s, x) => s + Math.min(x[ink], 4.5), 0) // beyond 4.5 it does not get better
    const ink = sum('light') > sum('dark') ? 'light' : 'dark', clear = look.filter(x => x[ink] > 3)
    return { ink, veil: clear.length < 15 && clear.length > 0 && `rgb(${[0, 1, 2].map(i => Math.round(clear.reduce((s, x) => s + x.rgb[i], 0) / clear.length))})` }
  }
  let mine = false // the veil belongs to the bar, and another picture may have asked for one meanwhile
  function look() {
    const half = { mark: under($('.nav-mark'), $('.nav-mark')), menu: under($('nav'), $('.lang')) }, names = Object.keys(half)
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
