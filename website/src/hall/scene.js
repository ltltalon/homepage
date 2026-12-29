// The exhibition as one scene: the building, the boards on the wall of every room, a model on a stand in front of them, and the robot that leads the way.
// The rooms are filled one after the other: first the one the visitor is in front of, then those next to it.
import * as THREE from 'three'
import { calm, clamp, damp, model, turntable } from '../gl/engine.js'
import { breath, bring, clear, dash, next, rehearse, slot, swift, turns } from '../gl/turns.js'
import { back, insist, later } from '../lib/keep.js'
import { buildBoards } from './boards.js'
import { buildBuilding } from './building.js'
import { fly } from './flight.js'
import { createHost } from './host.js'
import { lights } from './light.js'
import { ROOMS, STOPS, TRACK } from './layout.js'
import { buildPeople } from './people.js'
import { stock } from './models/shelf.js'
import { createRobot } from './way.js'
import { buildStand } from './stand.js'

const MODELS = {
  sandbox: () => import('./models/sandbox.js'),
  'sihui-tracks': () => import('./models/sihui-tracks.js'),
  'meet-me-in-the-middle': () => import('./models/meet-me-in-the-middle.js'),
  'crack-trees-and-komorebi': () => import('./models/crack-trees-and-komorebi.js'),
  'in-water': () => import('./models/in-water.js'),
  'academy-of-arts-and-design': () => import('./models/academy-of-arts-and-design.js'),
  'the-mountains': () => import('./models/the-mountains.js'),
  'courtyard-community-center': () => import('./models/courtyard-community-center.js'),
}

/*
 * A model is a module whose default export is `async ctx => ({ object, ... })`.
 *
 * ctx:  { renderer, kit, model, calm, room, go(stopId), open(projectId), turn(), bring(object) }
 *       turn: to be waited for between two steps of longer work, or the page would stand still for all of it: gl/turns.js
 *       bring: takes something that is not shown yet over to the graphics card, bit by bit. Whatever `detail` makes goes through it first, or its first picture would stop the page
 * back: object        what to show. Its origin is the middle of the stand's top, its front looks towards +z; no larger than STAND.model
 *       hit           what the pointer can touch, if that is simpler than `object`: one Object3D or a list. Needed above 20,000 triangles
 *       update(st)    every frame while the camera is less than 1.3 stops away. Return true when something that casts a shadow has moved
 *       tap(hit, st)  a click on it while the camera stands in front of it. Return true if it was used; otherwise the project opens
 *       detail()      called once, when the camera stands still one stop away: load the finer version here, and show it when all of it is ready. From outside the building the first one is shown again
 *
 * Dragging turns the stand with the model on it; that is done here.
 * st:   { t, dt, u, focus, near, seen, held, over, pointer, drag, w, h, portrait, camera }
 *       focus: 0–1, how far the camera is at this room · near: less than 1.3 stops away · seen: in the picture · over: the pointer is on the model
 */

