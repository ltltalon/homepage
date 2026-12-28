// The visitor's own keyboard, heard but not taken away: no key combination and no real F key is used here, and Space scrolls the page
// unless it comes in the middle of typing.

/**
 * `live()`: is somebody listening right now? `down(code)`, `up(code)`: a key went down or came up. `up()` without a code lets go of everything.
 * Returns a function that ends it.
 */
export function listen({ live, down, up }) {
  let typed = -1e9
  const plain = e => e.code.replace(/^Numpad(?=\d$)/, 'Digit')
  const press = e => {
    if (e.metaKey || e.ctrlKey || e.altKey || e.isComposing || /^F\d+$/.test(e.code) || !live()) return
    if (e.target.closest?.('input, textarea, select, [contenteditable]')) return
    if (e.code === 'Space') { if (e.timeStamp - typed < 1200) e.preventDefault(); else return }
    if (/^(Key|Digit|Space|Comma|Period)/.test(e.code)) typed = e.timeStamp
    if (!e.repeat) down(plain(e), e)
  }
  const release = e => up(plain(e)), all = () => up()
  // ahead of the page, which would otherwise take Space for itself
  addEventListener('keydown', press, true); addEventListener('keyup', release); addEventListener('blur', all)
  return () => { removeEventListener('keydown', press, true); removeEventListener('keyup', release); removeEventListener('blur', all) }
}

/** Hands that type a word now and then, at the pace of a person. `step(dt)` returns the code of the key to press, or nothing. */
export function ghost(words, { first = 2.5, pause = 5 } = {}) {
  let wait = first, word = 0, at = 0
  return {
    /** Somebody else is typing: stop, and come back later. */
    rest() { wait = pause; at = 0 },
    step(dt) {
      wait -= dt
      if (wait > 0) return null
      const w = words[word % words.length], c = w[at++]
      if (at >= w.length) { at = 0; word++; wait = pause + Math.random() * 3 } else wait = 0.11 + Math.random() * 0.09 + (w[at] === ' ' ? 0.08 : 0)
      return c === ' ' ? 'Space' : c === '.' ? 'Period' : c === ',' ? 'Comma' : 'Key' + c.toUpperCase()
    },
  }
}
