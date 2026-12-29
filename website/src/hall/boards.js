// What hangs in the rooms: a rail around the walls at the height of the eye, the project's name standing on it in solid letters, boards with drawings hanging from it, and the number painted around the corner.
// It is all worked out for the eight rooms together, because then it takes a handful of draws. boards/hang.js says what hangs where.
import * as THREE from 'three'
import { WORKS } from '../content/works.js'
import { calm, clamp, ease, lerp, span } from '../gl/engine.js'
import { spring } from '../desk/craft.js'
import { later, pause } from '../lib/keep.js'
import { LIFT, onScreen, onWall, standAt } from './boards/eye.js'
import { DOWN, FAULT, HANG, RAIL } from './boards/hang.js'
import { FAT, THIN, solidType } from './boards/letters.js'
import { paintPlan } from './boards/mural.js'
import { paintNumber } from './boards/number.js'
import { paintPots } from './boards/paint.js'
import { large, print, small, smallOnes } from './boards/prints.js'
import { everyBoard, hardware, hardwareMeshes, pale, sheets } from './boards/wall.js'
import { captions } from './boards/words.js'
import { ROOM, ROOMS, STOPS } from './layout.js'

const NAMES = ['DELIVERY ROBOT SANDBOX', ...WORKS.map(w => w.title)]
const LETTERS = { z: 0.35, deep: 0.8 } // how far the letters stand off the wall, and how thick they are
const TITLE = r => [r.col - 28.5, r.col + 22.5] // from where to where a title reaches: from outside, the partitions hide the right end of the wall in the rooms on the left, and the left end in those on the right
const BEAM = [ROOM.h, ROOM.d / 2], SPOTS = [37.2, 10.6] // the lowest edge of the ceiling, as [height, z]: of the beam in the middle, and of the lamps downstairs
const BACK = -ROOM.d / 2, broken = ROOMS.findIndex(r => r.id === FAULT.room)

/** The sides of the letters: the colour of the wall, in the shade. */
const sideOf = r => { const c = new THREE.Color(r.c); return pale(r) ? c.lerp(new THREE.Color(r.i), 0.3) : c.multiplyScalar(0.42) }
/** The paint of a number: where the wall is bright, a deeper shade of it; where it is dark, a thin coat of chalk. */
const toneOf = r => { const c = new THREE.Color(r.c).convertLinearToSRGB().toArray(); return pale(r) ? [...new THREE.Color(r.i).convertLinearToSRGB().toArray(), 0.16] : c.map(v => 0.92 * (1 - 0.55 * (1 - v ** 0.9))) }

