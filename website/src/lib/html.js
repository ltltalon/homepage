// Printing helpers. Pure functions, no DOM: Vite runs them at build time for the home page, the browser runs them for the project pages.
import { get } from '../content/index.js'
import SIZE from '../img.json' with { type: 'json' }

let lang = 'en'
/** Which language the helpers below print in. Set it before printing. */
export const printIn = l => { lang = l === 'zh' ? 'zh' : 'en' }
export const printed = () => lang

export const plain = s => String(s).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
const attr = s => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')

/** A string from src/content, by path. The language button swaps it. */
export const t = (path, tag = 'span', attrs = '') => `<${tag} data-t="${path}"${attrs && ' ' + attrs}>${get(path, lang)}</${tag}>`
/** A [中文, English] pair written on the spot. The language button swaps it too. */
export const pair = ([zh, en], tag = 'span', attrs = '') => `<${tag} data-zh="${attr(zh)}" data-en="${attr(en)}"${attrs && ' ' + attrs}>${lang === 'en' ? en : zh}</${tag}>`
/** Either of the two: a path, or a pair. */
export const say = (x, tag, attrs) => (Array.isArray(x) ? pair : t)(x, tag, attrs)
export const aria = path => `aria-label="${attr(plain(get(path, lang)))}" data-aria="${path}"`

/** The link of a card to its project. Read on its own it says what is on the card as well: the heading has to have the id `<place>-<id>`. */
export const go = (place, id, says) => `<a class="card-go" id="${place}-${id}-go" href="#/${id}" aria-labelledby="${place}-${id}-go ${place}-${id}">${t(says)}</a>`

const ARROW = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 9.5 9.5 2.5M3.7 2.5h5.8v5.8"/></svg>'
/** Link to another site, in a new tab. */
export const out = (href, x) => `<a class="go" href="${href}" target="_blank" rel="noopener">${Array.isArray(x) || x.includes('.') || x === 'open' ? say(x) : x}${ARROW}</a>`

/** A picture with its real size, so the page never jumps while loading. */
export const img = (name, alt = '', attrs = 'loading="lazy"') => {
  const [w, h] = SIZE[name]
  return `<img ${attrs} src="./img/${name}.webp" width="${w}" height="${h}" alt="${attr(plain(alt))}" decoding="async">` // `loading` before `src`: Chrome fetches a copy of the element at once otherwise
}
/** Giant line of Latin capitals. The browser stretches it to the full width of its box (src/ui/word.js). `lang`: in Chinese text Safari would space the pairs of letters differently from what it measures. */
export const fit = (text, attrs = '', tag = 'span') => `<${tag} class="fit" lang="en" data-word="${attr(text)}" ${attrs}>${text.replace('&', '&amp;')}</${tag}>`
