// How a page of drawings comes and goes; the shell runs these like the movements in move.js.
// Out of the deck, or the index: the title that was clicked is the upper edge of the page, and pulls it up behind it. Closing lets it down again.
// Out of a room of the exhibition: there is no such title yet, so it is let down from the upper edge of the growing card, and the page hangs below it.
// On to the next building: the boards of the deck once more. The left one goes up, the right one goes down, and the title crosses over,
// from the foot of one page to the head of the next.
import { setLine } from '../arch/line.js'
import { clamp, ease, easeIO, lerp } from '../gl/engine.js'
import { setWord } from '../ui/word.js'
import { createWords, opened, shift } from './move.js'

const SPLIT = 0.44 // where the boards are cut, as in the deck
const CAP = 0.711 // height of a capital, in em

/** The lines of a title that show (one on wide screens, several on phones), and how tall their letters are. */
const linesOf = el => [...el.querySelectorAll('.fit')].filter(f => f.offsetParent).map(el => ({ el, cap: parseFloat(getComputedStyle(el).fontSize) * CAP }))
const topOf = el => el.getBoundingClientRect().top

/** Up out of the deck, and back down. `card`: the band of a sheet, or a line of the index. */
export function createRise({ box, leaf, size, card }) {
  const root = leaf.el, head = root.querySelector('.dt-head'), title = head.querySelector('.dt-title'), rest = [...root.querySelectorAll('.dt-grid, .dt-next')]
  const width = size.vw - size.gut * 2, high = box.clientHeight, scroll = leaf.y, lines = linesOf(head), from = linesOf(card), same = from.length === lines.length
  const r = card.getBoundingClientRect(), full = parseFloat(getComputedStyle(head).paddingTop), pad = same ? topOf(from[0].el) - r.top : full, caps = (same ? from : lines).map(l => l.cap)
  const meta = card.querySelector('.sp-meta'), facts = meta?.cloneNode(true)
  if (facts) { facts.classList.add('dt-meta'); facts.style.top = topOf(meta) - r.top + 'px'; head.append(facts) }
  // Closed from further down, where the title is out of sight: only the band comes back, from above, over whatever is there.
  const low = title.getBoundingClientRect().bottom, band = low < 20 && low - topOf(head) + 24
  if (band) head.style.clipPath = `inset(0 0 ${head.offsetHeight - band}px)`
  return {
    time: 0.85,
    place(k) {
      const o = 1 - k, edge = r.top * o
      box.style.clipPath = `inset(${edge.toFixed(2)}px ${((size.vw - r.right) * o).toFixed(2)}px ${((high - r.bottom) * o).toFixed(2)}px ${(r.left * o).toFixed(2)}px)`
      head.style.paddingTop = lerp(pad, full, k).toFixed(2) + 'px'
      lines.forEach((l, i) => setLine(l.el, width, lerp(caps[i], l.cap, k))) // in a low window the two words of a line in the index stand apart
      if (facts) facts.style.opacity = clamp(1 - k * 5)
      shift(head, band ? edge + scroll - band * easeIO(clamp((k - 0.35) / 0.65)) : edge + scroll * o)
      for (const el of rest) shift(el, band ? edge : edge + scroll * o)
    },
    drop() {
      facts?.remove(); box.style.clipPath = head.style.paddingTop = head.style.clipPath = ''
      for (const el of [head, ...rest]) el.style.transform = ''
      for (const l of lines) setLine(l.el, width, l.cap)
    },
  }
}

/** Out of the card of a room, and back into it. */
export function createHang({ box, leaf, layer, size, card }) {
  const root = leaf.el, head = root.querySelector('.dt-head'), rest = [...root.querySelectorAll('.dt-grid, .dt-next')], lines = linesOf(head)
  const view = opened(card, size), pad = parseFloat(getComputedStyle(card).paddingLeft), title = head.querySelector('.dt-title'), facts = head.querySelector('.dt-facts'), about = card.querySelector('p')
  const from = topOf(about), to = topOf(facts), top = topOf(title), high = title.offsetHeight, gaps = high - lines.reduce((sum, l) => sum + l.cap, 0)
  const text = createWords([[card.querySelector('h3')], [about, facts.firstElementChild], [card.querySelector('.card-go')]], layer)
  title.style.height = high + 'px'
  return {
    time: 0.85,
    place(k) {
      const w = view(k), side = lerp(pad, size.gut, k), x = w.left + side - size.gut, y = lerp(from, to, k)
      box.style.clipPath = w.css
      for (const l of lines) setLine(l.el, w.wide - side * 2, l.cap * lerp(0.42, 1, k))
      const tall = lines.reduce((sum, l) => sum + parseFloat(l.el.style.fontSize) * CAP, gaps)
      shift(title, lerp(w.top - 10, y - (to - top - high), ease(clamp(k * 1.15))) - tall - top, x)
      for (const el of [facts, ...rest]) shift(el, y - to, x)
      text.place(k, 0, y - from)
    },
    drop() {
      text.drop(); box.style.clipPath = title.style.height = ''
      for (const el of [title, facts, ...rest]) el.style.transform = ''
      for (const l of lines) setLine(l.el, size.vw - size.gut * 2, l.cap)
    },
  }
}

