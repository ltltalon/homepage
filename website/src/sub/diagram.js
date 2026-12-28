// How the parts of a product connect, drawn as an architect's floor plan: a service is a room, and what one hands to the next goes through a door.
// First the plan has the screen to itself. Then it moves over for the problems (on a phone: up), and the room a problem happened in lights up, its walls giving way.
// Picking a room leads to its problem.
import { C } from '../content/index.js'
import { calm, clamp, ease, lerp, span } from '../gl/engine.js'
import { pair, t } from '../lib/html.js'
import { breakWell } from './lines.js'
import { along, share, site, survey, tree } from './plan.js'
import { crank, names, picture, story } from './story.js'

const BAR = 54 // the top bar
const BEAT = 1.25 // seconds
const HOLD = 0.3, DOCK = 0.55 // screens of scroll: how long the plan stays, how long it takes to move over
const LINES = ['glass', 'way', 'swing', 'leaf', 'arrow']
const AIR = 8 // px between the words in a room and what stands below them: it jumps a little when something new arrives
const LENS = 1.8 // things are drawn this much larger and shown smaller: the browser keeps one picture of each, and it must stay sharp in the lit room

/** What stands outside is only a name, unless there is a problem to go to. */
const outside = (p, busy) => `<${busy ? 'button type="button"' : 'p'} class="spot" data-part="${p.id}">${pair(p.name)}</${busy ? 'button' : 'p'}>`

export function diagram(id) {
  const { parts } = C[id].tech.map
  return `
<div class="map" data-map="${id}">
  <div class="map-in">
    ${t('tech.map', 'h3')}
    <svg class="map-draw" aria-hidden="true">
      <defs><clipPath id="lit-${id}"><path class="lit"/></clipPath></defs>
      <g class="trees"></g><path class="lit"/><path class="hover"/>
      <g id="lines-${id}" style="opacity:var(--grown)">${LINES.map(c => `<path class="ln-${c}"/>`).join('')}</g>
      <g class="inside" clip-path="url(#lit-${id})"><use href="#lines-${id}"/></g>
      <path class="wall-in"/><path class="wall-out"/>
    </svg>
    <div class="map-things" aria-hidden="true"></div>
    ${parts.map(p => (p.tech
      ? `<button type="button" class="room" data-part="${p.id}"><span class="room-in">${pair(p.name, 'b')}<i>${p.tech}</i>${pair(p.does, 'span')}</span></button>`
      : outside(p, C[id].tech.fixes.some(f => f.at === p.id)))).join('')}
  </div>
</div>`
}

/** A value on a spring. */
const spring = x => ({
  x, v: 0,
  to(goal, k, c, dt) { this.v += ((goal - this.x) * k - this.v * c) * dt; this.x += this.v * dt; if (Math.abs(goal - this.x) + Math.abs(this.v) * 0.05 < 1e-3) { this.x = goal; this.v = 0; return false } return true },
})
/** A walk: a small step back, off, and a little too far. */
const stride = t => { const c = 1.05, x = 2 * t; return t <= 0 ? 0 : t >= 1 ? 1 : x < 1 ? x * x * ((c + 1) * x - c) / 2 : ((x - 2) ** 2 * ((c + 1) * (x - 2) + c) + 2) / 2 }
const land = t => { const x = 1 - t; return 1 - x * x * (1 + 1.2 * x) / 2.2 - 0.06 * Math.sin(Math.PI * clamp((t - 0.8) / 0.2)) * (t > 0.8) } // comes down fast, sits, gives a little
const pop = t => { const c = 1.9, x = clamp(t) - 1; return 1 + (c + 1) * x ** 3 + c * x * x }

/** Counts from one number to the other: `read(0–1)` → [number, unit]. From seconds to milliseconds it changes the unit on the way. */
function counter({ from, to, unit0, unit1, step }) {
  const a = +from.replace(/,/g, ''), z = +to.replace(/,/g, ''), digits = Math.max(...[from, to].map(v => v.split('.')[1]?.length ?? 0))
  return p => {
    if (p >= 1) return [to, unit1]
    if (unit0 === unit1) return [lerp(a, z, p).toFixed(digits), unit1]
    const v = a * ((z * step) / a) ** p
    return v >= 1 ? [v.toFixed(0), unit0] : [(v / step).toFixed(0), unit1]
  }
}

