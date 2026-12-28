// The page of drawings for one building.
import { WORKS, EXHIBITION, nameOf } from '../content/works.js'
import { facts, title } from '../arch/page.js'
import { calm } from '../gl/engine.js'
import { img, pair, plain, t } from '../lib/html.js'
import { keeper } from '../lib/keep.js'
import { createRise, createTurn } from './drawings.move.js'
import './drawings.css'

const of = id => WORKS.find(w => w.id === id)
const after = id => WORKS[(WORKS.indexOf(of(id)) + 1) % WORKS.length]
const inkOf = w => (w.i.startsWith('#1') ? 'dark' : 'light')
const look = w => `style="--c:${w.c};--i:${w.i}" data-nav="${inkOf(w)}"`

function html(id) {
  const w = of(id), next = after(id)
  let k = 0
  return `
  <header class="dt-head" data-id="${id}" ${look(w)}>
    <h2 class="dt-title" aria-label="${plain(nameOf(w))}">${title(w, 'data-cap="0.3"')}</h2>
    <div class="dt-facts">
      <p>${facts(w).join('<br>')}${w.show ? `<br><a class="go" href="${EXHIBITION(w.show)}" target="_blank" rel="noopener">${w.show} ${t('arch.show')}</a>` : ''}</p>
      ${pair(w.text, 'p', 'class="dt-text"')}
    </div>
  </header>
  <div class="dt-grid" ${look(w)} data-solid>
    ${w.rows.map(row => `<div class="dt-row">${row.map(cell => {
      const [file, span, start] = cell.split(':')
      return `<figure class="dt-pic" style="--span:${span}${start ? `;--start:${start}` : ''}">${img(w.dir + '/' + file)}<figcaption>(${String(++k).padStart(2, '0')}) ${pair(w.cap[file])}</figcaption></figure>`
    }).join('')}</div>`).join('')}
  </div>
  <a class="dt-next" href="#/${next.id}" ${look(next)}><span>${t('next')}<span class="sr"> ${plain(nameOf(next))}</span></span><span class="dt-title">${title(next, 'data-cap="0.24"')}</span></a>`
}

/** Fetches what a page shows first, so that it never comes up with holes in it. */
const keep = keeper()
const warm = id => keep(id, async () => {
  const w = of(id), pics = w.rows.slice(0, 2).flat().map(cell => { const i = new Image(); i.src = `./img/${w.dir}/${cell.split(':')[0]}.webp`; return i })
  await Promise.all(pics.map(i => i.decode()))
  return pics // as long as somebody holds them, they stay decoded
}).catch(() => {}) // the page asks for its pictures itself

let typed = false // the way to this page was the Enter key

export default {
  colors: id => ({ bg: of(id).c, fg: of(id).i }),
  html, warm,
  mount(root, site) {
    const { id, nav } = root.querySelector('.dt-head').dataset, next = after(id).id
    // The top bar has the ink of this page from the first frame on, instead of fading into it.
    const bar = root.querySelector('.sub-bar'), fade = on => { for (const el of bar.children) el.style.transition = on }
    fade('none'); bar.dataset.mark = bar.dataset.menu = nav
    requestAnimationFrame(() => requestAnimationFrame(() => fade('')))
    if (typed) { typed = false; root.querySelector('.sub-close').focus({ preventScroll: true }) } // the link that had the focus went with the old page
    // The page was opened in the exhibition or from the sheets. Whichever it was goes along to the next building, and that is where closing leads back to.
    const room = site.steps.at?.startsWith('hall-') ? 'hall-' : '', follow = id => site.goTo({ at: room + id })
    if (calm) { root.querySelector('.dt-next').addEventListener('click', e => { typed = !e.detail; follow(next) }); return {} }
    const rise = createRise(root, id), turn = createTurn(root, { next, print: html, warm, arrive })
    return {
      measure(size) { rise.measure(size); turn.measure(size) },
      frame(y, dt) { rise.frame(); turn.frame(y, dt) },
      destroy: () => turn.destroy(),
    }

    /** The page changes as if the next card, or the next sheet, had been clicked. */
    function arrive(id, key) {
      typed = !!key; follow(id)
      document.querySelector(room ? `.card[data-stop="hall-${id}"] a` : `.sheet[data-work="${id}"] .sp-title a`)?.click()
      if (location.hash !== '#/' + id) location.hash = '#/' + id
    }
  },
}