/** From the foot of one page, `a`, to the head of the next, `b`. */
export function createTurn({ a, b, layer, bar, size }) {
  const { vw, vh, gut } = size, link = a.el.querySelector('.dt-next'), r = link.getBoundingClientRect(), split = Math.round(vw * SPLIT)
  // what is on the screen of the one page
  const old = document.createElement('div')
  for (const el of a.el.querySelectorAll('.dt-head, .dt-pic')) {
    const q = el.getBoundingClientRect()
    if (q.bottom < 0 || q.top > vh) continue
    const copy = el.cloneNode(true)
    copy.style.cssText += `;position:absolute;margin:0;left:${q.left}px;top:${q.top}px;width:${q.width}px`
    old.append(copy)
  }
  // and the first screen of the other
  const page = document.createElement('div')
  page.className = 'turn-page'; page.style.cssText = link.style.cssText
  for (const el of b.el.querySelectorAll('.dt-head, .dt-grid')) page.append(el.cloneNode(true))
  for (const row of [...page.querySelectorAll('.dt-row')].slice(3)) row.remove()
  for (const img of [...page.querySelectorAll('img'), ...[...b.el.querySelectorAll('.dt-row')].slice(0, 2).flatMap(row => [...row.querySelectorAll('img')])]) { img.loading = 'eager'; img.decoding = 'sync' }
  b.el.style.zIndex = 2 // it lies ready under the boards, and is there when they go

  const el = document.createElement('div')
  el.className = 'turn'; Object.assign(el.style, { background: getComputedStyle(a.el).backgroundColor, color: getComputedStyle(a.el).color })
  const rails = [[0, split, r.top], [split, vw - split, -vh]].map(([x, w, at]) => {
    const win = document.createElement('div'), rail = document.createElement('div'), next = page.cloneNode(true)
    win.style.cssText = `left:${x}px;width:${w}px`; rail.style.cssText = `left:${-x}px;width:${vw}px`; next.style.top = at + 'px'
    rail.append(old.cloneNode(true), next); win.append(rail); el.append(win)
    return rail
  })
  const band = link.cloneNode(true)
  band.removeAttribute('href'); band.className = 'turn-band'; band.style.height = r.height + 'px'
  el.append(band); layer.append(el)

  const title = band.querySelector('.dt-title'), word = band.firstElementChild, head = rails[0].querySelector('.turn-page .dt-title'), here = linesOf(link), there = linesOf(head), width = vw - gut * 2
  const at = [topOf(here[0].el) - r.top, topOf(there[0].el) - topOf(rails[0].querySelector('.turn-page'))], tall = [r.height, at[1] + head.offsetHeight + 12]
  const lines = linesOf(title).map((l, i) => ({ el: l.el, caps: [here[i].cap, there[i].cap] })), ink = [a, b].map(p => p.el.querySelector('.dt-head').dataset.nav)
  return {
    time: 1, // the same as between two sheets of the deck
    place(u) {
      const top = r.top * (1 - u)
      shift(rails[0], -r.top * u); shift(rails[1], vh * u)
      shift(band, top); band.style.height = lerp(...tall, u).toFixed(2) + 'px'
      title.style.top = lerp(...at, u).toFixed(2) + 'px'
      word.style.opacity = clamp(1 - u * 5)
      for (const l of lines) setWord(l.el, width, lerp(...l.caps, u))
      // the two halves of the top bar take the ink of whatever has come up, or down, behind them
      bar.dataset.mark = ink[+(top < 34)]; bar.dataset.menu = ink[+(vh * u > 34)]
    },
    drop() { el.remove() },
  }
}
