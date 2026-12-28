// The delivery robot design is still under way, so its page only keeps the place. The robot drives in, pushes the word together as it does in
// the index, parks and opens its lid. It can be pushed about; let go, it drives back to where it had parked.
import { GUIDE, NEEDS, createGuide } from '../arch/guide.js'
import { calm, clamp, ease, lerp } from '../gl/engine.js'
import { fit, out, t } from '../lib/html.js'
import { glide } from '../scroll/steps.js'
import { range, setWord } from '../ui/word.js'
import { createWords, opened, px, shift } from './move.js'
import './sandbox.css'

const WORD = 'IN PROGRESS'

/** Out of the card of its room: the name goes to the upper edge, and the giant word comes up from the lower one and grows with the width. */
function createHang({ box, leaf, layer, size, card }) {
  const line = leaf.el.querySelector('.soon-line'), copy = leaf.el.querySelector('.soon-copy'), [name, about, links] = copy.children, view = opened(card, size)
  const r = line.getBoundingClientRect(), under = size.vh - r.bottom, pad = parseFloat(getComputedStyle(card).paddingLeft), top = card.querySelector('h3').getBoundingClientRect(), was = name.getBoundingClientRect()
  const text = createWords([[card.querySelector('h3'), name], [card.querySelector('p'), about], [card.querySelector('.card-go'), links]], layer), more = top.height - was.height // the name takes two lines on the card
  line.style.transformOrigin = '0 100%'
  return {
    time: 0.85,
    place(k) {
      const w = view(k), side = lerp(pad, size.gut, k), big = (w.wide - side * 2) / r.width, dx = (top.left - was.left) * (1 - k), dy = (top.top - was.top) * (1 - k)
      box.style.clipPath = w.css
      line.style.transform = `translate(${px(w.left + side - size.gut)}, ${px(under - w.bottom - lerp(pad, under, k) + (1 - ease(clamp(k * 1.15))) * (r.height * big + pad))}) scale(${big.toFixed(4)})`
      shift(copy, dy, dx)
      for (const el of [about, links]) shift(el, more * (1 - ease(clamp((k - 0.4) / 0.6))))
      text.place(k, 0, dy - (top.top - was.top))
    },
    drop() {
      text.drop(); box.style.clipPath = line.style.transformOrigin = ''
      for (const el of [line, copy, about, links]) el.style.transform = ''
    },
  }
}

export default {
  html: () => `
<section class="soon" data-nav="dark">
  <div class="soon-copy">${t('sandbox.name', 'h2')}${t('sandbox.soon', 'p')}<p class="links">${out('https://github.com/ltltalon/shuangqingyuan-robot-community', 'GitHub')}</p></div>
  <div class="soon-line"><p class="sr">${t('sandbox.progress')}</p>${fit(WORD, 'data-own aria-hidden="true"')}${GUIDE}</div>
</section>`,
  moves: { hang: createHang },
  mount(el) {
    const section = el.querySelector('.soon'), line = section.querySelector('.soon-line'), word = line.querySelector('.fit'), svg = line.querySelector('.guide'), robot = createGuide(svg)
    let width = 0, cap = 0, park = 0, gap = 0, least = 0, edge = 0 // px
    let x = null, roll = null, hand = null, shut = false, wait = 0.35, drawn = null

    svg.addEventListener('pointerdown', e => {
      if (x === null || hand) return
      svg.setPointerCapture(e.pointerId); roll = null
      hand = { id: e.pointerId, from: e.clientX - x, far: 0, x, t: e.timeStamp, v: 0 }
    })
    svg.addEventListener('pointermove', e => {
      if (hand?.id !== e.pointerId) return
      const goal = e.clientX - hand.from, stop = least + gap, dt = Math.max(1, e.timeStamp - hand.t)
      const next = goal < stop ? stop - (stop - goal) / (1 + (stop - goal) / cap * 1.2) * 0.4 : Math.min(goal, width + edge) // letters only give way so far
      hand.v += ((next - x) / dt * 1000 - hand.v) * 0.4; hand.t = e.timeStamp
      hand.far = Math.max(hand.far, Math.abs(goal - hand.x)); x = next
    })
    const drop = e => {
      if (hand?.id !== e.pointerId) return
      if (hand.far < 5) shut = !shut // only touched: the lid
      else shut = false
      if (Math.abs(x - park) > 0.5) roll = glide(x, park, 0.45 + Math.abs(x - park) / width * 0.9, hand.v)
      hand = null
    }
    svg.addEventListener('pointerup', drop); svg.addEventListener('pointercancel', drop)

    return {
      measure({ vw, vh, gut }) {
        width = vw - gut * 2; edge = gut + 60
        const [low, high] = range(WORD, width), room = c => c / (1 + c / width * NEEDS) // the word has to share the line with the robot
        cap = clamp(vh * 0.3, room(low), room(high) * 0.8)
        gap = 42 / 193 * cap; park = robot.nose(1, width, cap, 0); least = width / high * cap
        if (x !== null || calm) { x = park; roll = null }
        drawn = null
      },
      frame(y, dt) {
        if (x === null && (wait -= dt) < 0) { x = width + edge; roll = glide(x, park, 1.3) }
        if (roll) { const there = roll.step(dt); x = roll.now; if (there) roll = null }
        const lid = robot.lid(x !== null && !roll && !hand && !shut, calm ? 1e3 : dt), at = x ?? width + edge
        if (at === drawn && !lid) return
        const size = setWord(word, clamp(at - gap, least, width), cap)
        const sways = robot.set(at, word.offsetTop + size * 0.711, cap, calm ? 0 : dt)
        drawn = sways ? null : at
      },
    }
  },
}
