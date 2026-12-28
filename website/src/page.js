// Prints the home page as one HTML string. Pure functions, no DOM: Vite runs this at build time, in English.
// The language button only swaps the strings afterwards.
import { aboutPage } from './about/page.js'
import { archPage } from './arch/page.js'
import { get } from './content/index.js'
import { deskPage, endPage } from './desk/page.js'
import { hallPage } from './hall/page.js'
import { frame } from './lib/frame.js'
import { printIn } from './lib/html.js'
import { workPage } from './work/page.js'

/** Title, description, and what a link to this site shows in a chat. The picture for it (`og:image`) needs the public address, so it comes when the site goes online. */
export function head(l = 'en') {
  const title = get('meta.title', l), about = get('meta.about', l)
  return `<title>${title}</title>
  <meta name="description" content="${about}">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="Talon">
  <meta property="og:title" content="${title}">
  <meta property="og:description" content="${about}">
  <meta property="og:locale" content="${l === 'en' ? 'en_US' : 'zh_CN'}">
  <meta property="og:locale:alternate" content="${l === 'en' ? 'zh_CN' : 'en_US'}">
  <meta name="twitter:card" content="summary">`
}

export function page(l = 'en') {
  printIn(l)
  return frame(deskPage() + workPage() + hallPage() + archPage() + aboutPage() + endPage())
}