let walls = null
/** `renderer`: to bring large pictures to the graphics card one at a time. `enter`: for what comes later than the walls. `turn`: see gl/turns.js. `first`: the window it is all laid out for at first. */
async function hangWalls({ renderer, turn, enter, first }) {
  const object = new THREE.Group(), type = solidType(ROOMS.map(r => ({ text: NAMES[r.n], color: r.i, side: sideOf(r) })), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 }))
  await turn()
  const pots = paintPots(), words = captions(), steel = hardwareMeshes()
  let mode = 'wide', key = '', crack = null, tiny = [], plan = [], planned = 0, painting = null
  object.add(...steel, type.mesh, ...pots.meshes, words.mesh)
  type.mesh.raycast = () => {}
  const hang = paint => sheets(everyBoard(mode, paint), small, crack)
  /** The look of a large picture: it comes in over the small one. */
  const over = (map, paint) => Object.assign(print(map, paint), { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }, !paint && { transparent: true, opacity: 0 })
  const hangSmall = map => {
    tiny = [false, true].map(paint => {
      const m = new THREE.Mesh(hang(paint), print(map, paint)); m.receiveShadow = !paint; m.raycast = () => {}; m.renderOrder = paint ? -2 : 0
      if (!paint) { const first = new THREE.Mesh(new THREE.PlaneGeometry(), over(map)); first.onAfterRender = () => { first.visible = false }; m.add(first) } // drawn once, with the walls: so the first large one finds everything ready, and does not hold up the flight it comes in
      if (object.parent?.parent) enter(m, object); else object.add(m); return m
    })
  }
  const printing = smallOnes().then(hangSmall).catch(err => { console.error('[hall] boards', err); later(smallOnes).then(map => map && hangSmall(map)) }) // the titles and the large pictures do not depend on them

  /* ---------- layout ---------- */

  const rooms = ROOMS.map(r => ({ r, shut: -1, lens: null, big: null, grain: 1, x: 0, w: 1, coat: [] })), left = r => [...rooms[r.n].coat]
  const repaint = () => pots.set([...rooms.flatMap(o => left(o.r)), ...plan, ...(crack === null ? [] : [fissure()])])
  /** The crack itself: dark strips from the top of the wall to the floor. */
  function fissure() {
    const at = [], r = ROOMS[broken], p = ([y, x, w], s) => [r.at[0] + crack + x + s * w / 2, r.at[1] + y - DOWN[r.n], BACK + LIFT]
    for (const line of [FAULT.line, ...FAULT.twigs]) line.slice(1).forEach((b, i) => { const a = line[i]; at.push(...p(a, -1), ...p(b, -1), ...p(b, 1), ...p(a, -1), ...p(b, 1), ...p(a, 1)) })
    return { at, tone: [0.13, 0.1, 0.09] }
  }
  /** Whether it was another window that everything has been laid out for. */
  const changed = st => { const was = key; key = [st.w, st.h, ...STOPS.flatMap(s => st.card?.(s.id) ?? [])].join(); return key !== was }
  /** In steps: they are all taken at once when the window changes, and one after the other while nobody is there yet. */
  function* lay(st) {
    mode = st.portrait ? 'upright' : 'wide'
    const gut = clamp(st.w * 0.022, 18, 40)
    for (const o of rooms) {
      const { r } = o; drop(o)
      standAt(STOPS[r.n + 1], st)
      const from = onWall(r, [gut, st.h * 0.2], st)[0] - r.at[0], to = onWall(r, [st.w - gut, st.h * 0.2], st)[0] - r.at[0]
      const x = Math.max(st.portrait ? -30 : TITLE(r)[0], from), w = Math.min(st.portrait ? 30.6 : TITLE(r)[1], to) - x, line = { x: r.at[0] + x, w, least: st.portrait ? 32 : 50, z: BACK + LETTERS.z, deep: LETTERS.deep }
      // Where the camera is high up, the ceiling covers the top of the wall: upstairs the beam between the skylights, downstairs the lamps. Then everything hangs lower, so that the title comes out below that, and below the bar of the page.
      const top = Math.min(onWall(r, [st.w / 2, 60], st)[1], onWall(r, onScreen(r, 0, ...(r.up ? BEAM : SPOTS), st), st)[1] - 0.4) - r.at[1]
      DOWN[r.n] = clamp(RAIL.y + type.set(r.n, { ...line, y: 0, cap: st.portrait ? 3.8 : 4.4 }).tall - top, 0, 9)
      const a = onScreen(r, 0, 24, BACK, st), b = onScreen(r, 1, 24, BACK, st), low = DOWN[r.n]; o.grain = b[0] - a[0] // px to a unit, on the wall
      Object.assign(o, type.set(r.n, { ...line, y: r.at[1] + RAIL.y - low, cap: clamp(top - RAIL.y + low, 2.6, 5.6) }), { shut: -1 })
      o.lens = Array.from({ length: type.count(r.n) }, () => spring(3.2, 0.42, 0))
      const card = st.card?.(STOPS[r.n + 1].id) ?? [0, 0], corner = -ROOM.w / 2, [, high] = onScreen(r, corner, RAIL.y - RAIL.h - low, BACK, st), [, foot] = onScreen(r, corner + 6, 0, BACK, st)
      let box = { x: gut, y0: high + (foot - high) * 0.05, y1: Math.min(foot - (foot - high) * 0.03, st.h - card[1] - 10), w: onScreen(r, -21.6, 20, BACK, st)[0] - gut }
      if (st.portrait) {
        const at = (y, x = -14) => onScreen(r, x, y - low, BACK, st), last = Math.min(...HANG[r.id].upright.map(b => b.y - b.h))
        box = { x: gut, y0: at(29.8)[1], y1: at(19.4)[1], w: at(25, -9.4)[0] - gut }
        if (box.w < 44) box = { x: gut, y0: at(last - 1.4)[1], y1: at(last - 12)[1], w: o.grain * 9 } // no room left of the pictures: under them
      }
      o.coat = [{ at: paintNumber(r, box, st), tone: toneOf(r) }]
      yield
    }
    for (const o of rooms) { title(o, { ...st, u: o.r.n + 1, dt: 0 }); yield }
    const ink = rooms[broken].ink; crack = (ink[FAULT.after - 1][1] + ink[FAULT.after][0]) / 2 - ROOMS[broken].at[0]
    ;(yield* hardware(mode, crack)).forEach((g, i) => { steel[i].geometry.dispose(); steel[i].geometry = g })
    tiny.forEach((m, i) => { m.geometry.dispose(); m.geometry = hang(i === 1) }); yield
    words.lay(rooms, mode, crack, st); yield
    repaint()
    const mine = ++planned, view = [st.portrait ? -8.2 : -20, 0.5, 31.8, 30.6 - DOWN[0]]
    painting = paintPlan(view, st.portrait ? [98, 44] : [60, 44], turn).then(coats => { if (mine === planned) { plan = coats; repaint() } }, err => console.error('[hall] plan', err))
  }

  /* ---------- the title ---------- */

  const ray = new THREE.Raycaster(), hit = new THREE.Vector3(), plane = new THREE.Plane(new THREE.Vector3(0, 0, 1))
  const sunk = i => (i >= FAULT.after ? FAULT.drop : 0)
  /** How far a title has drawn together, 0–1. It opens out along its rail when the camera arrives, and goes along with it to the other end when it leaves. */
  const shutAt = (r, d) => { const a = Math.abs(d); return calm || (r.n === 0 && d < 0) || (r.n === ROOMS.length - 1 && d > 0) ? 0 : ease(span(a, 0.1, 0.66)) * (1 - ease(span(a, 1.02, 1.2))) }
  function title(o, st) {
    const { r, lens } = o, d = st.u - (r.n + 1), shut = shutAt(r, d), n = lens.length
    // the pointer makes the letters under it wider, and the others move together
    let at = null
    if (st.pointer.over && !st.drag.on && st.camera && Math.abs(d) < 0.05) {
      ray.setFromCamera(st.pointer, st.camera); plane.constant = -(BACK + LETTERS.z + LETTERS.deep)
      const p = ray.ray.intersectPlane(plane, hit), y = p ? p.y - o.y : -9
      if (p && y > -0.6 && y < o.cap + 1 && p.x > o.x - 2 && p.x < o.x + o.w + 2) at = p.x
    }
    let busy = shut !== o.shut
    lens.forEach((s, i) => { s.to = at === null || !o.mids ? 0 : Math.exp(-(((o.mids[i] - at) / 4.6) ** 2)); if (!s.still) { s.step(st.dt); busy = true } else if (s.x !== s.to) { s.x = s.to; s.v = 0; busy = true } })
    if (!busy) return false
    o.shut = shut
    const right = (d < 0) !== r.up ? 1 : 0, order = i => (right ? n - 1 - i : i) / Math.max(1, n - 1)
    const plain = lens.map((_, i) => lerp(o.base, THIN, ease(clamp(shut * 1.4 - 0.4 * (1 - order(i)))))), more = lens.some(s => Math.abs(s.x) > 0.002)
    let widths = plain
    if (more) for (const [from, to] of r.n === broken ? [[0, FAULT.after], [FAULT.after, n]] : [[0, n]]) { // the letters that grow take their room from the others, so the line keeps its length; and none of them crosses the crack
      const was = widths, grow = k => was.map((w, i) => (i < from || i >= to ? w : clamp(THIN + (w - THIN) * k + (FAT - THIN) * 0.62 * lens[i].x, THIN, FAT))), long = type.long(r.n, was)
      let a = 0, b = 1; if (type.long(r.n, grow(0)) < long) { for (let i = 0; i < 12; i++) { const m = (a + b) / 2; if (type.long(r.n, grow(m)) > long) b = m; else a = m } } else b = 0
      widths = grow((a + b) / 2)
    }
    const spare = o.w - type.long(r.n, widths), put = type.draw(r.n, widths, o.x + spare * (more && shut < 0.01 ? 0.5 : shut > 0 ? right : 0), r.n === broken ? sunk : null)
    if (!more) { o.mids = put.mids; if (!shut) o.ink = put.ink }
    return true
  }

  /* ---------- large pictures ---------- */

  const queue = []
  function drop(o) { if (!o.big) return; o.big.gone = true; for (const m of o.big.meshes) { m.removeFromParent(); m.geometry.dispose(); m.material.map.dispose(); m.material.dispose() } o.big = null }
  async function fetchBig(o) {
    const big = o.big = { gone: false, meshes: [] }, groups = new Map(), px = o.grain * Math.min(devicePixelRatio || 1, 2) * 1.1
    for (const b of HANG[o.r.id][mode]) groups.set(b.p, [...(groups.get(b.p) ?? []), b])
    for (const [p, list] of groups) {
      const map = await large(p, Math.max(...list.map(b => b.w / (b.cut[2] - b.cut[0]))) * px).catch(() => null)
      if (big.gone) { map?.dispose(); return }
      if (map) queue.push(() => {
        if (big.gone) return map.dispose()
        renderer.initTexture(map)
        const { paint } = list[0], m = new THREE.Mesh(sheets(list.map(b => [o.r, b]), b => b.cut, crack, 0.006), over(map, paint)); m.receiveShadow = !paint; m.raycast = () => {}
        if (paint) m.renderOrder = -2
        m.userData.fade = !paint; big.meshes.push(m); object.add(m)
      })
    }
  }
  function stream(st) {
    for (const o of rooms) { const gap = Math.abs(st.u - (o.r.n + 1)); if (gap < 1.05 && !o.big && st.speed < 2) fetchBig(o); else if (gap > 2.05) drop(o) }
    queue.shift()?.()
    if (tiny[1]) tiny[1].visible = !rooms.some(o => o.big?.meshes.some(m => !m.userData.fade))
    for (const o of rooms) for (const { material: m, userData } of o.big?.meshes ?? []) if (userData.fade && m.opacity < 1) { m.opacity = Math.min(1, m.opacity + st.dt * 4); if (m.opacity === 1) { m.transparent = false; m.needsUpdate = true } }
  }

  changed(first); for (const _ of lay(first)) await turn()
  return {
    object, type, ready: Promise.all([printing, painting]),
    /** Every frame. True when something that throws a shadow has moved. */
    update(st) {
      let moved = changed(st); if (moved) for (const _ of lay(st));
      for (const o of rooms) if (Math.abs(st.u - (o.r.n + 1)) < 1.3) moved = title(o, st) || moved
      words.update(); stream(st)
      return moved
    },
  }
}

/** Called by way.js, which has a turn in every frame. */
export const startWalls = async ctx => { walls = await hangWalls(ctx) }
export const updateWalls = st => walls?.update(st) ?? false

/** What hangs on the walls of all the rooms. The plans and the small pictures come along if they are here in time, and else as soon as they are. */
export async function buildBoards() {
  await Promise.race([walls.ready, pause(2000)])
  return walls.object
}
