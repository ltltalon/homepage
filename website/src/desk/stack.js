// The names of the tools that run behind the last room, counted from the stack lists of the projects: the more of them use one, the larger it is.
import { C } from '../content/index.js'
import { PROJECTS } from '../projects.js'

const FILES = ['glTF', 'GLB', 'OBJ', 'STL', 'DXF', 'KTX2', 'Draco'] // kinds of files, not tools
const uses = {}
for (const { id } of PROJECTS) for (const name of new Set(C[id].tech.stack.flatMap(([, names]) => names.split(', ')))) if (!FILES.includes(name)) uses[name] = (uses[name] ?? 0) + 1
uses.WebGL = PROJECTS.length // written down only once, but all of them run on it

/** All of them, the most used first. */
export const TOOLS = Object.keys(uses).sort((a, b) => uses[b] - uses[a])

const COPIES = 4 // of every row, one behind the other: when the first has left the picture, it starts again. Enough for a screen seven times as wide as it is high
const letters = names => names.join('').length
/** One row for each number of projects: large and narrow letters at the top, small and wide ones at the bottom. A phone puts two rows into one line (desk.css). */
const row = ([n, names]) => `<p class="run" style="--n:${n};--wide:${Math.round(151 * (30 / 151) ** ((n - 1) / (PROJECTS.length - 1)))};--long:${letters(names)}">${Array.from({ length: COPIES }, (_, i) => `<span class="lot" style="--i:${i}">${names.map(name => `<span>${name}</span>`).join('')}</span>`).join('')}</p>`

export function stack() {
  const rows = [...new Set(Object.values(uses))].sort((a, b) => b - a).map(n => [n, TOOLS.filter(name => uses[name] === n)]), pairs = []
  for (let i = 0; i < rows.length; i += 2) pairs.push(rows.slice(i, i + 2))
  return `<div class="stack" lang="en" translate="no" aria-hidden="true" style="--all:${rows.reduce((sum, [n]) => sum + n + 1, -1)}">${pairs.map(pair => `
    <div class="pair" style="--long:${letters(pair.flatMap(([, names]) => names))}">${pair.map(row).join('')}</div>`).join('')}
  </div>`
}
