// Long work in small steps, so that the page can draw and answer in between.
import { PerspectiveCamera, Vector4 } from 'three'
import { compile, held } from './engine.js'

/** After the next picture of the page has been drawn, or a little later while the page is not shown. */
export const next = () => new Promise(done => { const t = setTimeout(done, 90); requestAnimationFrame(() => { clearTimeout(t); setTimeout(done) }) })
/** At once, but whatever waits its turn goes first. */
export const breath = () => globalThis.scheduler?.yield?.() ?? new Promise(done => setTimeout(done))

/* ---------- the first time ---------- */

// The first thing a program draws can take the card a twentieth of a second. No picture of the page gets through meanwhile, and in Safari whoever asks the card for anything stands still as well.
// But where the browser still has the program it takes next to no time. So the first ones are timed, by asking the card when it is done. Once three of them have been slow there is a line, one for the whole page:
// what somebody is looking at the place of goes before everything else, and the next one when the card has caught up, after two pictures, or after four if they come late.
let slow = 0, owed = 0, late = false, since = 0, until = 0, last = 0, usual = 17, rush = false, serving = false
const asking = [], drawing = [], lately = [usual]
/** Fewer than twenty pictures a second, whatever is being done: then nothing is gained by waiting. */
const poor = () => usual > 50
// In Chrome nothing at all reaches the screen while the card makes something of a new program: up to a tenth of a second for a large one, and several at once were a third.
// So while the big word fills (opening/), the card is given one new thing at a time, and the next when it is done with that. The page goes on meanwhile.
let card = null, lined = false
const line = []
/** `renderer`: somebody is looking at the opening while it makes its first things; nothing: that is over. */
export const facing = renderer => { card = renderer && navigator.userAgentData ? renderer.getContext() : null } // the other browsers go on moving whatever the card is doing
/** Before something is drawn for the first time behind the opening. */
export const air = () => (card ? new Promise(done => { line.push(done); if (!lined) single() }) : null)
/** Before another program is asked for behind the opening: no more than two at a time. Whatever the card needs at once has to wait for all that are being compiled, and with thirty of them that was a quarter of a second. */
export const thin = async renderer => { while (card && renderer.info.programs.filter(p => !p.isReady()).length > 1) await after(4) }
/** After so many ms, and before anything else that waits: a timer would come last. */
const after = delay => new Promise(done => { globalThis.scheduler?.postTask ? scheduler.postTask(done, { delay, priority: 'user-blocking' }) : setTimeout(done, delay) })
async function single() {
  lined = true
  while (line.length) {
    line.shift()(); await breath(); await null // now it has been drawn
    const gl = card, mark = gl?.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0), until = performance.now() + 300; if (!mark) continue // it is over, or the card has gone
    gl.flush(); while (performance.now() < until && gl.getSyncParameter(mark, gl.SYNC_STATUS) !== gl.SIGNALED) await after(1)
    gl.deleteSync(mark)
  }
  lined = false
}
/** Something has just been drawn for the first time. `renderer`: it was a single thing, and can be timed. */
export function fresh(renderer) {
  since = performance.now(); late = false
  if (!renderer || slow >= 3) { owed = 2; until = since + (renderer ? 120 : 400); return }
  renderer.getContext().getError(); slow = performance.now() - since > 14 ? slow + 1 : Math.max(0, slow - 0.25)
}
/** Whether new things go quickly, as far as one can tell by now. Then nobody has to stand in line. */
export const swift = () => slow < 3 || poor()
/** Called at every picture of the page. */
export function beat() {
  const now = performance.now(), took = now - last; last = now
  lately.push(took); if (lately.length > 8) lately.shift()
  usual = Math.max(16, Math.min(...lately)) // a phone that saves power makes thirty pictures a second, and none of them is late
  if (!owed || now - since < 4) return // it was drawn just now, for this same picture
  owed--; if (took > usual * 1.5 && !late) { late = true; owed += 2 }
}
/** Whether the card has caught up. If the page has few pictures at the moment, or none, that is taken for granted after a while. */
export const free = () => rush || !owed || poor() || performance.now() > until
/** The same, for those who only make something ready: whoever is needed on the screen goes first. */
export const idle = () => free() && !drawing.some(w => w.mine() < 2)
/** While nothing is to be seen that moves, nobody has to wait: `on`. */
export const hurry = on => { rush = on; owed = 0 }
/** For the one thing that everybody is waiting for, in front of a page that stands still: until the card is done with the last piece of it, and no longer. */
export const dash = renderer => { renderer.getContext().getError(); return breath() }
/** Until the card has caught up. */
export const clear = () => new Promise(done => { asking.push(done); serve() })
/** Until it is one's turn to draw something new. `mine`: how much it matters at the moment, 9 if it does not say. The smallest goes first, among equals who has waited longest; below 2 somebody is looking at the place where it is missing. */
export const slot = mine => (swift() ? breath() : new Promise(done => { drawing.push({ mine: () => { try { return mine() } catch { return 9 } }, done }); serve() })) // whoever asks must not be able to stop the line for all the others
async function serve() {
  if (serving) return
  serving = true
  while (asking.length || drawing.length) {
    await next(); if (!free()) continue
    for (const done of asking.splice(0)) done()
    await breath(); if (!drawing.length || !free()) continue
    const first = drawing.reduce((a, b) => (b.mine() < a.mine() ? b : a))
    drawing.splice(drawing.indexOf(first), 1); first.done()
  }
  serving = false
}

