// One object on one stage, as HTML: giant word behind, title and lead bottom left, notes bottom right that change with the scroll.
import { C } from '../content/index.js'
import { aria, t } from './html.js'

/** The canvas of a stage, and what stands there when nothing can be drawn on it. */
export const gl = () => `<canvas class="gl" role="img" ${aria('model')}></canvas>${t('failed', 'p', 'class="gl-failed"')}${t('flat', 'p', 'class="gl-flat"')}`

/** `a`, `b`: the stretch of scroll (0–1) in which a note is up. `notes`: more of them, as [path, from, to]. `over`: HTML on top of the canvas. `at`: the stops it belongs to, on the home page. */
export const exhibit = (id, word, { links = '', nav = 'dark', a = [0.3, 0.62], b = [0.66, 2], notes = [], low = 0, over = '', at = '' } = {}) => `
<section class="stage ex ex-${id}" data-stage="${id}" data-nav="${nav}"${at && ` data-at="${at}"`}>
  <div class="pin">
    <p class="word" lang="en" data-word="${word}"${low ? ` data-low="${low}"` : ''} aria-hidden="true">${word}</p>
    ${gl()}
    ${over}
    <div class="cap">
      <div class="cap-l">${t(id + '.name', 'h2')}${t(id + '.lead', 'p')}</div>
      <div class="cap-r">
        <div class="notes">
          ${t(id + '.a', 'p', `class="note" data-in="${a[0]}" data-out="${a[1]}"`)}
          ${C[id].b ? t(id + '.b', 'p', `class="note" data-in="${b[0]}" data-out="${b[1]}"`) : ''}
          ${notes.map(([k, i, o]) => t(k, 'p', `class="note" data-in="${i}" data-out="${o}"`)).join('')}
        </div>
        ${links && `<p class="links">${links}</p>`}
      </div>
    </div>
  </div>
</section>`
