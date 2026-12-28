// Every line of text on the site, as [中文, English]. One file per part, so each can be edited on its own.
import site from './site.js'
import desk from './desk.js'
import work from './work.js'
import relief from './relief.js'
import rushmore from './rushmore.js'
import viewer from './viewer.js'
import keycap from './keycap.js'
import keychain from './keychain.js'
import graffiti from './graffiti.js'
import hall from './hall.js'
import sandbox from './sandbox.js'
import arch from './arch.js'
import about from './about.js'

export const MAIL = 'ltltalon0716@gmail.com'
export const C = { ...site, desk, work, relief, rushmore, viewer, keycap, keychain, graffiti, hall, sandbox, arch, about }

export const get = (path, lang) => {
  const leaf = path.split('.').reduce((o, k) => o?.[k], C)
  if (!Array.isArray(leaf)) throw new Error(`No text for "${path}"`)
  return leaf[lang === 'en' ? 1 : 0]
}
