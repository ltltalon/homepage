// The delivery robot design is still under way, so its page only keeps the place. The robot drives in, pushes the word together as it does in
// the index, parks and opens its lid. It can be pushed about; let go, it drives back to where it had parked.
import { GUIDE, NEEDS, createGuide } from '../arch/guide.js'
import { calm, clamp } from '../gl/engine.js'
import { fit, out, t } from '../lib/html.js'
import { glide } from '../scroll/steps.js'
import { range, setWord } from '../ui/word.js'
import './sandbox.css'

const WORD = 'IN PROGRESS'

export default {
  colors: () => ({ bg: '#dcd6c8', fg: '#120806' }),
  html: () => `
<section class="soon" data-nav="dark">
  <div class="soon-copy">${t('sandbox.name', 'h2')}${t('sandbox.soon', 'p')}<p class="links">${out('https://github.com/ltltalon/shuangqingyuan-robot-community', 'GitHub')}</p></div>
  <div class="soon-line"><p class="sr">${t('sandbox.progress')}</p>${fit(WORD, 'data-own aria-hidden="true"')}${GUIDE}</div>
</section>`,
  mount(root) {
    const section = root.querySelector('.soon'), line = section.querySelector('.soon-line'), word = line.querySelector('.fit'), svg = line.querySelector('.guide'), robot = createGuide(svg)
    let width = 0, cap = 0, park = 0, gap = 0, least = 0, edge = 0 // px
    let x = null, roll = null, hand = null, shut = false, wait = 0.35, drawn = null, cut = null
    root.firstElementChild.style.cssText = 'opacity:1;transition:none' // the page comes up with everything on it, see below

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
        // The page is pulled up, or let down, by its upper edge.
        const a = root.classList.contains('is-growing') && root.getAnimations()[0]
        if (a && a !== cut) { cut = a; a.effect.setKeyframes(a.effect.getKeyframes().map(k => ({ clipPath: k.clipPath.replace(/ round .*\)/, ')') }))) } // square corners, as on the pages of drawings
        const top = a ? parseFloat(getComputedStyle(root).clipPath.split('(')[1]) || 0 : 0
        section.style.transform = top ? `translateY(${top}px)` : ''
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
