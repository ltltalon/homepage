// The drawings, after the exhibition, as HTML: the index, the sandbox as number 0, then one sheet per project.
import { get } from '../content/index.js'
import { WORKS, nameOf } from '../content/works.js'
import { exhibit } from '../lib/exhibit.js'
import { fit, img, out, pair, plain, t } from '../lib/html.js'
import { GUIDE } from './guide.js'

/** One title: a single line on wide screens, several on phones. */
export const title = (w, attrs = '') => `<span class="one" aria-hidden="true">${fit(w.title, attrs)}</span><span class="many" aria-hidden="true">${w.lines.map(l => fit(l, attrs)).join('')}</span>`
const SANDBOX = { title: 'DELIVERY ROBOT SANDBOX', lines: ['DELIVERY', 'ROBOT SANDBOX'] }

export const facts = w => [
  pair(w.type), pair(w.term),
  `<span>${t('arch.teacher')} ${pair(w.teacher)}</span>`,
  w.partner ? `<span>${t('arch.partner')} ${pair(w.partner)}</span>` : '',
].filter(Boolean)

const index = () => `
<section class="wall" id="index" data-at="index" data-nav="dark" data-solid>
  <h2 class="wall-head">${t('arch.head')}</h2>
  <ol class="wall-list" start="0">
    <li><a href="#/sandbox" aria-label="${plain(get('sandbox.name', 'en'))}">${title(SANDBOX, 'data-own')}${GUIDE}</a></li>
    ${WORKS.map(w => `<li><a href="#/${w.id}" aria-label="${plain(nameOf(w))}" data-pic="./img/${w.dir}/${w.view}.webp" style="--at:${w.fill}${w.slit ? `;--c:${w.c};--slit:${w.slit}` : ''}">${title(w, 'data-own')}</a></li>`).join('')}
  </ol>
</section>`

// North point and scale bar for the site plan; the bar's length is set from the camera.
const PLAN_KEY = `<div class="plan-key" aria-hidden="true"><svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="17"/><path d="M20 3v17"/></svg><p><i></i><span>0</span><span>50</span><span>100 m</span></p></div>`
const sandbox = () => exhibit('sandbox', 'SANDBOX', {
  links: `<a class="go" href="#/sandbox">${t('sandbox.progress')}</a>` + out('https://github.com/ltltalon/shuangqingyuan-robot-community', 'GitHub'),
  a: [0.04, 0.58], b: [0.74, 2], over: PLAN_KEY, at: 'sandbox sandbox-plan',
})

// Every sheet is three boards: the drawing, the picture, and a band with the facts and the title.
const kind = w => ['photo', 'blend', 'bleed', 'stand', 'invert'].filter(k => w[k]).map(k => ' is-' + k).join('')
const deck = () => `
<div class="deck">
  <div class="deck-pin" data-nav="dark">${WORKS.map((w, n) => `
    <article class="sheet" data-work="${w.id}" data-at="${w.id}" data-ink="${w.nav}" style="--c:${w.c};--i:${w.i}">
      <div class="sh-draw"><div class="sh-board${kind(w)}">${img(w.dir + '/' + w.draw)}</div></div>
      <div class="sh-view"><div class="sh-board">${img(w.dir + '/' + w.view, '', `loading="lazy" style="object-position:${w.focus}"`)}</div></div>
      <div class="sp">
        <p class="sp-meta"><span>(${n + 1})</span>${facts(w).join('')}${t('arch.more', 'span', 'class="more"')}</p>
        <h3 class="sp-title"><a href="#/${w.id}" aria-label="${plain(nameOf(w))}">${title(w, 'data-cap="0.145"')}</a></h3>
      </div>
    </article>`).join('')}
  </div>
</div>`

export const archPage = () => index() + `<div class="arch">${sandbox()}${deck()}</div>`
