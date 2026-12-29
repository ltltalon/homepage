// The desk's part of the home page, as HTML: the opening words, and a card for every stop.
import { PROJECTS } from '../projects.js'
import { aria, fit, go, t } from '../lib/html.js'
import { TOOLS, stack } from './stack.js'

export const deskPage = () => `
<section class="stage desk" id="top" data-stage="desk" data-nav="light">
  <div class="pin">
    <p class="desk-word" aria-hidden="true">${fit('TALON')}</p>
    <canvas class="gl" role="img" ${aria('desk.scene')}></canvas>
    <h1 class="sr">${t('desk.name')}</h1>
    <div class="hero-copy" data-stop="intro">
      <div>
        ${t('desk.hi', 'p', 'class="hero-hi"')}
        ${t('desk.who', 'p')}
      </div>
      ${t('desk.hint', 'p', 'class="hero-hint"')}
    </div>
    <button class="hour" type="button" aria-pressed="false" data-stop="intro" data-at="intro">${t('desk.day', 'span', 'class="hour-day" aria-hidden="true"')}<svg viewBox="-6 -6 12 12" aria-hidden="true"><path/></svg>${t('desk.night', 'span', 'class="hour-night"')}</button>
    <div class="desk-all" data-stop="desk">
      ${t('desk.all', 'p', 'class="hero-hi"')}
      ${t('desk.mine', 'p')}
    </div>
    ${PROJECTS.map(p => `
    <article class="card" data-stop="${p.id}" data-at="${p.id}" style="--bg:${p.bg};--fg:${p.fg}">
      ${t(p.id + '.name', 'h2', `id="desk-${p.id}"`)}
      ${t(p.id + '.lead', 'p')}
      ${go('desk', p.id, 'see')}
    </article>`).join('')}
    <span class="tag" aria-hidden="true"></span>
  </div>
</section>`

export const endPage = () => `
<footer class="stage end" id="end" data-stage="end" data-nav="light">
  <div class="pin">
    ${stack()}
    <canvas class="gl" aria-hidden="true"></canvas>
    <p class="sr">${t('desk.stack')} ${TOOLS.join(', ')}</p>
    <p class="end-copy">© 2026 Talon</p>
  </div>
</footer>`
