// The exhibition between the room and the drawings, as HTML: the giant word, what is said about the whole, and a card for every room.
import { WORKS, nameOf } from '../content/works.js'
import { aria, fit, go, pair, t } from '../lib/html.js'
import { ROOMS } from './layout.js'

const work = id => WORKS.find(w => w.id === id)
const card = (r, body) => `
    <article class="card" data-stop="hall-${r.id}" data-at="hall-${r.id}" style="--bg:${r.c};--fg:${r.i}">${body}
      ${t('failed', 'p', 'class="card-failed"')}
    </article>`
const rooms = () => ROOMS.map(r => {
  const w = work(r.id)
  return card(r, w ? `
      <h3 id="room-${r.id}" lang="en">${nameOf(w)}</h3>
      <p>${pair(w.type)}<br>${pair(w.term)}</p>
      ${go('room', r.id, 'arch.more')}` : `
      ${t('sandbox.name', 'h3', 'id="room-sandbox"')}
      ${t('sandbox.lead', 'p')}
      ${go('room', 'sandbox', 'sandbox.progress')}`)
}).join('')

export const hallPage = () => `
<section class="stage hall" id="arch" data-stage="hall" data-nav="light">
  <i class="hall-band" aria-hidden="true"></i>
  <div class="pin">
    <p class="hall-word" aria-hidden="true">${fit('ARCHITECTURE')}${fit('ARCHI')}${fit('TECTURE')}</p>
    <canvas class="gl" role="img" ${aria('hall.scene')}></canvas>
    ${t('failed', 'p', 'class="gl-failed"')}
    ${t('hall.name', 'h2', 'class="sr"')}
    <div class="hero-copy" data-stop="arch">
      ${t('hall.lead', 'p', 'class="hero-hi"')}
      ${t('hall.rooms', 'p', 'class="hero-hint"')}
    </div>${rooms()}
    <span class="tag" aria-hidden="true"></span>
  </div>
</section>`
