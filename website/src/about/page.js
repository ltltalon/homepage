// Who Talon is, as HTML.
import { CV, SAY } from '../content/about.js'
import { MAIL } from '../content/index.js'
import { fit, img, pair, t } from '../lib/html.js'

const link = (text, href) => text.map(s => s.replace('<a>', `<a href="${href}" target="_blank" rel="noopener">`))
const row = k => `
    <div class="ab-row is-${k}"><h3>${t('about.' + k)}</h3><ul>${CV[k].map(({ when, what, more, href }) =>
      `<li>${pair(when, 'time')}<div>${pair(what, 'p', 'class="ab-what"')}${more ? pair(link(more, href), 'p') : ''}</div></li>`).join('')}</ul></div>`

export const aboutPage = () => `
<section class="about" id="about" data-at="about">
  <div class="ab-photo" data-nav="dark">
    ${img('about/dusk')}
    <h2 class="ab-say"><span class="one">${t('about.say', 'span', 'data-upper data-both="0.3"')}</span><span class="many">${SAY.map(word => pair(word, 'span', 'data-upper data-both="0.082"')).join(' ')}</span></h2>
  </div>
  <div class="ab-body" data-nav="light" data-solid>
    ${t('about.a', 'p', 'class="ab-lead"')}
    ${['work', 'edu', 'prize'].map(row).join('')}
    <div class="ab-row"><h3>${t('about.contact')}</h3><ul class="ab-links"><li><a class="go" href="https://github.com/ltltalon" target="_blank" rel="noopener">GitHub</a></li><li><a class="go" href="https://www.instagram.com/ltltalon" target="_blank" rel="noopener">Instagram</a></li></ul></div>
    <a class="ab-mail" href="mailto:${MAIL}" aria-label="${MAIL}">${fit(MAIL, 'data-capw="0.066" data-wght="820"')}</a>
  </div>
</section>`
