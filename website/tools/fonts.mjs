// Cuts the Chinese font down to the characters that are on the site: the whole font comes in a hundred pieces, and one Chinese page needed 28 of them, 1.4 MB.
// Run it again when Chinese text has changed:  node tools/fonts.mjs   (needs `uv`, which brings fontTools along for the moment)
// A character that is missing is no accident to worry about: the system's own Chinese font steps in.
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { C } from '../src/content/index.js'
import { page } from '../src/page.js'

const ROOT = new URL('..', import.meta.url).pathname.replace(/%20/g, ' '), NOTO = join(ROOT, 'node_modules/@fontsource-variable/noto-sans-sc'), OUT = join(ROOT, 'public/fonts'), tmp = mkdtempSync(join(tmpdir(), 'fonts-'))
const wide = text => new Set([...text].filter(c => c > '\u2e7f' || '→≈'.includes(c))) // the rest is in Roboto Flex
const words = o => (Array.isArray(o) ? o.filter(x => typeof x === 'string').join('') : o && typeof o === 'object' ? Object.values(o).map(words).join('') : '')
const all = dir => readdirSync(dir, { withFileTypes: true }).map(f => (f.isDirectory() ? all(join(dir, f.name)) : /\.(js|css|html)$/.test(f.name) && f.name !== 'noto.css' ? readFileSync(join(dir, f.name), 'utf8') : '')).join('')
const html = page('zh'), top = html.slice(0, html.indexOf('</section>'))

const pyft = (from, to, chars) => execFileSync('uv', ['run', '--quiet', '--no-project', '--with', 'fonttools', '--with', 'brotli', 'pyftsubset', from, `--output-file=${to}`, '--flavor=woff2', `--unicodes=${codes(chars)}`,
  '--layout-features=kern,halt,palt,ccmp,locl,liga', '--drop-tables+=vhea,vmtx'], { stdio: ['ignore', 'inherit', 'inherit'] })
const codes = chars => [...chars].map(c => c.codePointAt(0)).sort((a, b) => a - b).map(n => 'U+' + n.toString(16).toUpperCase()).join(',')
/** The same as the shortest list of ranges. */
const ranges = chars => { const n = [...chars].map(c => c.codePointAt(0)).sort((a, b) => a - b), list = []; for (const x of n) { const l = list.at(-1); if (l && l[1] === x - 1) l[1] = x; else list.push([x, x]) } return list.map(([a, b]) => 'U+' + a.toString(16) + (b > a ? '-' + b.toString(16) : '')).join(', ') }
const face = (src, chars) => `@font-face { font-family: 'Noto Sans SC Variable'; font-display: swap; font-weight: 100 900; src: url('${src}') format('woff2'); unicode-range: ${ranges(chars)}; }`

const done = new Set(), take = chars => { const mine = new Set([...chars].filter(c => !done.has(c))); mine.forEach(c => done.add(c)); return mine }
const rules = []

// Two characters that the English page needs as well stand in the styles themselves.
const css = readFileSync(join(NOTO, 'wght.css'), 'utf8')
for (const c of take('中→')) {
  const n = c.codePointAt(0), rule = css.split('@font-face').find(r => (r.match(/unicode-range: ([^;]+)/)?.[1] ?? '').split(', ').some(x => { const [a, b = a] = x.slice(2).split('-').map(h => parseInt(h, 16)); return n >= a && n <= b })), to = join(tmp, 'one.woff2')
  pyft(join(NOTO, rule.match(/files\/[^)]+/)[0]), to, new Set([c])); rules.push(face('data:font/woff2;base64,' + readFileSync(to).toString('base64'), new Set([c])))
}

const PARTS = {
  first: top + words(C.desk) + words(C.viewer.screen), // the first screen, the monitor in it included
  home: html + words(C.hall), // the rest of the home page
  rest: all(join(ROOT, 'src')), // the project pages
}
mkdirSync(OUT, { recursive: true })
for (const [name, text] of Object.entries(PARTS)) {
  const chars = take(wide(text)), to = join(OUT, `noto-sans-sc-${name}.woff2`)
  pyft(join(NOTO, 'files/noto-sans-sc-chinese-simplified-wght-normal.woff2'), to, chars); rules.push(face(`/fonts/noto-sans-sc-${name}.woff2`, chars))
  console.log(name.padEnd(6), chars.size, 'characters', (statSync(to).size / 1024).toFixed(0), 'KB')
}
writeFileSync(join(ROOT, 'src/styles/noto.css'), `/* Written by tools/fonts.mjs: the Chinese characters of the site, cut out of Noto Sans SC. */\n${rules.join('\n')}\n`)
writeFileSync(join(OUT, 'NOTO-SANS-SC-OFL.txt'), readFileSync(join(NOTO, 'LICENSE')))
