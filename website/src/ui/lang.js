import { get } from '../content/index.js'
import { plain, printIn } from '../lib/html.js'

export const lang = () => (document.documentElement.lang === 'en' ? 'en' : 'zh')

/** The name in the browser's tab, and the description that goes with it. Without arguments: those of the home page. */
export function announce(title = get('meta.title', lang()), about = get('meta.about', lang())) {
  document.title = title
  document.querySelector('meta[name="description"]').content = plain(about)
}

/** Swap every string on the page. The markup stays, so canvases and scroll position survive. */
export function setLang(l, root = document) {
  document.documentElement.lang = l === 'en' ? 'en' : 'zh-CN'
  printIn(l)
  for (const el of root.querySelectorAll('[data-t]')) el.innerHTML = get(el.dataset.t, l)
  for (const el of root.querySelectorAll('[data-zh]')) el.innerHTML = el.dataset[l]
  for (const el of root.querySelectorAll('[data-aria]')) el.setAttribute('aria-label', plain(get(el.dataset.aria, l)))
  for (const el of root.querySelectorAll('.lang b')) el.classList.toggle('on', el.dataset.l === l)
  announce()
}

// English unless the visitor has chosen otherwise. Only a click is remembered.
const KEY = 'talon.lang'
export const saved = () => { try { return localStorage[KEY] === 'zh' ? 'zh' : 'en' } catch { return 'en' } }
export const remember = l => { try { localStorage[KEY] = l } catch {} }
