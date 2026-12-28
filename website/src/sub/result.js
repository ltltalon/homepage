// Finds the numbers in a result, in the sentence itself, so that every fact is written down once.
const NUM = String.raw`\d[\d,]*(?:\.\d+)?(?:e-?\d+)?`
const UNIT = String.raw`MB|%|倍|毫秒|秒|分钟|帧|(?:milli)?seconds?|minutes?|frames?|(?:cropped )?pixels|ms|s\b`
const PAIR = {
  en: new RegExp(`(${NUM})\\s*(${UNIT})? to (?:about )?(${NUM}|none|zero)\\s*(${UNIT})?`, 'i'),
  zh: new RegExp(`(${NUM})\\s*(${UNIT})?(?: ?左右)? ?[降升]?到 ?(?:约 ?)?(${NUM})\\s*(${UNIT})?`),
}
const ONE = new RegExp(`(?<![\\w-])(${NUM})( ?万)?(?![\\w-])`)
const SCALE = { 毫秒: 1e-3, ms: 1e-3, millisecond: 1e-3, 分钟: 60, minute: 60 } // to compare, say, seconds with milliseconds

/**
 * → { a, b, from, to, step }: it went from one number to another. `from`, `to`: how they are written, [number, unit]; `a`, `b`: their shares of the larger one;
 *   `step`: the second unit in terms of the first.
 * → { to }: there is one number in it.  → null: there is none.
 */
export function result(text, lang) {
  const m = text.match(PAIR[lang])
  if (m) {
    const [, x, ux, y, uy] = m, from = [x, ux ?? uy ?? ''], to = [/\d/.test(y) ? y : '0', uy ?? ux ?? '']
    const scale = u => SCALE[u.replace(/s$/, '')] ?? SCALE[u] ?? 1, size = ([n, u]) => +n.replace(/,/g, '') * scale(u), most = Math.max(size(from), size(to), 1e-9)
    return { a: size(from) / most, b: size(to) / most, from, to, step: scale(to[1]) / scale(from[1]) }
  }
  const one = text.match(ONE)
  return one ? { to: [one[1], (one[2] ?? '').trim()] } : null
}
