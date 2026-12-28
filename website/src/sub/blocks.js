// The technical part of a project page, the same kit on all six: what I did, what it is built with, how the parts connect, and what went wrong in each and what fixed it.
//
// Everything is made of the same three materials. Walls and lines are the drawing. A solid block is something that exists: a tool, the room being read about, a result.
// A broken wall is a problem; it closes while its solution is read.
//
// The texts are in src/content (`tech`): mine, stack [[who, 'tool, tool']], map { parts, flows }, fixes [{ at, was, did, now }].
// Numbers in `now` ("from 61 MB to 37 MB") become bars by themselves (result.js).
import { C } from '../content/index.js'
import { pair, t } from '../lib/html.js'
import { project } from '../projects.js'
import { diagram } from './diagram.js'
import { glue } from './lines.js'
import { result } from './result.js'

/** How bright a colour is, 0–1: the ink of the top bar depends on it. */
const light = hex => [0.299, 0.587, 0.114].reduce((sum, k, i) => sum + k * parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) / 255, 0)

/** Who works with what, as a street front: every service a building, every tool a floor, the first one on the ground. */
const stack = list => `
  <dl class="towers" style="--n:${list.length}">${list.map(([who, what]) => `
    <div class="tower">${pair(who, 'dt')}${what.split(', ').map(x => `<dd>${x}</dd>`).join('')}</div>`).join('')}
  </dl>`

/** The number of a result, once for each language, as the sentences count in different units. */
const figure = now => now.map((text, i) => {
  const r = result(text, i ? 'en' : 'zh'), cls = `won-n ${i ? 'en' : 'zh'}`
  if (!r) return ''
  const n = ([num, unit]) => `<b>${num.replace(/^1e-(\d+)$/, '10<sup>−$1</sup>')}</b>${unit && `<i>${unit}</i>`}`
  if (!r.from) return `<div class="${cls} is-one" aria-hidden="true"><p>${n(r.to)}</p></div>`
  return `<div class="${cls}" data-a="${r.a}" data-b="${r.b}" data-from="${r.from[0]}" data-to="${r.to[0]}" data-unit0="${r.from[1]}" data-unit1="${r.to[1]}" data-step="${r.step}" aria-hidden="true">
    <span class="won-was" style="${r.a > 0.6 ? 'right:0' : `left:${r.a * 100}%`}">${r.from.join(' ').trim()}</span>
    <div class="won-bar"><p>${n(r.to)}</p><div class="won-fill"><p>${n(r.to)}</p></div></div>
  </div>`
}).join('')

/** `does`: what the part is for, where the plan has no room to say it (on a phone); once per part. */
const fix = (f, { name, does }) => `
  <li class="fix" data-at="${f.at}">
    <div class="fix-in">
      <span class="fix-wall" aria-hidden="true">${'<i></i>'.repeat(6)}</span>
      <p class="fix-at">${pair(name, 'b')}${does ? pair(does, 'span') : ''}</p>
      ${pair(glue(f.was), 'p', 'class="fix-was"')}
      ${pair(f.did, 'p', 'class="fix-did"')}
    </div>
    <div class="won">${figure(f.now)}${pair(glue(f.now), 'p', `class="won-say${f.now.some((s, i) => result(s, i ? 'en' : 'zh')) ? '' : ' is-solid'}"`)}</div>
  </li>`

export function tech(id) {
  const { mine, stack: tools, map, fixes } = C[id].tech, dark = light(project(id)?.fg ?? '#000000') < 0.5
  return `
<section class="tech" data-nav="${dark ? 'light' : 'dark'}" data-solid>
  <div class="tech-top">
    ${pair(glue(mine), 'p', 'class="tech-mine"')}
    ${t('tech.stack', 'h3', 'class="sr"')}
    ${stack(tools)}
  </div>
  <div class="tech-body">
    <div class="tech-map">${diagram(id)}</div>
    <div class="tech-list">
      ${t('tech.fixes', 'h3')}
      <ol>${fixes.map((f, i) => { const p = map.parts.find(p => p.id === f.at) ?? { name: ['', ''] }; return fix(f, fixes.findIndex(q => q.at === f.at) === i ? p : { name: p.name }) }).join('')}</ol>
    </div>
  </div>
</section>`
}
