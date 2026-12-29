// The visitors of the exhibition: twelve flat figures cut out of card, as in an architect's model, and each of them does something else. They are as tall as people are, so one sees how large the rooms are.
// Tapped, they rock to and fro on their bases and come to rest. When the robot comes close they make way.
// All of them are one mesh, and so is the soft dark under them. Whoever moves is moved corner by corner.
import * as THREE from 'three'
import { calm, clamp, ease } from '../gl/engine.js'
import { spring } from '../desk/craft.js'
import { onScreen, standAt } from './boards/eye.js'
import { painted } from './boards/kit.js'
import { softDark } from './boards/soft.js'
import { OUT, ROOMS, STAIRS, STOPS } from './layout.js'
import { BASE, cutOut } from './people/cards.js'
import { here } from './way.js'

const DEG = Math.PI / 180, MOST = 0.26 // how far a card can tilt
const INK = '#120806', CHALK = '#f4f0e8', up = ROOMS[0].at[1]

/** A step of the second flight of stairs, from below. */
const flight = STAIRS.flights[1], step = i => [flight.from[0] + (flight.to[0] - flight.from[0]) * i / (STAIRS.n - 1), flight.from[1] + (flight.to[1] - flight.from[1]) * (i + 1) / STAIRS.n, flight.from[2]]

/**
 * Who stands where. In a room: `at` from the middle of its floor; elsewhere in the building's own measures. `turn`: degrees; below 0 they look a little towards the back wall. `flip`: looks to the right instead of the left, or the other way round.
 * `or`: where else, when the picture would cut them off there: the first place that shows all of them. The last one is for upright screens. `aside`: where to when the robot comes, [x, z].
 */
const GUESTS = [
  { who: 'girl', room: 0, at: [28.6, -2], or: [[27.2, -13.4]], turn: -16 },
  { who: 'gentleman', room: 1, at: [27, -13.2], or: [[27.2, -12]], turn: -6 },
  { who: 'lady', room: 2, at: [26, -14], or: [[25.6, -12.5]], turn: 0 },
  { who: 'photographer', room: 3, at: [26, -12.6], or: [[26.8, -12]], turn: -6 },
  { who: 'looker', room: 4, at: [29.2, 0.5], or: [[27.2, -12.5]], turn: -38 },
  { who: 'sketcher', room: 5, at: [28.4, 11.2], or: [[28.6, 10.1], [29, -6], [28.2, -12.5]], turn: -30, aside: [0, -2] },
  { who: 'father', room: 6, at: [29.6, 11.6], or: [[28.8, 6], [28, -9.5]], turn: -14, aside: [-1.3, -1.9] },
  { who: 'leaner', at: [146, up, -2.55], turn: 0 },
  { who: 'climber', at: step(2), turn: 0, feet: [[-0.1, 2.7, 0], [-4, -0.9, 1.69]], soft: 0.3 },
  { who: 'wheeler', at: [152, 0, 7.6], turn: -8, aside: [-1.6, -0.6] },
  { who: 'cyclist', at: [OUT.left - 13.6, 0, 9], or: [[OUT.left - 18, 0, 9]], turn: 0, face: CHALK, aside: [-0.6, -1.6] },
  { who: 'walker', at: [OUT.right + 12.4, 0, 12], turn: 0, face: CHALK },
]

