import { get } from '../content/index.js'
import { model } from '../gl/engine.js'
import { FILES, pieces } from '../gl/screen/page.js'
import { buildCompare } from '../gl/screen/stage.js'
import { buildViewer } from '../gl/viewer.js'
import { exhibit } from '../lib/exhibit.js'
import { aria, pair, t } from '../lib/html.js'
import { tech } from './blocks.js'
import { createDiagram } from './diagram.js'
import { breakWell } from './lines.js'
import './viewer.css'

const safe = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;')
/** A program as text, line by line. `--c` is the column a piece starts in: every letter takes its colour from the side of the line it is on. */
const program = code => code.trimEnd().split('\n').map(line => {
  let c = 0
  return `<span>${pieces(line).map(([s, kind]) => { const i = `<i${kind && ` data-k="${kind}"`} style="--c:${c}">${safe(s)}</i>`; c += s.length; return i }).join('')}</span>`
}).join('\n')

/** A giant line in two parts, [[中文, English], [中文, English]]. It breaks at the stroke, or before the arrow; the space between the parts stays with the first. */
const halves = path => {
  const [zh, en] = ['zh', 'en'].map(l => { const s = get(path, l), [a, b] = s.split(s.includes('|') ? '|' : / (?=→)/).map(s => s.trim()); return [l === 'en' || s.includes('→') ? a + ' ' : a, b] })
  return [0, 1].map(i => [zh[i], en[i]])
}

/** Four problems, before and after. src/gl/screen/stage.js moves everything in here. Without WebGL it is a plain list, with `ba-told` instead of the sentence about the picture. */
const compare = () => `
<section class="stage ba" data-stage="compare" data-nav="light dark">
  <div class="pin">
    <div class="ba-was"></div>
    <svg class="ba-bow" aria-hidden="true"><path/></svg>
    ${t('viewer.screen.before', 'p', 'class="ba-side duo"')}
    ${t('viewer.screen.now', 'p', 'class="ba-side is-now duo"')}
    <canvas class="gl" aria-hidden="true"></canvas>
    <div class="ba-top"></div>
    <div class="ba-line">
      <svg class="ba-rod" aria-hidden="true"><path/></svg>
      <input type="range" min="0" max="100" step="2" value="50" ${aria('viewer.compare.line')}>
      <svg class="ba-grip" viewBox="-30 -30 60 60" aria-hidden="true"><circle r="27"/><path d="M-9 -8-17 0-9 8"/><path d="M9 -8 17 0 9 8"/></svg>
    </div>
    ${FILES.map(({ id, name, code }) => `
    <article class="ba-one" data-id="${id}">
      <div class="ba-low">${id === 'frame' ? '<canvas class="ba-trace" aria-hidden="true"></canvas>' : ''}<h3 class="ba-word${get(`viewer.screen.${id}.big`, 'en').includes('→') ? ' is-pair' : ''}">${halves(`viewer.screen.${id}.big`).map(h => pair(h, 'span', 'class="duo"')).join('')}</h3></div>
      <div class="ba-high">
        ${t('viewer.compare.' + id, 'p', 'class="ba-say duo"')}
        ${t(`viewer.screen.${id}.line`, 'p', 'class="ba-told"')}
        <figure class="ba-code"><figcaption class="duo">${name}</figcaption><pre translate="no"><code>${program(code)}</code></pre></figure>
      </div>
      <canvas class="ba-strip" aria-hidden="true"></canvas>
    </article>`).join('')}
  </div>
</section>`

let host
export default {
  html: () => exhibit('viewer', '20°', { low: 0.26, a: [0.1, 2] }) + compare() + tech('viewer'),
  // if the robot never arrives, the comparison becomes a list, which is much shorter: everything below it has moved
  stages: { viewer: buildViewer, compare: () => { const build = buildCompare(); return ctx => build(ctx).catch(err => { setTimeout(() => host.sub.measure()); throw err }) } },
  warm: () => model('robot'),
  mount(root, site) {
    const diagram = createDiagram(root, root), told = [...root.querySelectorAll('.ba-told')]
    host = site // and not a function made in here: that would keep the closed page's elements alive
    return { ...diagram, measure(size) { diagram.measure?.(size); breakWell(told) } }
  },
}
