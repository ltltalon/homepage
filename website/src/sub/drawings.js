// The page of drawings for one building.
import { WORKS, EXHIBITION, nameOf } from '../content/works.js'
import { facts, title } from '../arch/page.js'
import { img, pair, plain, t } from '../lib/html.js'
import { keeper } from '../lib/keep.js'
import { createHang, createRise, createTurn } from './drawings.move.js'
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

export default {
  html, warm,
  moves: { rise: createRise, hang: createHang, turn: createTurn },
}
