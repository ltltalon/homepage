// Plays the drawing on a canvas, on whichever side it is: in a worker or on the page.
import { createDrawing } from './draw.js'

const page = typeof document !== 'undefined'
/** Another canvas, to keep something on. */
const spare = (w, h) => {
  const c = page ? Object.assign(document.createElement('canvas'), { width: w, height: h }) : new OffscreenCanvas(w, h)
  return c.getContext('2d')
}

/**
 * `view`: where the room is on the screen; `p`: how much has been loaded; `here`: the things that are there already. `tell` hears 'seen' after the first picture, and 'drawn' when the real one may take its place.
 * What it gives takes the news: another `view`, another `p`, the `id` of one more thing, or `stop`.
 */
export function play(canvas, { view, brief, p, here }, tell) {
  const drawing = createDrawing(canvas.getContext('2d'), spare, brief), next = self.requestAnimationFrame ? f => requestAnimationFrame(f) : f => setTimeout(f, 16)
  let t = 0, last = 0, stage = 0, on = false, first = true, over = false; const there = new Set(here)
  drawing.size(view)
  function tick() {
    if (over) return
    const now = performance.now(); t += Math.min(0.1, (now - (last || now)) / 1000); last = now // a page nobody looks at does not go on
    const is = drawing.frame(t, Math.max(p, 0.1 * (1 - Math.exp(-t / 1.5))), there)
    if (first) { first = false; tell('seen') }
    if (is && !stage) tell('drawn')
    stage = is; on = stage < 2
    if (on) next(tick)
  }
  const go = () => { if (!on) { on = true; next(tick) } }
  go()
  return news => { if (news.stop) over = true; if (news.view) { drawing.size(news.view); go() } if (news.id) there.add(news.id); p = news.p ?? p }
}
