// Everything around the parts of the page: top bar, main, and the empty dialog the project pages open in.
import { aria, printed, t } from './html.js'

export const langButton = () => `<button class="lang" type="button" ${aria('nav.lang')}>${[['en', 'EN'], ['zh', '中']].map(([l, name]) => `<b data-l="${l}"${printed() === l ? ' class="on"' : ''}>${name}</b>`).join('<i>/</i>')}</button>`

export const frame = parts => `
<a class="skip" href="#main">${t('meta.skip')}</a>
<header class="nav" data-mark="light" data-menu="light" ${aria('nav.label')}>
  <a class="nav-mark" href="#top">TALON</a>
  <nav>${['work', 'arch', 'about'].map(k => `<a href="#${k}">${t('nav.' + k)}</a>`).join('')}</nav>
  ${langButton()}
</header>
<main id="main">${parts}</main>
<dialog class="sub" data-lenis-prevent tabindex="-1"></dialog>`
