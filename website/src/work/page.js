// The six projects between the room and the exhibition, one screen each, as HTML: the giant word behind, the object in front of it,
// and underneath what it is, a line about it, and the way into its page. Laid out like the first screen of that page.
// No id here may be called like a stop (`work-…`): opened at that address, the browser would go there by itself, and in a pinned screen it runs ahead of itself without end.
import { gl } from '../lib/exhibit.js'
import { go, t } from '../lib/html.js'
import { PROJECTS } from '../projects.js'

const NOTE = { rushmore: 'work.rushmore' } // the other pages begin with a line that fits here as well

export const workPage = () => `
<section class="works">
  <div class="works-pin" data-nav="dark">${PROJECTS.map(({ id, word }) => `
    <article class="work work-${id}" data-work="${id}" data-at="work-${id}">
      <p class="word" lang="en" data-word="${word}" aria-hidden="true">${word}</p>
      ${gl()}
      <div class="cap">
        <div class="cap-l">${t(id + '.name', 'h2', `id="show-${id}"`)}${t(id + '.lead', 'p')}</div>
        <div class="cap-r">${t(NOTE[id] ?? id + '.a', 'p')}${go('show', id, 'see')}</div>
      </div>
    </article>`).join('')}
  </div>
</section>`