/** `page`: { at(), go(stopId), open(projectId), onHover(room, any), card(stopId), missing(room, on), diving, away, only? } */
export const buildHall = page => async ({ renderer, stage, moving, lull, dim }) => {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(40, 1, 1, 900)
  let shown = -1e9, busy = true // when the exhibition was last on the screen, and whether something is still on its way

  /* ---------- getting ready ---------- */

  // Everything is made in small steps: one right after the other while the visitor waits in front of the blue page, and else one in every picture.
  // While the page moves nothing is made, unless the visitor is here already and there are still empty rooms: then the steps are only smaller.
  const seen = () => performance.now() - shown < 300, empty = () => rooms.some(r => !r.is), hasty = () => seen() && moving() && empty(), wanted = () => !page.away && (!seen() || empty())
  const pick = (hurry, slow, free) => () => (hasty() ? hurry() : page.away || seen() ? slow() : free()), rested = async () => { do await clear(); while (moving() && !wanted()) }
  const turn = pick(turns(4), turns(8, rested), turns(16, breath))
  /** How far the visitor is from a room, in stops, and from the building itself; whoever is somewhere else on the page is far from all of it. */
  const far = r => () => (page.away ? 20 : 0) + (r ? Math.abs(r.n + 1 - page.at()) : -1)
  /** Before anything that is drawn for the first time. The building takes no rest at all as long as somebody waits for it in front of the blue page, and that stands still. */
  const rest = r => async () => { if (swift()) return turn(); if (!r && shown < 0 && !page.away && !moving()) return dash(renderer); while (moving() && !wanted()) await next(); return slot(far(r)) }
  /** Takes `o`, which is somewhere in the scene, over to the graphics card, one part after the other. Left to the first real picture everything would go at once, in the middle of the flight, and the page would stand still. `r`: the room it is in. */
  async function carry(o, r) {
    const parts = []; o.traverse(x => { if (x.material && (x.visible || x === o)) parts.push(x) }) // what is only there for the pointer is never drawn
    await lull(); await bring(renderer, o, camera, scene, turn); await lull()
    for (const x of parts) { await rehearse(renderer, scene, x, kit.touch, rest(r)); await turn() }
    dim(scene) // that made the shadow maps again, and perhaps nobody is looking
  }
  /** Something new comes in, and is seen when all of it is there. */
  async function enter(o, parent, r) { o.visible = false; parent.add(o); await carry(o, r); o.visible = true; kit.touch() }

  const kit = await lights(scene, renderer, turn), ctx = { renderer, kit, model, calm, go: page.go, open: page.open, turn, enter, first: { ...stage.state, card: page.card } } // `first`: the window for which what hangs and stands in the rooms is laid out at first
  await turn(); const building = await buildBuilding(ctx)
  await turn(); const robot = await createRobot(ctx)
  await turn(); const people = await buildPeople(ctx), host = createHost(ctx, robot, enter)
  scene.add(building.object, robot.object, people.object, host.object)
  kit.at(ROOMS[0]); await turn()

  /* ---------- the rooms ---------- */

  const rooms = ROOMS.map((r, n) => {
    const { slot, turning, top } = buildStand(r), floor = new THREE.Mesh(new THREE.BoxGeometry(64, 42, 50), new THREE.MeshBasicMaterial())
    floor.position.set(r.at[0], r.at[1] + 21, 0); floor.updateMatrixWorld(); floor.userData.room = n // never drawn: only for the pointer, from outside
    scene.add(slot)
    return { ...r, slot, turning, top, box: floor, stop: n + 1, table: turntable({ home: true, maxPitch: 0 }), is: null, detailed: false, bounds: new THREE.Sphere(new THREE.Vector3(...slot.position).setY(r.at[1] + 16), 24) }
  })
  /** A model as it is now, sharing all its shapes and materials. One that cannot be copied is always shown itself. */
  const copy = o => { try { return o.clone() } catch { return null } }
  /** What a model hands to `bring` waits on its stand meanwhile, unseen. */
  const own = r => async o => { const alone = !o.parent, was = o.visible; o.visible = false; if (alone) r.top.add(o); await carry(o, r); if (alone) r.top.remove(o); o.visible = was }
  const build = r => insist(MODELS[r.id]).then(m => m.default({ ...ctx, room: r, bring: own(r) }))
  /** The model goes on its stand. */
  async function put(r, is) {
    r.own = new THREE.Group().add(is.object); r.plain = copy(is.object)
    if (r.plain) { r.plain.visible = false; r.top.add(r.plain) }
    await enter(r.own, r.top, r)
    r.hits = [is.hit ?? is.object].flat()
    for (const h of r.hits) { if (!h.parent) r.top.add(h); h.traverse(o => { o.userData.room = r.n }) }
    r.is = is
  }
  const fill = async r => {
    if (page.only && !page.only.includes(r.id)) return
    const is = await build(r).catch(err => { console.error('[hall]', r.id, err) })
    if (is) return put(r, is)
    page.missing?.(r, true) // the stand is empty: the card says why, and goes on hoping
    later(() => build(r)).then(async is => { if (is) { await put(r, is); page.missing?.(r, false) } })
  }
  /** The finer version of a model comes. In the middle of a flight one would see the change, so until the camera stands still the plain one is shown. */
  async function refine(r) {
    r.detailed = true
    if (!r.is.detail) return
    await r.is.detail()
    if (r.plain && pace > 0.02) { r.waits = true; while (pace > 0.02 && performance.now() - shown < 300) await new Promise(requestAnimationFrame); r.waits = false }
    kit.touch()
  }
  await carry(scene); await stock(turn)
  // What hangs on the walls comes by itself, and the models two at a time, so that the page stays free for whoever is still looking round the room at the top. First the one the visitor is in front of, then those next to it.
  const queue = [...rooms], nearest = () => queue.reduce((a, b) => (far(b)() < far(a)() ? b : a)), worker = async () => { while (queue.length) await fill(...queue.splice(queue.indexOf(nearest()), 1)) }
  const full = Promise.all([buildBoards().then(boards => enter(boards, scene)), worker(), worker(), host.ready]).then(() => { busy = false })

  /* ---------- pointer ---------- */

  const ray = new THREE.Raycaster(), view = new THREE.Frustum(), m4 = new THREE.Matrix4()
  let over = null, any = false, held = null, px = 9, py = 9, pu = -1
  const here = () => (Math.abs(u - Math.round(u)) < 0.12 ? rooms[Math.round(u) - 1] : null)
  /** What is under the pointer: the robot, Talon, a visitor, the model in the room, or a room seen from outside. */
  function find(st) {
    ray.setFromCamera(st.pointer, camera)
    const r = here(), touch = (list, as) => { const hit = list?.length && ray.intersectObjects(list, true)[0]; return hit ? [{ ...as, hit }] : [] }
    const all = [...touch([robot.hit], { robot: true }), ...touch([host.hit].flat(), { host: true }), ...touch([people.hit].flat(), { people: true }), ...touch(r?.hits, { room: r })].sort((a, b) => a.hit.distance - b.hit.distance)
    if (all[0] || u >= 0.5) return all[0] ?? null
    const box = ray.intersectObjects(rooms.map(r => r.box), false)[0]
    return box ? { room: rooms[box.object.userData.room] } : null
  }

  /* ---------- every frame ---------- */

  const s = {}, state = { dive: 0 }, sway = { x: 0, y: 0 }
  let u = 0, loose = 1, rush = 0, before = 0, pace = 0, place = 0
  function update(st) {
    const { dt } = st
    shown = performance.now()
    let at = TRACK.read(st.p)
    if (calm) { const n = Math.round(at.u), i = Math.min(n, STOPS.length - 2); at = { i, f: n - i, u: n } } // no flights: it cuts to the nearest stop
    u = at.u; st.card = page.card
    const speed = Math.abs(u - before) > 1 ? 0 : Math.abs(u - before) / Math.max(dt, 0.004), far = clamp((speed - 1.9) / 2) // stops per second; a cut is not a movement
    rush = damp(rush, far, far > rush ? 9 : 4, dt); before = u
    const stand = u + st.enter + st.leave; pace = Math.abs(stand - place) / Math.max(dt, 0.004); place = stand // is it moving at all, on its way in and out as well
    state.dive = damp(state.dive, page.diving ? 1 : 0, 5, dt)
    const live = st.pointer.over && !held && !st.drag.on
    if (live || !st.pointer.over) { sway.x = damp(sway.x, live ? st.pointer.x : 0, 4, dt); sway.y = damp(sway.y, live ? st.pointer.y : 0, 4, dt) }
    fly(camera, at.i, at.f, st, { dive: state.dive, sway: calm ? null : sway, rush: calm ? 0 : rush, come: calm ? 1 : st.enter, leave: calm ? 0 : st.leave })
    view.setFromProjectionMatrix(m4.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
    kit.at(rooms[clamp(Math.round(u) - 1, 0, rooms.length - 1)])

    Object.assign(s, st, { u, camera, speed })
    if (st.pointer.over && !st.drag.on) {
      if (Math.abs(st.pointer.x - px) + Math.abs(st.pointer.y - py) + Math.abs(u - pu) > 0.002) { px = st.pointer.x; py = st.pointer.y; pu = u; const f = find(st); over = f?.room ?? null; any = !!f }
    } else if (!st.drag.on) { over = null; any = false; px = 9 }
    page.onHover?.(over && u < 0.5 && speed < 0.3 ? over : null, any)

    let moved = robot.update(s)
    for (const r of rooms) {
      const gap = Math.abs(u - r.stop), own = !r.plain || (gap <= 1.3 && u > 0.2 && !r.waits)
      if (r.is && r.own.visible !== own) { r.own.visible = own; r.plain.visible = !own; moved = true } // or the building would be twice as heavy after the visit as before it
      if (gap > 1.3) continue
      s.focus = clamp(1 - gap); s.near = true; s.seen = view.intersectsSphere(r.bounds); s.over = over === r; s.held = held === r
      const was = r.table.yaw; r.table.step(held === r ? st : { drag: { ...st.drag, on: false }, dt })
      if (Math.abs(r.table.yaw - was) > 1e-5) { r.turning.rotation.y = r.table.yaw; moved = true }
      if (!r.is) continue
      if (!r.detailed && pace < 0.02) refine(r).catch(async err => { r.waits = false; console.error('[hall]', r.id, err); await back(20000); r.detailed = false })
      if (r.is.update?.(s)) moved = true
    }
    const talks = host.update(s) // he is never quite still, so he gets one new shadow each time he asks for it, and none while the building is seen from outside
    if (people.update(s)) moved = true
    if (building.lift(robot.cabin ?? robot.object.position.y)) moved = true
    building.update(s); kit.update(s)
    if (moved || loose > 0 || (talks && u > 0.5)) kit.touch()
    loose = moved ? 0.1 : loose - dt
  }

  /** One turn while nobody is looking. The first one lays out for this window what hangs and stands in the rooms, and that takes longer than a frame. */
  function practise(st) {
    if (performance.now() - shown < 300) return
    update({ ...st, p: 0, dt: 0, enter: 0, leave: 0 }); shown = -1e9
  }

  return {
    scene, camera, rooms, kit, robot, full, update, brought: true,
    get busy() { return busy },
    resize(st) { kit.touch(); setTimeout(practise, 0, st) },
    press() { held = here() },
    release() { held = null },
    leave() { over = null; any = false },
    tap(st) {
      const f = find(st), r = f?.room
      if (f?.robot) robot.tap(s)
      else if (f?.host) host.tap(f.hit, s)
      else if (f?.people) people.tap(f.hit, s)
      else if (r && r === here()) { if (!r.is.tap?.(f.hit, Object.assign(s, st, { u, focus: 1 }))) page.open(r.id) } else if (r) page.go('hall-' + r.id)
    },
  }
}
