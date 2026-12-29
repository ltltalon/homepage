// The room as one scene. Its pieces live in ./props and load one by one; each one drops into place when it is there.
// On the lab page a plain box stands in for every piece that is missing or left out; visitors never see those.
import * as THREE from 'three'
import { calm, clamp, damp, ease, model, ready as compiled } from '../gl/engine.js'
import { air, breath, bring, dash, facing, hurry, idle, next, rehearse, slot, swift, turns } from '../gl/turns.js'
import { ahead, back, insist, later as again, pause } from '../lib/keep.js'
import { small } from '../lib/small.js'
import { createArrivals } from './room/arrive.js'
import { END, fly, lids } from './flight.js'
import { buildFigure } from './figure.js'
import { loadFigure } from './figure/model.js'
import { askShaded } from './craft.js'
import { lights } from './kit.js'
import { LAST, OPENS, PLACE, STOPS, TRACK, stopOf } from './layout.js'
import { rigAt } from './rig.js'
import { buildRoom } from './room.js'
import { standIn } from './standin.js'
import { createEyelids } from './room/eyelids.js'

const PIECES = {
  rug: () => import('./props/rug.js'),
  shelf: () => import('./props/shelf.js'),
  printer: () => import('./props/printer.js'),
  plant: () => import('./props/plant.js'),
  hooks: () => import('./props/hooks.js'),
  clock: () => import('./props/clock.js'),
  monitor: () => import('./props/monitor.js'),
  relief: () => import('./props/relief.js'),
  keyboard: () => import('./props/keyboard.js'),
  mouse: () => import('./props/mouse.js'),
  rushmore: () => import('./props/rushmore.js'),
  lamp: () => import('./props/lamp.js'),
  backpack: () => import('./props/backpack.js'),
  suitcase: () => import('./props/suitcase.js'),
  sketchbook: () => import('./props/sketchbook.js'),
  cup: () => import('./props/cup.js'),
  basket: () => import('./props/basket.js'),
}

/*
 * A piece is a module whose default export is `async ctx => ({ object, ... })`.
 *
 * ctx:  { renderer, kit, place, model, calm, hours, go(stopId), open(projectId), turn(), bring(object), later(files, use) }
 *       turn: to be waited for between two steps of longer work, or the page would stand still for all of it: gl/turns.js
 *       bring: takes something that is not shown yet over to the graphics card, bit by bit. Whatever `detail` makes goes through it first, or its first picture would stop the page
 *       later: for what one would hardly miss in the first picture. `files`, paths in public/, are fetched when that is complete, or a while after the opening if something in it does not come; `use` is called when the opening is over, one after the other. Like `detail`, it shows what it has made once that is ready
 * back: object        what to show. Its origin is the point PLACE[id].at, its front looks towards +z
 *       hit           what the pointer can touch, if that is simpler than `object`: one Object3D or a list. Needed above 20,000 triangles
 *       update(st)    every frame. Return true when something that casts a shadow has moved
 *       tap(hit, st)  a click on it, from the chair or, for what is no project, from outside the room as well. Return true if it was used; otherwise the camera goes there, or opens the page if it is there already
 *       press(hit, st) → true takes the drag that follows (`st.held`, `st.drag`); release(st) ends it
 *       detail()      called once, before the camera arrives and if possible while the page stands still, one piece after the other: load the finer version here, and show it when it is ready
 *       leads()       the project that what is under the pointer leads to, if it is not the piece's own
 *
 * st:   { t, dt, u, focus, near, seen, held, over, night, ending, pointer, drag, w, h, portrait, camera }
 *       focus: 0–1, how far the camera is at this piece · near: less than 1.3 stops away · seen: in the picture · over: the pointer is on it
 *       night: 0–1, how dark it is · ending: 0–1, but only in the last picture of the page. What has to do with light looks at the first, what has to do with that picture at the second
 *       also `slide` {x, z}, how far the hand has pushed the mouse, `ink`, how far the page has sunk from blue to ink, and `lamp`, `awake`, `pose`: ./props/lamp.js
 */

