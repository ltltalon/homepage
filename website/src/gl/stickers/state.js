// What is stuck on the suitcase. The case at the desk and the one on its own page both show this list, so they always agree.
// The order of the list is the order of the stickers: the last one lies on top.
import { ART } from './art.js'
import { settle } from './shell.js'

const DEG = Math.PI / 180
const START = [
  ['axon', 1, -0.62, 0.92, -7, 1.1],
  ['skyline', 1, 0.5, -1.55, 5, 1.1],
  ['loop', 1, 2.02, 0.35, -11, 1],
  ['talon', 1, 0.1, 2.02, 6, 0.86],
  ['scale', 1, 0.62, -0.72, 7, 0.86],
  ['tree', -1, 0.35, 0.7, 8, 1.1],
  ['water', -1, -0.4, -1.1, -6, 1.05],
].map(([id, side, x, y, deg, size]) => {
  const turn = deg * DEG, c = Math.cos(turn) * size, s = Math.sin(turn) * size, [X, Y] = settle(side, x, y, ART.get(id).hull.map(([a, b]) => [a * c - b * s, a * s + b * c]))
  return { id, side, x: X, y: Y, turn, size }
})

let list = START, past = [], version = 0
const same = (a, b) => a && b && a.side === b.side && Math.abs(a.x - b.x) + Math.abs(a.y - b.y) + Math.abs(a.turn - b.turn) + Math.abs(a.size - b.size) < 1e-3
const set = next => { list = next; version++ }

export const stuck = {
  get list() { return list },
  /** Goes up with every change. */
  get version() { return version },
  get canUndo() { return past.length > 0 },
  find: id => list.find(s => s.id === id),
  /** Sticks one on, or moves it, and in both cases puts it on top. */
  put({ id, side, x, y, turn, size }) {
    const next = { id, side, x, y, turn, size }
    if (same(this.find(id), next) && list.at(-1).id === id) return
    past.push(list); if (past.length > 200) past.shift()
    set([...list.filter(s => s.id !== id), next])
  },
  /** Tears one off. */
  off(id) {
    if (!this.find(id)) return
    past.push(list); set(list.filter(s => s.id !== id))
  },
  undo() { if (past.length) set(past.pop()) },
}
