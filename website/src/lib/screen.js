// The ways the page is laid out. The same conditions stand in the styles, which cannot import them.

/** One column: a phone held upright, or any window as narrow as one. */
export const PHONE = '(max-width: 480px), (max-width: 760px) and (min-height: 481px)'
/** As on a computer, but with little height: a phone held sideways. */
export const LOW = '(min-width: 481px) and (max-height: 480px)'

export const is = query => matchMedia(query).matches

/** A phone, however it is held: a small screen and not much memory. */
export const HANDHELD = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 600