/** `turn`: see gl/turns.js. Back: `object`, everybody; `hit`, what the pointer can touch, one box for each; `update(st)`, every frame, true when somebody who casts a shadow has moved; `tap(hit, st)`, a click on one of them. */
export async function buildPeople({ turn }) {
  const object = new THREE.Group(), all = { at: [], normal: [], color: [], rough: [], index: [] }, hit = [], people = []
  for (const [n, g] of GUESTS.entries()) {
    const r = ROOMS[g.room], face = g.face ?? r?.i ?? INK, dark = new THREE.Color(face).getHSL({}).l < 0.4, edge = dark ? 0x5b4636 : 0xb98d63
    const cut = cutOut(g.who, { face, edge, foot: face, feet: g.feet, flip: g.flip }), first = all.at.length / 3
    for (const k of ['at', 'normal', 'color', 'rough']) for (const v of cut[k]) all[k].push(v)
    for (const i of cut.index) all.index.push(first + i)
    const [x0, , x1, y1] = cut.box, box = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1, 1.6).translate((x0 + x1) / 2, y1 / 2, 0)); box.visible = false; box.userData.who = n
    object.add(box); hit.push(box)
    people.push({ ...g, r, cut, box, first, count: cut.at.length / 3, tilt: 0, v: 0, slide: spring(2.4, 0.62), awake: true, turn: g.turn * DEG, place: new THREE.Vector3() })
    await turn()
  }
  const g = new THREE.BufferGeometry(), at = new THREE.Float32BufferAttribute(all.at, 3), normal = new THREE.Float32BufferAttribute(all.normal, 3)
  g.setAttribute('position', at); g.setAttribute('normal', normal); g.setAttribute('color', new THREE.Float32BufferAttribute(all.color, 3)); g.setAttribute('rough', new THREE.Float32BufferAttribute(all.rough, 1)); g.setIndex(all.index)
  const mesh = new THREE.Mesh(g, painted()), floor = softDark(people.reduce((n, p) => n + p.cut.feet.length, 0))
  mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.raycast = () => {}
  object.add(mesh, floor.mesh)
  let spot = 0; for (const p of people) { p.spot = spot; spot += p.cut.feet.length }

  /** Brings the corners of one of them to where he is now: hopped aside by `s`, and tilted over the front or the back edge of his base. */
  function pose(p, s) {
    const { cut, first, tilt, place, aside = [0, -1] } = p, turn = p.turn + tilt * 0.3, c = Math.cos(turn), q = Math.sin(turn), ct = Math.cos(tilt), st = Math.sin(tilt), pivot = Math.sign(tilt) * BASE.d / 2
    const x = place.x + aside[0] * s, z = place.z + aside[1] * s, hop = Math.min(0.6, Math.abs(p.slide.v) * 0.08)
    for (let i = 0, k = 0; i < p.count; i++, k += 3) {
      const u = cut.at[k], y = cut.at[k + 1], w = cut.at[k + 2] - pivot, h = y * ct - w * st, d = pivot + w * ct + y * st, nu = cut.normal[k], ny = cut.normal[k + 1], nw = cut.normal[k + 2]
      at.setXYZ(first + i, x + u * c + d * q, place.y + hop + h, z - u * q + d * c)
      const nd = nw * ct + ny * st; normal.setXYZ(first + i, nu * c + nd * q, ny * ct - nw * st, -nu * q + nd * c)
    }
    for (const a of [at, normal]) { a.addUpdateRange(first * 3, p.count * 3); a.needsUpdate = true } // three forgets the ranges once it has sent them. Cleared any earlier, whoever moved while nothing was drawn would stay at the origin
    cut.feet.forEach(([a, b, y], i) => { const m = (a + b) / 2; floor.put(p.spot + i, { x: x + m * c, y: place.y + y, z: z - m * q, w: b - a, d: BASE.d, turn, dark: 0.62, soft: p.soft ?? 0.8 }) })
    p.box.position.set(x, place.y, z); p.box.rotation.y = turn
  }

  /** How much of somebody the picture of the room shows, if he stands there: from 0 to 1. */
  function shown(p, [x, z], st) {
    const [x0, , x1, y1] = p.cut.box, c = Math.cos(p.turn), q = Math.sin(p.turn), seen = [[x0, 0], [x1, 0], [x0, y1], [x1, y1]].map(([a, b]) => onScreen(p.r, x + a * c, b, z - a * q, st))
    const part = (list, most) => { const a = Math.min(...list), b = Math.max(...list); return clamp((Math.min(b, most) - Math.max(a, 0)) / (b - a)) }
    return part(seen.map(s => s[0]), st.w) * part(seen.map(s => s[1]), st.h)
  }
  /** The place for this window: the first that shows all of him, or else the one that shows most. */
  function choose(p, st) {
    const list = [p.at, ...(p.or ?? [])]; if (st.portrait) list.reverse()
    if (!p.r) return list[0]
    standAt(STOPS[p.r.n + 1], st)
    const seen = list.map(to => shown(p, to, st)), all = seen.findIndex(s => s > 0.94)
    return list[all < 0 ? seen.indexOf(Math.max(...seen)) : all]
  }

  let size = ''
  return {
    object, hit,
    update(st) {
      let moved = false
      const dt = clamp(st.dt, 0.001, 0.05)
      if (size !== st.w + 'x' + st.h) {
        size = st.w + 'x' + st.h
        for (const p of people) {
          const to = choose(p, st)
          if (p.r) p.place.set(p.r.at[0] + to[0], p.r.at[1], to[1]); else p.place.set(...to)
          p.awake = true
        }
      }
      for (const p of people) {
        const far = Math.abs(here.at.y - p.place.y) < 12 ? Math.hypot(here.at.x - p.place.x, here.at.z - p.place.z) : 99
        const way = p.aside ? ease(clamp((15.5 - far) / 5)) : 0
        if (way !== p.slide.to) { if (way > 0.5 !== p.slide.to > 0.5) p.v += way > 0.5 ? -0.5 : 0.4; p.slide.to = way; p.awake = true }
        if (!p.awake) continue
        if (calm) { p.slide.x = p.slide.to; p.slide.v = p.tilt = p.v = 0 }
        const s = p.slide.step(dt)
        // A card on a flat base does not swing, it knocks from edge to edge: it always falls back at the same rate, and every knock takes some of it away. So it gets faster and faster until it stands.
        for (let left = dt; left > 0 && (p.tilt || p.v); left -= 1 / 240) {
          const h = Math.min(left, 1 / 240), was = p.tilt
          p.v -= Math.sign(p.tilt || p.v) * 5.2 * h; p.tilt += p.v * h
          if (was && Math.sign(p.tilt) !== Math.sign(was)) { p.v *= 0.72; if (Math.abs(p.v) < 0.09) p.tilt = p.v = 0 }
        }
        pose(p, s); moved = true
        p.awake = !(p.slide.still && !p.tilt && !p.v)
      }
      return moved
    },
    tap(hit) {
      const p = people[hit.object.userData.who]
      if (!p || calm) return
      p.v = Math.min(p.v, -1.6 * Math.max(0, 1 - Math.abs(p.tilt) / MOST)); p.awake = true // pushed from the front; however often one pushes, nobody falls over
    },
  }
}
