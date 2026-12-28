// What walks through each building, and what it has become at every stop.
// A room keeps the last thing it made on show, and hands a copy on. So the whole story can be read at any moment, moving or not.
import rushmore from './flow/rushmore.webp'
import toy from './flow/rushmore-toy.webp'
import relief from './flow/relief.webp'
import viewer from './flow/viewer.webp'
import keycap from './flow/keycap.webp'
import keychain from './flow/keychain.webp'
import graffiti from './flow/graffiti.webp'

const four = name => [0, 1, 2, 3].map(i => name + i)
const row = (src, names, ratio = 1) => Object.fromEntries(names.map((name, i) => [name, { src, i, n: names.length, ratio }]))
/** Paper cut-outs, one row of pictures per project. */
const CAST = {
  relief: row(relief, ['picture', 'depth', 'slab', 'relief']),
  rushmore: { ...row(rushmore, [...four('raw'), ...four('photo'), ...four('head')]), ...row(toy, ['box', 'toy', ...Array.from({ length: 11 }, (_, i) => 'toy' + (i + 1))], 220 / 144) },
  viewer: row(viewer, ['texture', 'wire', 'normal', 'clay', 'robot']),
  keycap: row(keycap, ['picture', 'head', 'base', 'cap']),
  keychain: row(keychain, ['photo', 'relief', 'tag']),
  graffiti: row(graffiti, ['sticker', 'mesh', 'bag']),
}
/** Not everything a service hands on has a shape: a list of settings or steps, a message. Drawn in the project's own dark colour. */
const PAPER = {
  list: ink => `<path d="M22 8h46l12 12v72H22z" fill="#fff6ec"/><path d="M68 8v12h12" fill="none" stroke="${ink}" stroke-width="3"/><path d="M32 38l4 4 7-8M32 56l4 4 7-8M32 74l4 4 7-8M50 39h20M50 57h20M50 75h13" fill="none" stroke="${ink}" stroke-width="4.5"/>`,
  chat: ink => `<path d="M8 18h84v50H46L28 86V68H8z" fill="#fff6ec"/><path d="M22 36h56M22 51h36" fill="none" stroke="${ink}" stroke-width="5"/>`,
}

/*
 * rest: part → what stands there; [look, 4] is a group of four.
 * legs: [beat, way, look, how many, wait]: who turns up when, and after how long it leaves. Two ways in a row: it goes straight through the room in between.
 * loop: after so many beats the next batch sets off, usually before the last one is out.
 * turn: the part whose toy is cranked when a new one arrives.
 */
const STORY = {
  relief: {
    loop: 6.4,
    rest: { picture: 'picture', depth: 'depth', core: 'slab', web: 'relief', api: 'list', build: 'relief', files: 'relief' },
    legs: [[0, 'picture>depth', 'picture'], [1.6, 'depth>core', 'depth'], [3.2, 'core>web', 'slab'], [3.2, 'core>build', 'slab'], [5, 'web>api', 'list'], [6.4, 'api>build', 'list'], [8, 'web>files', 'relief'], [8, 'build>files', 'relief']],
  },
  rushmore: {
    loop: 6.5, turn: 'toy',
    rest: { photos: ['raw', 4], web: ['raw', 4], agent: 'chat', api: 'list', prep: ['photo', 4], heads: ['head', 4], parts: 'box', fit: 'toy', toy: 'toy' },
    legs: [[0, 'photos>web', 'raw', 4], [1.6, 'web>api api>prep', 'raw', 4], [0.4, 'agent>api', 'chat'], [4, 'prep>heads', 'photo', 4], [5.9, 'heads>fit', 'head', 4], [5.9, 'api>fit', 'list'], [6.2, 'parts>fit', 'box'], [8, 'fit>toy', 'toy']],
  },
  viewer: {
    loop: 5.4,
    rest: { file: 'wire', worker: 'normal', texture: 'texture', camera: 'normal', shade: 'clay', screen: 'robot' },
    legs: [[0, 'file>worker', 'wire'], [0.5, 'file>texture', 'texture'], [1.9, 'worker>camera', 'normal'], [2.4, 'texture>shade', 'texture'], [3.8, 'camera>screen', 'normal'], [4, 'shade>screen', 'clay']],
  },
  keycap: {
    loop: 6,
    rest: { picture: 'picture', head: 'head', core: 'base', web: 'cap', build: 'cap', cap: 'cap' },
    legs: [[0, 'picture>head', 'picture'], [1.7, 'head>core', 'head'], [3, 'core>web', 'cap', 1, 0.7], [3, 'core>build', 'cap', 1, 0.7], [5.4, 'web>cap', 'cap'], [5.7, 'build>cap', 'cap']],
  },
  keychain: {
    loop: 5.6,
    rest: { photo: 'photo', web: 'photo', shop: 'photo', api: 'list', core: 'relief', order: 'tag' },
    legs: [[0, 'photo>web', 'photo'], [2.8, 'photo>shop', 'photo'], [1.9, 'web>api api>core', 'photo'], [4.7, 'shop>api api>core', 'photo'], [5.6, 'core>order', 'relief']],
  },
  graffiti: {
    loop: 4.6,
    rest: { picture: 'sticker', ray: 'sticker', sticker: 'mesh', export: 'bag' },
    legs: [[0, 'picture>ray', 'sticker'], [1.6, 'ray>sticker', 'sticker'], [3.2, 'sticker>export', 'mesh']],
  },
}

/** CSS for a look: which cell of which sheet. */
export function picture(id, look, ink) {
  const s = CAST[id]?.[look]
  if (s) return { ratio: s.ratio, css: `background:url(${s.src}) ${s.n > 1 ? s.i / (s.n - 1) * 100 : 0}% 0/${s.n * 100}% 100%` }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" stroke-linejoin="round">${(PAPER[look] ?? PAPER.list)(ink)}</svg>`
  return { ratio: 1, css: `background:url('data:image/svg+xml,${encodeURIComponent(svg)}') 0 0/100% 100%` }
}
/** The cell of the turning toy after `turns` turns of the crank. */
export const crank = (id, turns) => { const k = ((Math.round(turns * 12) % 12) + 12) % 12, s = CAST[id]['toy' + (k || '')]; return `${s.i / (s.n - 1) * 100}% 0` }

/** The story of a project, checked against its map: a part or a flow this file does not know about gets plain paper, and one that is gone is left out. */
export function story(id, { parts, flows }) {
  const s = STORY[id] ?? { rest: {}, legs: [] }, known = new Set(flows.map(f => f.join('>'))), group = x => (Array.isArray(x) ? x : [x ?? 'list', 1])
  const legs = s.legs.map(([t, way, look, n = 1, wait = 0]) => ({ t, ways: way.split(' '), look, n, wait })).filter(l => l.ways.every(w => known.has(w)))
  const told = new Set(legs.flatMap(l => l.ways)), depth = p => Math.max(0, ...flows.filter(f => f[1] === p && f[0] !== p).map(f => 1 + depth(f[0])))
  for (const [a, b] of flows) if (!told.has(a + '>' + b)) legs.push({ t: depth(a) * 1.6, ways: [a + '>' + b], look: 'list', n: 1, wait: 0 })
  return { loop: s.loop ?? 6, turn: s.turn, legs, rest: new Map(parts.map(p => [p.id, group(s.rest[p.id])])) }
}
/** A group is a row of pictures: `raw` with four of them is raw0 to raw3. */
export const names = (look, n) => (n > 1 ? Array.from({ length: n }, (_, i) => look + i) : [look])
