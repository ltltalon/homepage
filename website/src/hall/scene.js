// The exhibition as one scene: the building, the boards on the wall of every room, a model on a stand in front of them, and the robot that leads the way.
// The rooms are filled one after the other, in the order of the visit.
import * as THREE from 'three'
import { calm, clamp, compile, damp, model, turntable } from '../gl/engine.js'
import { back, insist, later } from '../lib/keep.js'
import { buildBoards } from './boards.js'
import { buildBuilding } from './building.js'
import { fly } from './flight.js'
import { createHost } from './host.js'
import { lights } from './light.js'
import { ROOMS, STOPS, TRACK } from './layout.js'
import { buildPeople } from './people.js'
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
 * ctx:  { renderer, env, kit, model, calm, room, go(stopId), open(projectId) }
 * back: object        what to show. Its origin is the middle of the stand's top, its front looks towards +z; no larger than STAND.model
 *       hit           what the pointer can touch, if that is simpler than `object`: one Object3D or a list. Needed above 20,000 triangles
 *       update(st)    every frame while the camera is less than 1.3 stops away. Return true when something that casts a shadow has moved
 *       tap(hit, st)  a click on it while the camera stands in front of it. Return true if it was used; otherwise the project opens
 *       detail()      called once, when the camera stands still one stop away: load the finer version here. From outside the building the first one is shown again
 *
 * Dragging turns the stand with the model on it; that is done here.
 * st:   { t, dt, u, focus, near, seen, held, over, pointer, drag, w, h, portrait, camera }
 *       focus: 0–1, how far the camera is at this room · near: less than 1.3 stops away · seen: in the picture · over: the pointer is on the model
 */

/** `page`: { go(stopId), open(projectId), onHover(room, any), card(stopId), missing(room, on), diving, only? } */
export const buildHall = page => async ({ renderer, env, lull }) => {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(40, 1, 1, 900)
  const kit = lights(scene, env, renderer), warm = async o => { await lull(); await compile(renderer, o, camera, scene) }
  const ctx = { renderer, env, kit, model, calm, go: page.go, open: page.open }
  const building = await buildBuilding(ctx), robot = await createRobot(ctx), people = await buildPeople(ctx), host = createHost(ctx, robot)
  scene.add(building.object, robot.object, people.object, host.object)
  kit.at(ROOMS[0])

  /* ---------- getting ready ---------- */

  // Whatever comes in is drawn once, small and out of sight: what a stage shows is a copy of the canvas this happens on. That brings its buffers, its pictures and the programs for its shadow over to the card, one piece after the other.
  // Left to the first real picture they would all go at once, in the middle of the flight, and the page would stand still.
  const pieces = new Set([building.object, robot.object, people.object, host.object]), afar = new THREE.PerspectiveCamera(30, 2, 1, 2000), whole = new THREE.Vector4()
  let shown = -1e9 // when the exhibition was last on the screen
  afar.position.set(0, 20, 900)
  async function rehearse(o, always = false) {
    pieces.add(o); await lull()
    if (!always && performance.now() - shown < 300) return // it is on the screen, and is drawn anyway
    const others = [...pieces].filter(p => p !== o && p.visible)
    for (const p of others) p.visible = false
    kit.touch(); renderer.getViewport(whole); renderer.setViewport(0, 0, 4, 4); renderer.render(scene, afar); renderer.setViewport(whole); kit.touch()
    for (const p of others) p.visible = true
    await new Promise(done => setTimeout(done))
  }

  /* ---------- the rooms ---------- */

  const rooms = ROOMS.map((r, n) => {
    const { slot, turning, top } = buildStand(r), floor = new THREE.Mesh(new THREE.BoxGeometry(64, 42, 50), new THREE.MeshBasicMaterial())
    floor.position.set(r.at[0], r.at[1] + 21, 0); floor.updateMatrixWorld(); floor.userData.room = n // never drawn: only for the pointer, from outside
    scene.add(slot); pieces.add(slot)
    return { ...r, slot, turning, top, box: floor, stop: n + 1, table: turntable({ home: true, maxPitch: 0 }), is: null, detailed: false, bounds: new THREE.Sphere(new THREE.Vector3(...slot.position).setY(r.at[1] + 16), 24) }
  })
  /** A model as it is now, sharing all its shapes and materials. One that cannot be copied is always shown itself. */
  const copy = o => { try { return o.clone() } catch { return null } }
  const build = r => insist(MODELS[r.id]).then(m => m.default({ ...ctx, room: r }))
  /** The model goes on its stand. */
  async function put(r, is) {
    await warm(is.object)
    r.own = new THREE.Group().add(is.object); r.plain = copy(is.object); r.top.add(r.own)
    if (r.plain) { r.plain.visible = false; r.top.add(r.plain) }
    r.hits = [is.hit ?? is.object].flat()
    for (const h of r.hits) { if (!h.parent) r.top.add(h); h.traverse(o => { o.userData.room = r.n }) }
    r.is = is; await rehearse(r.slot); kit.touch()
  }
  const fill = async r => {
    if (page.only && !page.only.includes(r.id)) return
    const [boards, is] = await Promise.all([buildBoards(r), build(r).catch(err => { console.error('[hall]', r.id, err) })])
    await warm(boards.object); scene.add(boards.object); await rehearse(boards.object)
    if (is) return put(r, is)
    page.missing?.(r, true) // the stand is empty: the card says why, and goes on hoping
    later(() => build(r)).then(async is => { if (is) { await put(r, is); page.missing?.(r, false) } })
  }
  /**
   * The finer version of a model comes. To build it and to draw it for the first time takes a tenth of a second and more, and in the middle of a flight the page would stand still for as long as that.
   * So it waits for a moment when the camera stands still, and until then the plain one is shown. For a visitor who stands in front of it already, it simply takes over.
   */
  async function refine(r) {
    r.detailed = true
    if (!r.is.detail) return
    await r.is.detail()
    if (r.plain && (pace > 0.02 || Math.abs(u - r.stop) > 0.5)) {
      r.waits = true
      await warm(r.own)
      while (pace > 0.02 && performance.now() - shown < 300) await new Promise(requestAnimationFrame)
      r.own.visible = true; r.plain.visible = false
      await rehearse(r.slot, true)
      r.waits = false
    }
    kit.touch()
  }
  await warm(scene)
  for (const o of [building.object, robot.object, people.object, host.object]) await rehearse(o)
  // Two at a time, so that the page stays free for whoever is still looking round the room at the top.
  const queue = [...rooms], worker = async () => { while (queue.length) await fill(queue.shift()) }
  const full = Promise.all([worker(), worker()]).then(() => rehearse(host.object)) // he comes in when he has loaded, and that takes about as long as the rooms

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
    scene, camera, rooms, kit, robot, full, update,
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
