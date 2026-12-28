// Chinese has no spaces, so a browser breaks a line anywhere, also in the middle of a word. In large type that hurts.
// Here it breaks after a comma if every phrase fits the line, and otherwise between words.
const words = 'Segmenter' in Intl ? new Intl.Segmenter('zh', { granularity: 'word' }) : null
const SEAM = '\u200b' // no width: a place where a line may end. Written out, because browsers do not agree on whether a comma is one.
const COMMA = /([，。、：；！？])(?=[^，。、：；！？）”])/g

/** Looks at these elements again: after a resize, or after the language changed. `tight`: short lines, where no phrase fits; those always break between words. */
export function breakWell(els, tight = []) {
  if (document.documentElement.lang === 'en') return
  els = [...els, ...tight].filter(el => !el.children.length)
  for (const el of els) { el.textContent = el.textContent.replaceAll(SEAM, '').replace(COMMA, '$1' + SEAM); el.classList.add('is-whole') }
  for (const el of els.filter(el => tight.includes(el) || el.scrollWidth > el.clientWidth + 1)) {
    if (!words) { el.classList.remove('is-whole'); continue }
    el.textContent = [...words.segment(el.textContent.replaceAll(SEAM, ''))].map(w => w.segment).join(SEAM)
      .replace(/\u200b?\u00a0\u200b?/g, '\u00a0').replace(/\u200b(?=[，。、：；！？）”])/g, '').replace(/([（“])\u200b/g, '$1')
  }
}

/** For large type. Chinese: a Latin word or a number stays with its neighbours. English: a number stays with what it counts, and no "a" is left at the end of a line. */
export const glue = ([zh, en]) => [zh.replace(/ /g, '\u00a0'), en.replace(/(\d|\b[Aa]) (?=\S)/g, '$1\u00a0')]