/** Brings the technical part inside `root` to life. `scroller`: the element that scrolls. */
export function createDiagram(root, scroller) {
  const map = root.querySelector('.map')
  if (!map) return { measure() {}, frame() {}, destroy() {} }
  const id = map.dataset.map, data = C[id].tech.map, ink = getComputedStyle(root).getPropertyValue('--fg').trim() || '#120806'
  const $ = (s, from = map) => from.querySelector(s), $$ = (s, from = map) => [...from.querySelectorAll(s)]
  const body = map.closest('.tech-body'), inner = $('.map-in'), svg = $('.map-draw'), box = $('.map-things'), draw = Object.fromEntries([...LINES.map(c => [c, $('.ln-' + c, svg)]), ...['wall-in', 'wall-out', 'hover'].map(c => [c, $('.' + c, svg)])]), lits = $$('.lit', svg), trees = $('.trees', svg)
  const fixes = $$('.fix', body).map(el => ({ el, at: el.dataset.at, wall: $('.fix-wall', el), bars: [] }))
  const flip = ({ parts, flows }) => ({ flows, parts: parts.map(p => ({ ...p, at: [p.at[1], p.at[0]] })) }) // on a tall screen the building is entered from above
  const large = $$('.tech-mine, .fix-was, .won-say', root), small = $$('.room span span, .fix-at span', root)
  const towers = $$('.tower', root).map(el => ({ el, floors: $$('dd', el), base: 0, q: -1 }))
  const plans = { wide: survey(data), tall: survey(flip(data)) }
  const tale = story(id, data)
  for (const p of Object.values(plans)) for (const s of p.spots.values()) { const [look, n] = tale.rest.get(s.id); s.n = n; s.broad = picture(id, names(look, n)[0], ink).ratio }

  let b, size = {}, dims, g, trails, phone = false, low = false
  let top = 0, end = 0, seen = false, stale = true, on = null, at = -1, hover = null, picked = null, pickedY = 0, time = 0
  const light = new Map(data.parts.map(p => [p.id, { from: spring(0), to: spring(0), x: 0 }])), space = new Map(data.parts.map(p => [p.id, spring(0)])), pan = spring(0)
  const rooms = new Map($$('[data-part]').map(el => [el.dataset.part, el]))

  /* ---------- things ---------- */
  const thing = (look, i, n) => { const el = document.createElement('i'), p = picture(id, look, ink); el.style.cssText = p.css; box.append(el); return { el, i, n, ratio: p.ratio, look, shown: '' } }
  const crowd = (look, n) => names(look, n).map((l, i) => thing(l, i, n))
  const stays = new Map([...tale.rest].map(([part, [look, n]]) => [part, { look, n, items: crowd(look, n) }]))
  const legs = tale.legs.map(l => ({ ...l, from: l.ways[0].split('>')[0], to: l.ways.at(-1).split('>')[1], items: crowd(l.look, l.n) }))
  function put(o, x, y, turn, sx, s) {
    const css = s < 0.01 || Math.abs(sx) < 0.01 ? 'scale(0)' : `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) rotate(${turn.toFixed(1)}deg) scale(${(sx * s / LENS).toFixed(4)},${(s / LENS).toFixed(4)})`
    if (css !== o.shown) o.el.style.transform = o.shown = css
  }
  const spread = (i, n, part) => { const m = i - (n - 1) / 2; return { x: m * g.size * (g.spot(b.spots.get(part)).step || 0.25), y: m * m * g.size * 0.02, turn: m * 5 } } // a group is held like a hand of cards
  const zoom = part => 1 + ((b.spots.get(part).zoom ?? 1) - 1) * clamp(light.get(part).x, 0, 1.2) * (dims.k ?? 0) // what stands in the lit room is larger, on the same ground

  function act(dt, grown) {
    time += dt / BEAT
    const gone = new Map(), passing = [] // what each part has just been handed; where everybody is
    for (const l of legs) {
      const len = l.ways.length * 0.35 + 0.75, tau = ((time - l.t) % tale.loop + tale.loop) % tale.loop, late = time < l.t, trail = trails.get(l.ways.join(' '))
      const dest = stays.get(l.to), same = dest?.look === l.look, merge = dest?.n !== l.n, za = zoom(l.from), zb = zoom(l.to)
      for (const o of l.items) {
        const start = 0.12 + l.wait + o.i * 0.12, q = (tau - start) / len, over = tau - start - len
        if (late || calm || tau < 0.02 || over > 0.3) { put(o, 0, 0, 0, 1, 0); continue }
        const p = along(trail, stride(q)), r = along(trail, stride(q + 0.02)), z = lerp(za, zb, ease(clamp(q * 1.6 - 0.3))), f = spread(o.i, o.n, q < 0.5 ? l.from : l.to), k = 1 - ease(clamp(Math.min(q, 1 - q) / 0.2)) // the hand of cards becomes a queue, and a hand again
        const lift = 1 + 0.1 * ease(clamp(Math.min(tau / 0.12, (len + start + 0.05 - tau) / 0.12)))
        const lean = clamp((r.x - p.x) / g.size * 60, -9, 9)
        put(o, p.x + f.x * k * z, p.y + f.y * k - (z - 1) * g.size / 2, f.turn * k + lean * (1 - k), over > 0 && !merge && !same ? 1 - ease(clamp(over / 0.13)) : 1, z * lift * (over > 0 && merge ? 1 - ease(clamp(over / 0.16)) : 1) * (over > 0.01 && same && !merge ? 0 : 1))
        if (q > 0 && q < 1) passing.push(p)
        if (over > 0) { if (!gone.has(l.to)) gone.set(l.to, []); gone.get(l.to)[merge ? 0 : o.i] = { over, same: same || merge } }
      }
      if (!calm && !late && tale.turn === l.to) { const since = tau - len - 0.4; if (since > 0) dest.turned = since }
    }
    for (const [part, s] of stays) {
      const p = g.spot(b.spots.get(part)), since = gone.get(part), z = zoom(part)
      for (const o of s.items) {
        const f = spread(o.i, o.n, part), w = since?.[s.n > 1 ? o.i : 0], wide = !w || w.same ? 1 : w.over < 0.13 ? 0 : pop((w.over - 0.13) / 0.17)
        const bump = w?.same ? 1 + 0.12 * Math.sin(Math.PI * clamp(w.over / 0.3)) : 1
        put(o, p.x + f.x * z, p.y + f.y - (z - 1) * g.size / 2, f.turn, wide, bump * grown * z)
        if (part === tale.turn) { const turns = calm ? 0 : 2 * ease(clamp((s.turned ?? 0) / 2.4)), cell = crank(id, turns); if (o.cell !== cell) o.el.style.backgroundPosition = o.cell = cell }
      }
    }
    return passing
  }

  /* ---------- the building ---------- */
  const doors = new Map() // door → how far open
  const weights = (n, first, last, more, much) => Array.from({ length: n }, (_, i) => 1 + [...b.spots.values()].reduce((w, s) => (s.end || i < s[first] || i > s[last] ? w : Math.max(w, much(s) * more / (s[last] - s[first] + 1))), 0))
  function build(k) { // k: 0 the plan has the screen, 1 it has moved over
    const { full, dock } = dims, weight = (n, first, last, m) => weights(n, first, last, m, s => space.get(s.id).x)
    const X0 = share(full.w, weight(b.cols, 'c0', 'c1', 0), full.cols), X1 = share(dock.w, weight(b.cols, 'c0', 'c1', dims.widen), dock.cols)
    const Y0 = share(full.h, weight(b.rows, 'r0', 'r1', 0), full.rows), Y1 = share(dock.h, weight(b.rows, 'r0', 'r1', dims.heighten), dock.rows)
    const mix = (a, z) => a.map((v, i) => lerp(v, z[i], k)), X = mix(X0, X1), Y = mix(Y0, Y1).map(v => v + lerp(full.y, dock.y, k)), s = lerp(full.size, dock.size, k)
    g = { ...site(b, { X, Y, size: s, wall: dims.wall, gap: dims.gap }), size: s, X, Y }
    const w = g.walls(), f = n => n.replace(/\d+\.\d+/g, v => (+v).toFixed(1))
    draw['wall-out'].setAttribute('d', f(w.out)); draw['wall-in'].setAttribute('d', f(w.in)); draw.glass.setAttribute('d', f(w.glass))
    trails = new Map()
    const one = way => g.trail(b.ways.get(way))
    draw.way.setAttribute('d', g.paths())
    for (const l of legs) {
      const key = l.ways.join(' '), t = l.ways.map(one)
      trails.set(key, t.slice(1).reduce((a, z) => ({ pts: [...a.pts, ...z.pts], far: [...a.far, ...z.far.map(d => d + a.far.at(-1))] }), t[0]))
    }
    draw.swing.setAttribute('d', f(b.doors.map(d => g.swing(d)).join(''))); draw.arrow.setAttribute('d', f(b.doors.filter(d => d.out).map(d => g.arrow(d)).join('')))
    b.gardens.forEach((c, i) => trees.children[i]?.setAttribute('transform', `translate(${((X[c.c] + X[c.c + 1]) / 2).toFixed(1)} ${((Y[c.r] + Y[c.r + 1]) / 2).toFixed(1)})`))
    box.style.setProperty('--s', (s * LENS).toFixed(1) + 'px')
    for (const spot of b.spots.values()) {
      const el = rooms.get(spot.id)
      if (spot.end) { const p = g.spot(spot); el.style.transform = `translate(${p.x.toFixed(1)}px,${(b === plans.tall && !spot.r ? p.y - s * 0.66 - el.high : p.y + s * 0.76).toFixed(1)}px)`; el.style.width = (X[spot.c + 1] - X[spot.c] - dims.wall - 4).toFixed(1) + 'px'; continue }
      const x = X[spot.c0], y = Y[spot.r0]
      el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; el.style.width = (X[spot.c1 + 1] - x).toFixed(1) + 'px'; el.style.height = (Y[spot.r1 + 1] - y).toFixed(1) + 'px'
      el.firstElementChild.style.width = (g.words(spot)).toFixed(1) + 'px'
      const say = k < 0.5 ? spot.wideFull : spot.wideDock
      if (el.say !== say) { el.say = say; el.firstElementChild.lastElementChild.style.width = say.toFixed(1) + 'px'; el.classList.toggle('is-short', k < 0.5 ? spot.wideFullOver : spot.wideDockOver) }
    }
  }
  const floor = (s, a = 0, z = 1) => { // of a room, from `a` to `z` of its width; outside, a square plate
    const p = g.spot(s), r = g.size * 0.72 * (z - a), W = g.X[s.c1 + 1] - g.X[s.c0], [x, y, w, h] = s.end ? [p.x - r, p.y - r, r * 2, r * 2] : [g.X[s.c0] + W * a, g.Y[s.r0], W * (z - a), g.Y[s.r1 + 1] - g.Y[s.r0]]
    return `M${x.toFixed(1)} ${y.toFixed(1)}h${w.toFixed(1)}v${h.toFixed(1)}h${(-w).toFixed(1)}Z`
  }

  function swing(passing, dt) {
    let d = ''
    for (const door of b.doors) {
      if (!doors.has(door)) doors.set(door, spring(0))
      const s = doors.get(door), q = g.door(door), near = passing.some(p => Math.hypot(p.x - q.x, p.y - q.y) < g.size * 0.95)
      if (!calm) for (let i = 0; i < 2; i++) s.to(near ? 1 : 0, near ? 300 : 90, near ? 26 : 9, dt / 2)
      d += g.leaf(door, s.x)
    }
    draw.leaf.setAttribute('d', d.replace(/\d+\.\d+/g, v => (+v).toFixed(1)))
  }

  /* ---------- reading and picking ---------- */
  const line = () => (phone ? (BAR + dims.strip + size.vh) / 2 : BAR + (size.vh - BAR) * 0.47) // where the eye is, from the top of the screen
  function goto(i) { scroller.scrollTo({ top: Math.max(fixes[i].mid - line(), low ? 0 : top + (HOLD + DOCK) * size.vh), behavior: calm ? 'auto' : 'smooth' }) }
  /** The Tab key has reached a room. The browser only scrolls until its edge shows, and there the plan is still being drawn. */
  const reach = e => { if (e.target.matches(':focus-visible') && scroller.scrollTop < top) scroller.scrollTo({ top, behavior: calm ? 'auto' : 'smooth' }) }
  const pick = e => {
    const part = e.target.closest('button')?.dataset.part
    if (!part) return
    const mine = fixes.flatMap((f, i) => (f.at === part ? [i] : []))
    if (mine.length) goto(mine[(mine.indexOf(at) + 1) % mine.length])
    else { picked = part; pickedY = scroller.scrollTop }
  }
  const point = e => { hover = e.pointerType === 'mouse' ? e.target.closest?.('button')?.dataset.part ?? null : null }
  map.addEventListener('click', pick); map.addEventListener('focusin', reach); map.addEventListener('pointerover', point); map.addEventListener('pointerleave', () => { hover = null })

  return {
    measure(s) {
      size = s; ({ low, phone } = s) // held sideways, a phone is too low for the plan to stay: it goes by like any other picture
      breakWell(large, small)
      body.style.removeProperty('--start')
      const o = body.getBoundingClientRect(), y = scroller.scrollTop - scroller.getBoundingClientRect().top, title = map.querySelector('h3').offsetHeight
      top = o.top + y - BAR; end = o.bottom + y
      const w = s.vw - s.gut * 2, h = low ? Math.max(430, s.vw * 0.56) : s.vh - BAR, head = title + (phone ? 14 : 26)
      const wide = phone || low ? w : s.vw * 0.6 - s.gut
      if (low) body.style.setProperty('--flat', h + 'px')
      b = !phone && wide > (h - head) * 0.85 ? plans.wide : plans.tall
      const ends = (n, first, px) => Array.from({ length: n }, (_, i) => ([...b.spots.values()].some(q => (first === 'c0' ? i >= q.c0 && i <= q.c1 : i >= q.r0 && i <= q.r1) && !q.end) ? undefined : px))
      const row = (room, side) => { const rows = ends(b.rows, 'r0', side), n = rows.filter(r => r === undefined).length; return { rows, h: Math.min((h - head - 30 - (b.rows - n) * side) / n, room) * n + (b.rows - n) * side } }
      const full = { w, cols: ends(b.cols, 'c0', clamp(s.vw * 0.105, 90, 190)), ...row(phone ? 176 : h * 0.42, phone ? 74 : 120) }
      const dock = { w: wide, cols: ends(b.cols, 'c0', clamp(s.vw * 0.075, 80, 140)), ...row(phone ? 132 : h * 0.42, phone ? 74 : 120) }
      const free = d => d.cols.reduce((a, c) => a - (c ?? 0), d.w) / Math.max(1, d.cols.filter(c => c === undefined).length), tall = d => d.rows.reduce((a, c) => a - (c ?? 0), d.h) / d.rows.filter(c => c === undefined).length
      dims = { full, dock, wall: phone ? 7 : clamp(s.vw * 0.0075, 8, 16), gap: phone ? 7 : clamp(s.vw * 0.012, 12, 26), widen: phone ? 0.5 : 0.7, heighten: phone ? 0.35 : 0.25, strip: phone ? Math.min(250, h * 0.36) : h, head }
      full.size = phone ? 38 : Math.min(tall(full) * 0.33, free(full) * 0.33, 116); dock.size = phone ? 34 : Math.min(tall(dock) * 0.29, free(dock) * 0.29, 92)
      map.style.setProperty('--wall', dims.wall + 'px'); map.style.setProperty('--gap', dims.gap + 'px'); map.style.setProperty('--thin', Math.max(3, dims.wall * 0.5) + 'px')
      for (const [d, key, more, taller] of [[full, 'wideFull', 0, 0], [dock, 'wideDock', dims.widen, dims.heighten]]) {
        let over = 0
        for (const spot of b.spots.values()) if (!spot.end) {
          const mine = q => +(q === spot), Y = share(d.h, weights(b.rows, 'r0', 'r1', taller, mine), d.rows), text = rooms.get(spot.id).firstElementChild, say = text.lastElementChild
          const lit = site(b, { X: share(d.w, weights(b.cols, 'c0', 'c1', more, mine), d.cols), Y, size: d.size, wall: dims.wall, gap: dims.gap })
          spot[key] = lit.words(spot); spot.spare = lit.spot(spot).spare
          text.style.width = say.style.width = spot[key] + 'px'; rooms.get(spot.id).say = 0
          spot[key + 'Over'] = text.offsetHeight + AIR - (Y[spot.r + 1] - Y[spot.r0] - dims.wall - dims.gap * 1.75 - d.size)
          over = Math.max(over, spot[key + 'Over'])
        }
        const less = clamp(over, 0, Math.max(0, d.size - (phone ? 28 : 40))); d.size -= less
        for (const spot of b.spots.values()) if (!spot.end) {
          if (d === dock) spot.zoom = clamp(Math.min((d.size - (spot[key + 'Over'] - less)) / d.size, spot.spare), 1, phone ? 1.45 : 1.65) // the room left below the words, and between the walls
          spot[key + 'Over'] = !phone && spot[key + 'Over'] > less + AIR + 6 // still too long: better no sentence than one under a picture
        }
      }
      for (const spot of b.spots.values()) if (spot.end) { const el = rooms.get(spot.id); el.style.width = (full.cols[spot.c] ?? free(full)) - dims.wall - 4 + 'px'; el.high = el.offsetHeight }
      full.y = phone ? head : head + (h - head - 30 - full.h) / 2; dock.y = phone ? head : head + (h - head - 30 - dock.h) / 2
      b.gardens = b.gardens.filter(c => !c.path)
      trees.innerHTML = b.gardens.map((c, i) => `<path d="${tree(Math.min(dock.cols[c.c] ?? free(dock), dock.rows[c.r] ?? tall(dock)) * 0.3, i + 1)}"/>`).join('')
      if (phone) { dims.open = head + full.h + 24 + Math.max(...[...b.spots.values()].map(q => (q.end && q.r ? rooms.get(q.id).high : 0))); body.style.setProperty('--start', dims.open + HOLD * s.vh + 40 + 'px') }
      for (const o of [...stays.values(), ...legs].flatMap(x => x.items)) { o.el.style.setProperty('--r', o.ratio) }
      for (const f of fixes) {
        const r = f.el.getBoundingClientRect()
        f.top = r.top + y; f.mid = r.top + y + r.height / 2
        const say = $('.won-say.is-solid', f.el)
        if (say) { say.classList.remove('is-wide'); say.classList.toggle('is-wide', say.offsetWidth > say.parentElement.offsetWidth * 0.9) } // almost as wide as the column would look like a mistake
        f.bars = $$('.won-n[data-a]', f.el).filter(n => n.offsetParent).map(n => ({ a: +n.dataset.a, b: +n.dataset.b, read: counter(n.dataset), fill: $('.won-fill', n), nums: $$('b', n), units: $$('i', n), p: -1 }))
      }
      for (const w of towers) for (const el of w.floors) el.style.transform = ''
      const ceiling = [root.querySelector('.tech-mine'), ...towers.map(w => $('dt', w.el))].filter(Boolean).map(el => el.getBoundingClientRect().bottom) // what the floors must not reach while they hang in the air
      for (const w of towers) {
        const head = w.floors.at(-1).getBoundingClientRect().top
        w.base = $('dt', w.el).getBoundingClientRect().top + y; w.q = -1; w.gap = clamp((head - Math.max(...ceiling.filter(c => c < head)) - 14) / w.floors.length, 0, s.vh * 0.045)
      }
      stale = true
    },
    frame(y, dt) {
      // the towers are an exploded view until their ground is in sight; then floor sits on floor
      if (!calm) for (const w of towers) {
        const q = span(y + size.vh - w.base, -size.vh * 0.4, size.vh * 0.08)
        if (q === w.q) continue
        w.q = q; w.floors.forEach((el, i) => { el.style.transform = q < 1 ? `translateY(${(-(1 - land(clamp(q * 1.45 - i * 0.065))) * (i + 1) * w.gap).toFixed(1)}px)` : '' })
      }
      if (!dims || y + size.vh < top - 40 || y > end) { seen = false; return }
      dt = Math.min(dt, 0.05)
      if (!seen) { seen = true; stale = true }
      const { vh } = size, c = y + line(), k = low ? 0 : ease(span(y, top + HOLD * vh, top + (HOLD + DOCK) * vh)), grown = calm ? 1 : span(y, top - vh * 0.8, top - vh * 0.12)

      // which problem is being read, and with it, which room is lit
      at = -1
      if (y > top + (low ? map.offsetHeight * 0.7 : (HOLD + DOCK * 0.6) * vh)) at = fixes.reduce((best, f, i) => (Math.abs(f.mid - c) < Math.abs(fixes[best].mid - c) ? i : best), 0)
      if (picked && Math.abs(scroller.scrollTop - pickedY) > 60) picked = null
      const now = picked ?? fixes[at]?.at ?? null
      if (now !== on) { on = now; for (const [part, el] of rooms) el.classList.toggle('on', part === on) }
      fixes.forEach((f, i) => f.el.classList.toggle('on', i === at))
      let moving = stale || k !== dims.k
      for (const [part, s] of space) { if (calm) { const goal = part === on ? 1 : 0; moving ||= s.x !== goal; s.x = goal } else moving = s.to(part === on ? 1 : 0, 110, 17, dt) || moving }
      if (moving) build(k)
      dims.k = k; stale = false
      let lit = ''
      for (const [part, s] of light) { // the light comes in on the left and goes out on the right, so the words are never light on light
        const { from, to } = s
        if (calm) { from.x = 0; to.x = part === on ? 1 : 0 } else if (part === on) { from.to(0, 190, 27, dt); to.to(1, 190, 27, dt) } else if (to.x) { from.to(1, 190, 27, dt); to.to(1, 190, 27, dt); if (from.x > 0.996) from.x = from.v = to.x = to.v = 0 }
        s.x = clamp(to.x) - clamp(from.x)
        if (s.x > 0.004) lit += floor(b.spots.get(part), clamp(from.x), clamp(to.x))
      }
      for (const el of lits) el.setAttribute('d', lit)
      draw.hover.setAttribute('d', hover && hover !== on ? floor(b.spots.get(hover)) : '')

      // the walls grow while the drawing comes up
      const reach = Math.max(g.X.at(-1), g.Y.at(-1)) * ease(span(grown, 0, 0.75)) * 0.6
      svg.style.setProperty('--ink', grown >= 1 ? 'none' : `${reach.toFixed(0)} 9999`)
      map.style.setProperty('--grown', ease(span(grown, 0.55, 1)).toFixed(3)); map.style.setProperty('--say', (k < 0.5 ? 1 - span(k, 0, 0.2) : span(k, 0.8, 1)).toFixed(3)); map.classList.toggle('is-aside', k >= 0.5)
      swing(act(dt, pop(span(grown, 0.7, 1))), dt)

      if (phone) { // the plan rolls up to a strip, in step with the list below it, and the strip follows the room
        const open = Math.max(dims.strip, dims.open - Math.max(0, y - top - HOLD * vh)), s = b.spots.get(on)
        const goal = s ? clamp(Math.min((g.Y[s.r0] + g.Y[s.r1 + 1]) / 2 - open / 2, g.Y[s.r0] - 16), 0, Math.max(0, dims.dock.h + dims.open - dims.full.h - open)) : 0 // all of the room, or at least its name
        if (calm) pan.x = goal; else pan.to(goal, 60, 14, dt)
        map.style.height = open.toFixed(1) + 'px'; inner.style.transform = `translateY(${(-pan.x * k).toFixed(1)}px)`
      } else if (map.style.height) map.style.height = inner.style.transform = ''

      // a problem is a broken wall; it closes while the fix is read, and then the numbers move
      for (const f of fixes) {
        if (f.top > y + vh || f.top + 1400 < y) continue
        const whole = calm ? 1 : ease(span(c, f.mid - vh * 0.36, f.mid - vh * 0.13)), p = calm ? 1 : ease(span(c, f.mid - vh * 0.27, f.mid - vh * 0.03))
        if (whole !== f.whole) f.wall.style.setProperty('--b', (1 - (f.whole = whole)).toFixed(3))
        for (const n of f.bars) {
          if (n.p === p) continue
          n.p = p; n.fill.style.width = lerp(n.a, n.b, p) * 100 + '%'
          const [text, unit] = n.read(p)
          for (const el of n.nums) el.textContent = text
          for (const el of n.units) el.textContent = unit
        }
      }
    },
    destroy() {},
  }
}
