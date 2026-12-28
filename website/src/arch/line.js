// A line that spans the full width even where its letters cannot get any wider: its words move apart.
import { range, setWord } from '../ui/word.js'

/** Width of `word` in its widest letters, `cap` px tall. */
export const inkOf = (word, cap) => cap * 1000 / range(word, 1000)[0]

/** Like setWord. `least`: how tall the letters are at least when they fill the line by themselves. */
export function setLine(el, width, cap, least = range(el.dataset.word, width)[0]) {
  const share = cap / least > 0.999 ? 1 : cap / least, gaps = el.dataset.word.split(' ').length - 1
  setWord(el, width * share, cap)
  el.style.wordSpacing = share < 1 && gaps ? (width * (1 - share) / gaps).toFixed(2) + 'px' : ''
}
