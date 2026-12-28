import { C } from '../content/index.js'
import { buildGraffiti } from '../gl/graffiti.js'
import { pictures } from '../gl/stickers/art.js'
import { buildFold } from '../gl/stickers/fold.js'
import { exhibit, gl } from '../lib/exhibit.js'
import { aria, out, t } from '../lib/html.js'
import { tech } from './blocks.js'
import { createDiagram } from './diagram.js'
import './graffiti.css'

/** On top of the station: undo, the knob on a picked sticker, and one hidden button per sticker for the keyboard. */
const tools = () => `<div class="stk">
  <div class="stk-keys sr" role="group" ${aria('graffiti.sheet')}>${Object.keys(C.graffiti.stickers).map(id => `<button type="button" data-id="${id}" ${aria('graffiti.stickers.' + id)}></button>`).join('')}</div>
  <button class="stk-knob" type="button" tabindex="-1" ${aria('graffiti.knob')}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 6.5a13 13 0 0 1 13 13M8 3 4.5 6.5 8 10M14 16l3.5 3.5L21 16"/></svg></button>
  <button class="stk-undo" type="button" disabled>${t('graffiti.undo')}</button>
</div>`

/** How a sticker gets round an edge. The model in it is src/gl/stickers/fold.js. */
const fold = () => `
<section class="stage ex ex-fold" data-stage="fold" data-nav="dark">
  <div class="pin">
    <p class="word" data-word="0°" aria-hidden="true">0°</p>
    ${gl()}
    <div class="cap">
      <div class="cap-l">${t('graffiti.fold.name', 'h2')}${t('graffiti.fold.lead', 'p')}</div>
      <div class="cap-r"><div class="notes">${[['a', 0, 0.3], ['b', 0.32, 0.6], ['c', 0.64, 2]].map(([k, i, o]) => t('graffiti.fold.' + k, 'p', `class="note" data-in="${i}" data-out="${o}"`)).join('')}</div></div>
    </div>
  </div>
</section>`

export default {
  html: () => exhibit('graffiti', 'GRAFFITI', { nav: 'light', links: out('https://mesh-graffiti-demo.netlify.app/', 'graffiti.demo') + out('https://github.com/ltltalon/mesh-graffiti-demo', 'GitHub'), a: [0, 2], over: tools() }) + fold() + tech('graffiti'),
  stages: { graffiti: buildGraffiti, fold: buildFold },
  warm: () => pictures(),
  mount: (el, site, view) => createDiagram(el, view),
}
