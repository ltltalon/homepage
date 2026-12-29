// Plays the drawing on a canvas, on whichever side it is: in a worker or on the page.
import { createDrawing } from './draw.js'

const page = typeof document !== 'undefined'
/** Another canvas, to keep something on. */
const spare = (w, h) => {
  const c = page ? Object.assign(document.createElement('canvas'), { width: w, height: h }) : new OffscreenCanvas(w, h)
  return c.getContext('2d')
}

/**
 * `view`: where the room is on the screen; `trial` and `go`, if either is to begin at once. `tell` hears 'seen' when it is here, 'tried' after the trial, and 'drawn' when the real picture may take its place.
 * What it gives takes the news: another `view`; `trial`, to draw each kind of stroke once where nobody sees it, for the first of them take the card longer; `go`, with what is there of the things; or `stop`.
 */
export function play(canvas, { view, brief, trial, go }, tell) {
  const drawing = createDrawing(canvas.getContext('2d'), spare, brief), next = self.requestAnimationFrame ? f => requestAnimationFrame(f) : f => setTimeout(f, 16)
  const trials = brief ? [] : [0.4, 1.2, 1.7, 2]
  let t = 0, last = 0, stage = 0, on = false, over = false, here = false
  drawing.size(view); drawing.begin()
  function tick() {
    if (over) return
    if (!here) { here = true; tell('seen') }
    if (trial && trials.length) { drawing.frame(trials.shift()); return next(tick) }
    if (trial) { trial = false; canvas.getContext('2d').clearRect(0, 0, canvas.width, canvas.height); tell('tried') }
    if (!go) { on = false; return }
    const now = performance.now(); if (last) t += Math.min(0.05, (now - last) / 1000); else drawing.begin(go); last = now // a page nobody looks at does not go on, and what has been held up goes on from there
    const is = drawing.frame(t); if (is && !stage) tell('drawn')
    stage = is; on = stage < 2; if (on) next(tick)
  }
  const wake = () => { if (!on) { on = true; next(tick) } }
  wake()
  return news => { if (news.stop) over = true; if (news.view) drawing.size(news.view); trial ||= news.trial; go = news.go ?? go; wake() }
}
