// The first picture: which part of the screen the model has, and from how far it is seen. Without three, because the opening draws it before anything else is there.
import { fit } from '../gl/fit.js'
import { STOPS } from './layout.js'
import { CORNERS } from './room/plan.js'

/** The parts of the screen the model can have, in px: beside the opening words, standing on the lower edge, or between the big name and the words. `name`: where the name ends, `words`: how much the words take from below. */
function stages({ w, h, portrait }, [name, words]) {
  const between = { x0: w * 0.012, x1: w * 0.988, y0: name * 0.86 + 11, y1: h - words - 6 }
  return portrait ? [between] : [{ x0: Math.max(w * 0.18, 290), x1: w - Math.max(w * 0.1, 40), y0: h * 0.2, y1: h - 12, low: true }, between]
}

/** Of the two, the one that shows the model larger. */
export const front = (st, card) => stages(st, card).map(box => fit(box, STOPS[0], st, CORNERS)).reduce((a, b) => (b.d < a.d ? b : a))