/* ---------- steps ---------- */

/** `const turn = turns()`, and then `await turn()` between the steps: it lets the others go first once more than `most` ms have gone by, or longer where the pictures of the page take their time anyway. Several can share one: they go on one after the other, and `await turn(mine)` goes before whatever has a larger number. `rest`: what to wait for, `next` where somebody is looking at something that moves, `breath` where being done soon counts more. */
export function turns(most = 8, rest = next) {
  const line = []; let since = performance.now(), going = false
  const look = async () => { while (performance.now() - since >= most * Math.max(1, usual / 33) || (rest !== breath && !free())) { await rest(); if (rest !== breath && !free()) await clear(); since = performance.now() } }
  async function go() {
    going = true
    while (line.length) {
      await look()
      const first = line.reduce((a, b) => (b.mine < a.mine ? b : a))
      line.splice(line.indexOf(first), 1); first.done(); await null // it takes its step first, and only then the clock is looked at again
    }
    going = false
  }
  return (mine = 9) => new Promise(done => { line.push({ mine, done }); if (!going) go() })
}

/** Brings `object` over to the graphics card: its programs, as it will be drawn in `scene`, and its pictures, one at a time. What is left are its corners: `rehearse`. */
export async function bring(renderer, object, camera, scene, turn = turns()) {
  await compile(renderer, object, camera, scene, turn)
  for (const x of held(renderer, object)) if (x.isTexture && x.image?.width !== 0) { // a picture without any width has been here already, and gone (hall/boards/prints.js)
    if (card && renderer.properties.get(x).__version !== x.version) await air()
    renderer.initTexture(x); await turn()
  }
}

const afar = new PerspectiveCamera(30, 1, 1, 3000), whole = new Vector4(); afar.position.set(0, 20, 900); afar.updateMatrixWorld()
const lit = o => { let yes = false; o.traverse(x => { yes ||= !!x.isLight }); return yes }
/** Draws `object`, which is somewhere in `scene`, once and alone, small and out of sight: what a stage shows is a copy of the canvas this happens on. */
function alone(renderer, scene, object, touch) {
  const hidden = [], shown = []; let top = object
  while (top.parent) top = top.parent
  if (top !== scene) return // it has been taken away meanwhile
  for (let o = object; o && o !== scene; o = o.parent) {
    if (!o.visible) { o.visible = true; shown.push(o) }
    for (const c of o.parent?.children ?? []) if (c !== o && c.visible && !lit(c)) { c.visible = false; hidden.push(c) } // a light that goes would make other programs of all of them
  }
  touch(); renderer.getViewport(whole); renderer.setViewport(0, 0, 4, 4)
  renderer.render(scene, afar)
  renderer.setViewport(whole); touch()
  for (const c of hidden) c.visible = true
  for (const o of shown) o.visible = false
}

const drawn = new WeakMap() // the programs that have been in a picture, and in which ways
const anew = scene => () => scene.traverse(({ shadow }) => { if (shadow) shadow.needsUpdate = true })
/** Whether `o` will be drawn in a way nothing has been drawn before: by a new program, or by one whose corners have always come in another form. The card makes something of its own for each of these. A material has a program for single things and another for many of a kind, and only knows them all together. */
function novel(renderer, o) {
  let yes = false
  for (const m of [o.material ?? []].flat()) for (const p of renderer.properties.get(m).programs?.values() ?? []) {
    const form = Object.entries(o.geometry.attributes).map(([name, { itemSize, normalized, array, data }]) => [name, itemSize, normalized, (array ?? data?.array)?.constructor.name, data?.stride]).join() + [m.blending, o.isInstancedMesh, !!o.instanceColor, o.isBatchedMesh, o.isSkinnedMesh]
    const forms = drawn.get(p) ?? new Set(); drawn.set(p, forms)
    if (!forms.has(form)) { forms.add(form); yes = true }
  }
  return yes
}
/** Draws whatever in `object` is drawn in a new way, one thing after every `yield`, where nobody sees it. Before it goes on, the card should be `free`. `touch`: asks for new shadow maps. */
export function* firsts(renderer, scene, object, touch = anew(scene)) {
  const list = []; object.traverse(o => { if (novel(renderer, o)) list.push(o) })
  for (const o of list) { yield; alone(renderer, scene, o, touch); fresh(renderer) }
  if (list.length) yield
}
/** Draws `object` once where nobody sees it, and that brings its corners over to the card. Left to the first real picture, everything new would go at once, and the page would stand still. `rest`: what to wait for before everything that is drawn in a new way. */
export async function rehearse(renderer, scene, object, touch = anew(scene), rest = slot) {
  for (const _ of firsts(renderer, scene, object, touch)) await rest()
  alone(renderer, scene, object, touch)
}