const box = new THREE.Box3(), view = new THREE.Frustum(), m4 = new THREE.Matrix4(), v = new THREE.Vector3()

async function make({ renderer, dim, moving }, page) {
  const { hours, opening } = page, job = (...what) => opening?.job(...what) ?? (() => {})
  let waiting = 0
  /** Counts what is still under way: the rest of the page waits for it. */
  const wait = p => { waiting++; p.finally(() => { waiting-- }).catch(() => {}); return p }
  let shown = false; const soon = turns(16, breath), calmly = turns(10), turn = mine => (shown ? calmly : soon)(mine) // as long as the room is not to be seen, nothing in it moves, and the work may go on without a rest
  if (opening) { hurry(true); if (!opening.brief) facing(renderer); opening.over.then(() => { hurry(false); facing(null) }) }
  /** How far the visitor is from the place of something, in stops; for the room itself it is less than nothing. Whoever is somewhere else on the page is far from all of it. */
  const far = stop => () => { const at = STOPS.findIndex(s => s.id === page.at()); return at < 0 ? 12 : stop === undefined ? -1 : stop < 0 ? 1 : Math.abs(stop - at) }
  /** Before anything that is drawn for the first time. `mine`: how much it is missed. As long as somebody waits for the room in front of a page that stands still, that takes no rest at all. What is there already and only gets finer waits until the page stands still, though no longer than a flight takes. */
  const gently = mine => {
    const until = performance.now() + 1500, wait = async () => { if (!mine) while (moving() && performance.now() < until) await next(); return slot(mine) }
    return () => (opening && !shown ? turn(mine?.()).then(air) : swift() ? turn(mine?.()) : !shown && mine?.() < 0 && !moving() ? dash(renderer) : wait())
  }
  // Everything is asked for at once, and built as it comes. The weights say how much of the opening's word each fills.
  const built = job(14, 'room'), came = job(34), seated = job(4, 'figure'), file = loadFigure(came), code = new Map(Object.entries(PIECES).filter(([id]) => !page.only || page.only.includes(id)).map(([id, load]) => [id, { load, now: insist(load), done: job(3, id) }]))
  for (const c of code.values()) c.now.catch(() => {})
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, 1, 0.08, 220)
  askShaded(renderer); const kit = lights(scene, null, renderer), carry = async (o, mine) => { const step = () => turn(mine?.()); await bring(renderer, o, camera, scene, step); await rehearse(renderer, scene, o, kit.touch, gently(mine)); dim(scene); await step() }; await turn()
  let first, line = null; const complete = new Promise(done => { first = done })
  const later = (files, use) => {
    const one = async () => { await use(); kit.touch() }, queue = () => (line = Promise.resolve(line).then(one).catch(err => { console.error('[desk]', files[0], err); again(one) }))
    wait(complete.then(() => Promise.all(files.map(f => ahead(small(f))))).then(() => opening?.over).then(queue))
  }
  const ctx = { renderer, kit, model, calm, hours, go: page.go, open: page.open, turn, later }
  const room = await buildRoom(ctx), eyelids = createEyelids(), figure = buildFigure({ file, chair: room.chair.turning, carry: async (o, parent) => { o.visible = false; parent.add(o); await after; await carry(o, far(0)); o.visible = true } })
  scene.add(room.object, figure.object, figure.touch, eyelids.object); scene.userData.plain = room.contact.solid
  // Everything that has to be compiled is asked for as early as can be, and side by side: in Safari that is most of the first visit. But without the opening somebody is waiting for the room, and it does not have to share the card with anything.
  const tools = new Set(), step = () => turn(-1); room.contact.ask(renderer, tools)
  const inside = Promise.all([compiled(renderer, tools, step), kit.dawn(step), carry(room.object, far()), carry(eyelids.object, far())]).then(() => built()); inside.catch(() => {}) // waited for further down
  const after = opening ? null : inside.catch(() => new Promise(() => {})) // without a room nothing comes into it

  /* ---------- pieces ---------- */

  const pieces = [], arrivals = createArrivals()
  wait(figure.ready.then(() => seated()))
  if (opening) { figure.hold(true); wait(opening.over).then(() => figure.hold(false)) } else room.contact.renew() // the empty room first; again when everything has landed
  let ready = !opening // the first picture is made with what is there
  for (const id of Object.keys(PIECES)) {
    const place = PLACE[id], slot = new THREE.Group(), holder = new THREE.Group()
    slot.position.set(...place.at); slot.rotation.y = THREE.MathUtils.degToRad(place.turn)
    slot.add(holder); scene.add(slot)
    if (page.only) holder.add(standIn(place)); else slot.visible = false
    const stop = OPENS[id] ? stopOf(OPENS[id]) : stopOf(id)
    const p = { id, place, slot, holder, stop, is: null, bounds: new THREE.Sphere(), around: new THREE.Sphere(), detailed: false }
    p.bounds.center.set(...place.at); p.bounds.center.y += place.wall ? 0 : place.size[1] / 2; p.bounds.radius = Math.hypot(...place.size) / 2
    p.around.set(p.bounds.center, p.bounds.radius * 1.5) // and where its shadow falls
    pieces.push(p)
    if (!code.has(id)) continue
    const { load, now, done } = code.get(id), own = async o => { const alone = !o.parent; if (alone) holder.add(o); await carry(o, p.is ? undefined : far(stop)); if (alone) holder.remove(o) }
    const step = () => turn(far(stop)()), build = async m => { await after; await step(); return m.default({ ...ctx, place, bring: own, turn: step }) }, put = async is => {
      await own(is.object)
      holder.clear(); holder.add(is.object)
      const hits = [is.hit ?? is.object].flat()
      for (const h of hits) { if (!h.parent) holder.add(h); h.traverse(o => { o.userData.piece = p }) }
      p.hits = hits; p.is = is; done()
      if (!ready && opening.on) slot.visible = true; else arrivals.add(p) // while it is still a drawing, things are simply there
    }
    p.loading = wait(now.then(build).then(put).catch(err => { console.error('[desk]', id, err); again(() => insist(load).then(build)).then(is => is && put(is)) }))
  }
  // the room can be touched as well: its window and its skylight, and what stands under the desk
  const shell = { id: 'room', slot: room.object, stop: -1, is: { object: room.object, tap: room.tap }, hits: room.hits, bounds: new THREE.Sphere(), around: new THREE.Sphere(), detailed: true }
  for (const h of room.hits) h.userData.piece = shell
  const all = Promise.allSettled([figure.ready, ...pieces.map(p => p.loading)]).then(first)
  if (opening) opening.over.then(() => pause(2500)).then(first); else first() // whoever comes to another part of the room may be looking for just that
  pieces.push(shell)

  /* ---------- pointer ---------- */

  const ray = new THREE.Raycaster()
  let over = null, held = null, px = 9, py = 9, pu = -1, him = false, head = 0
  const outside = () => s.ending || u < 0.25 || u > LAST + 0.5
  function find(st) {
    const far = outside()
    if (!far && u < 0.8) return null
    ray.setFromCamera(st.pointer, camera)
    const hits = ray.intersectObjects(pieces.flatMap(p => (p.slot.visible && p.hits) || []), true), hit = hits[0], he = far && ray.intersectObjects(figure.hits, false)[0]
    if (he && !(hit?.distance < he.distance)) return { him: true }
    return hit && !hit.object.userData.blind ? { hit, hits, piece: hit.object.userData.piece } : null // `blind`: the desk top, which hides what is under it
  }
  /** How far the thing under the pointer reaches above it, in px and with a centimetre to spare, so that a label can stand clear of it. */
  function above(st, { hits, piece }) {
    let top = -1
    for (const h of hits) if (h.object.userData.piece === piece) top = Math.max(top, v.set(h.point.x, box.setFromObject(h.object).max.y + 0.12, h.point.z).project(camera).y)
    return Math.max(0, (top - st.pointer.y) / 2 * st.h)
  }

  /* ---------- every frame ---------- */

  const s = {}, state = { dive: 0, night: 0 }, sway = { x: 0, y: 0 }, slide = { x: 0, z: 0 }
  let u = 0, loose = 1, still = 1, looks = 16, rise = calm || opening ? 0 : 1, gust = 0, rush = 0, before = 0, rest = 0
  const here = p => p.stop >= 0 && Math.abs(u - p.stop) < 0.12
  /** The soft shadows where things touch: a few looks at the room per picture. */
  const gather = looks => room.contact.step(renderer, scene, looks, [figure.object, room.chair.turning, room.rest], [room.chair.standing])
  function update(st, { ending = 0 } = {}) {
    const { dt } = st
    let at = ending ? { i: 0, f: 0, u: 0 } : TRACK.read(st.p)
    if (calm) { const n = Math.round(at.u), i = Math.min(n, STOPS.length - 2); at = { i, f: n - i, u: n } } // no flights: it cuts to the nearest stop
    u = at.u; st.card = page.card
    const speed = Math.abs(u - before) > 1 ? 0 : Math.abs(u - before) / Math.max(dt, 0.004), far = clamp((speed - 1.9) / 2) // stops per second; a cut is not a movement
    rest = speed || st.drag.on || ending || opening?.on ? 0 : rest + dt; if (rest > 0.5 && !arrivals.busy) prepare()
    gust = damp(gust, clamp(speed * 0.35), 6, dt); rush = damp(rush, far, far > rush ? 9 : 4, dt); before = u
    state.dive = damp(state.dive, page.diving ? 1 : 0, 5, dt)
    const now = hours.now, rig = rigAt(u)
    if (ending) kit.night = ending; else kit.show(now, rig)
    state.night = ending || now.dark
    // the head, the model and the mouse follow the pointer, but not while something is being held
    const live = st.pointer.over && !held && !st.drag.on
    if (opening?.on) sway.x = sway.y = 0 // he and the camera stand as in the drawing
    else if (live || !st.pointer.over) { sway.x = damp(sway.x, live ? st.pointer.x : 0, 4, dt); sway.y = damp(sway.y, live ? st.pointer.y : 0, 4, dt) }
    slide.x = sway.x * 0.42; slide.z = -sway.y * 0.26
    rise = rise > 0.0005 ? rise * Math.exp(-4.6 * dt) : 0
    fly(camera, at.i, at.f, st, { dive: state.dive, sway: calm ? null : sway, rush, rise: u < 0.5 ? rise : 0, end: ending ? END : null, enter: st.enter })
    eyelids.set(ending ? 0 : lids(u), st.aspect)
    view.setFromProjectionMatrix(m4.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))

    Object.assign(s, st, { u, night: state.night, ending, ink: ending ? clamp(ending * 1.6 - 0.6) : now.ink, lamp: ending || now.lamp, awake: ending ? 0 : now.awake, pose: rig.pose, camera, sway, slide, gust: Math.max(gust, ending ? 0 : now.breeze) })
    if (st.pointer.over && !st.drag.on) {
      if (Math.abs(st.pointer.x - px) + Math.abs(st.pointer.y - py) + Math.abs(u - pu) > 0.002) { px = st.pointer.x; py = st.pointer.y; pu = u; const f = find(st); over = f?.piece ?? null; him = !!f?.him; head = over?.is.leads ? above(st, f) : 0 }
    } else if (!st.drag.on) { over = null; him = false; px = 9 }
    page.onHover?.(over?.stop >= 0 && !here(over) && speed < 0.3 ? over.id : null, !!over || him, ending, speed < 0.3 ? over?.is.leads?.() : null, head)

    kit.update(s)
    let moved = arrivals.update(dt)
    still = moved || arrivals.busy ? 0 : still + dt
    if (still >= 0.12 && still - dt < 0.12) { room.contact.renew(); looks = 3 }
    gather(looks)
    if (room.update(s)) moved = true // before the shadows of this frame, because it happens behind closed eyes
    if (figure.update(s)) moved = true
    for (const p of pieces) {
      if (!p.is || !p.slot.visible) continue
      const gap = p.stop < 0 ? 9 : Math.abs(u - p.stop)
      s.focus = clamp(1 - gap); s.near = gap < 1.3; s.seen = view.intersectsSphere(p.bounds); s.over = over === p; s.held = held === p
      if (s.near && !p.detailed && !ending) refine(p) // he went on so fast that nothing was made ready while he stood still
      if (p.is.update?.(s) && view.intersectsSphere(p.around)) moved = true // what moves where nobody looks needs no new shadows
    }
    state.turning = !!s.turning
    if (moved || loose > 0) kit.touch()
    loose = moved ? 0.1 : loose - dt
  }

  /* ---------- what is made ready while the page stands still ---------- */

  let under = 0, dusk = false // how many finer versions are being made
  async function refine(p) {
    p.detailed = true; under++
    try { await p.is.detail?.(); kit.touch() } catch (err) { console.error('[desk]', p.id, err); back(20000).then(() => { p.detailed = false }) }
    under--
  }
  /** First the light of the evening, for the button is right there; then the finer version of what comes next, up to two stops ahead, one after the other. */
  function prepare() {
    if (under || !idle()) return
    if (!dusk) { dusk = kit.rehearse(); return }
    const soonest = pieces.filter(p => p.is?.detail && !p.detailed && p.stop > u - 1.3 && p.stop < u + 2.3).sort((a, b) => Math.abs(a.stop - u - 0.4) - Math.abs(b.stop - u - 0.4))[0]
    if (soonest) refine(soonest)
  }

  await inside
  if (opening) {
    // Everything is in place, or somebody has had enough. What is still missing then drops in later.
    await Promise.race([all, opening.hurried]); ready = true
    room.contact.renew(true); while (room.contact.busy) { gather(16); await turn() }
    still = 1; if (!opening.on && !calm) rise = 1
    opening.over.then(() => { shown = true })
  } else shown = true

  return {
    scene, camera, pieces, figure, kit, state, update, brought: true,
    /** Something in the first picture is still on its way. */
    get busy() { return waiting > 0 },
    resize() { kit.touch() },
    press(st) {
      const f = find(st)
      if (f?.piece && here(f.piece) && f.piece.is.press?.(f.hit, Object.assign(s, st, { focus: 1 }))) held = f.piece
    },
    release(st) { held?.is.release?.(Object.assign(s, st, { focus: 1 })); held = null },
    leave() { over = null; him = false },
    tap(st) {
      const f = find(st)
      if (!f) return
      if (f.him) { figure.poke(s); return }
      const { piece, hit } = f, project = piece.stop >= 0
      if (!(project && outside()) && piece.is.tap?.(hit, Object.assign(s, st, { u, focus: clamp(1 - Math.abs(u - piece.stop)) }))) return
      if (here(piece)) { if (OPENS[piece.id]) page.open(OPENS[piece.id]) } else if (project && !s.ending) page.go(OPENS[piece.id] ?? piece.id) // from outside too: into the room and straight to it
    },
  }
}

/**
 * The room is built once and shown twice: at the top of the page, and again at the bottom, in the evening.
 * `page`: { at(), go(stopId), open(projectId), onHover(id, any, ending, leads, head), card(stopId), diving, only? }
 */
export function createRoom(page) {
  let room
  const once = tools => (room ??= make(tools, page))
  return {
    top: once,
    end: async tools => {
      const { scene, camera, update, press, release, leave, tap } = await once(tools)
      return { scene, camera, press, release, leave, tap, update: st => update(st, { ending: clamp(0.35 + st.enter * 0.65) }) }
    },
  }
}
