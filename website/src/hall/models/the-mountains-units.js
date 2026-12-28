// The Mountains, as a table: where each of its units stands and how many floors it has, read off the drawings (models/hall/the-mountains/notes.md says how).
// Measured in half bays: the columns stand 2 apart. X goes east, Y goes south, from the north tip of the west block.
// A unit is a square between four columns, turned by 45 degrees against the direction of its block. `i` goes across the block, `j` along it, and i + j is always even.

/** The three grids: where i = 1, j = 0 is. The part of the east block south of the entrance is a little out of step with the part north of it. */
const W = [0, 0], N = [24.39, 1.669], S = [24.39, 35.06]
/** Floors → height. The lowest storey is taller than the others, and so is the top of the two peaks: the floor lines of the west elevation. */
export const FLOOR = 1.1025
export const level = f => (f === 3 ? 3.28 : f === 15 ? 15.4 : f + 0.22) * FLOOR

/** Rows across a block: [i, first j, floors of every second j from there on], one digit each, in hexadecimal. */
const WEST = [[1, 1, '3'.repeat(24)], [2, 2, '5'.repeat(23)], [3, 3, '56888f888aa866999f9995'], [4, 4, '55affff8aaa866cffffc5'], [5, 5, '55afff88aa8679fffffa'], [6, 6, '7affff8aaa866cffff5'], [7, 7, '555f5555a855555f55']]
const NORTH = [[1, 11, 'ab3333355'], [2, 8, 'aabbb966555'], [3, 9, 'a7bba96555'], [4, 10, '7bba966555'], [5, 11, '7a9a96555'], [6, 10, '6666676553'], [7, 11, '3'.repeat(9)]]
const SOUTH = [[1, 1, 'bb33333798'], [2, 0, 'bbbba957883'], [3, 1, 'bbbba75785'], [4, 0, '9bbba955773'], [5, 1, '9b99a75555'], [6, 0, '37777755553'], [7, 1, '3'.repeat(10)]]

/** Every unit: { id, poly: [[X, Y] …], floors, run }. `run`: the direction of its block: 0 along the Y axis, -45 where it turns off to the east on its way south. `core`: it carries the head of a staircase. `open`: how many floors are left out at the bottom. `of`: it is half of a square, and this is the middle of that. */
export function units() {
  const all = []
  const add = (g, id, poly, floors, run, more) => all.push({ id, poly: poly.map(([i, j]) => [g[0] + i - 1, g[1] + j]), floors, run, core: false, open: 0, ...more })
  const unit = (g, tag, i, j, floors, run, more) => add(g, tag + i + ',' + j, [[i, j - 1], [i + 1, j], [i, j + 1], [i - 1, j]], floors, run, more)
  const rows = (g, tag, list, more) => list.forEach(([i, j0, s]) => [...s].forEach((d, k) => { const j = j0 + k * 2; unit(g, tag, i, j, parseInt(d, 16), 0, more(i, j)) }))
  const at = (...list) => (i, j) => list.includes(i + ',' + j)

  const westCore = at('7,13', '6,14', '7,23', '6,24', '7,37', '6,38')
  rows(W, 'W', WEST, (i, j) => ({ core: westCore(i, j), open: j >= 23 && j <= 25 ? 1 : 0 })) // a way through on the ground floor
  const northCore = at('1,11', '3,25', '3,27')
  rows(N, 'N', NORTH, (i, j) => ({ core: northCore(i, j), open: at('2,8', '2,10', '1,11')(i, j) ? 2 : 0, run: i - j >= -13 && i + j <= 12 ? -45 : 0 }))
  rows(S, 'S', SOUTH, (i, j) => ({ core: at('3,1', '3,3')(i, j) }))

  // The north end: the block turns by 45 degrees, and its units with it, so that they stand square to the map again. Then the neck that joins the two.
  for (const [k, l] of [[2, 0], [1, 1], [2, 1], [3, 1], [0, 2], [1, 2], [2, 2], [3, 2], [4, 2], [1, 3], [2, 3], [3, 3], [4, 3], [2, 4], [3, 4], [4, 4]]) { const a = 2 * k - 9, c = 2 * l; add(N, `P${k},${l}`, [[a, c], [a + 2, c], [a + 2, c + 2], [a, c + 2]], 10, -45) }
  add(N, 'Na', [[1, 6], [2, 7], [1, 8]], 10, -45); add(N, 'Nb', [[1, 8], [2, 9], [1, 10]], 10, -45)
  add(N, 'Nc', [[-1, 10], [1, 10], [0, 11]], 10, -45); add(N, 'Nd', [[-3, 10], [-1, 10], [-2, 11]], 10, -45, { open: 2 })
  unit(N, 'N', -1, 11, 10, -45, { open: 2 }); unit(N, 'N', 0, 12, 10, -45, { core: true })
  // Where the staircases of the east block are, its side to the court is cut straight. Between them the bridge, with the entrance under it.
  add(N, 'Ne', [[0, 25], [1, 26], [0, 27]], 5, 0); add(S, 'Sa', [[0, 1], [1, 2], [0, 3]], 11, 0)
  for (const i of [3, 5]) {
    add(N, 'Nf' + i, [[i, 28], [i + 1, 29], [i - 1, 29]], 5, 0); add(S, 'Sb' + i, [[i - 1, -1], [i + 1, -1], [i, 0]], 9, 0)
    all.push({ id: 'B' + i, poly: [[N[0] + i - 2, N[1] + 29], [N[0] + i, N[1] + 29], [N[0] + i, S[1] - 1], [N[0] + i - 2, S[1] - 1]], floors: 7, run: 0, core: false, open: 2 })
  }
  // The south end: squares again, cut along the diagonal where the top storeys bend.
  const sq = (k, l) => { const a = 2 * k - 14, c = 7 + 2 * l; return [[a, c], [a + 2, c], [a + 2, c + 2], [a, c + 2]] }
  for (const [k, l, f] of [[2, 0, 7], [1, 1, 5], [3, 1, 5], [0, 2, 7], [1, 2, 7], [2, 2, 9], [4, 2, 5], [1, 3, 5], [3, 3, 9], [2, 4, 5], [4, 4, 9], [5, 4, 9], [6, 4, 9], [3, 5, 5], [5, 5, 9], [6, 5, 9]]) add(S, `Q${k},${l}`, sq(k, l), f, -45, { core: l === 5 && k > 4 })
  for (const [k, l, low, high] of [[2, 1, 9, 7], [3, 2, 9, 7], [4, 3, 9, 7], [2, 3, 7, 9], [3, 4, 7, 9], [4, 5, 8, 9]]) { const [a, b, c, d] = sq(k, l), half = { of: [S[0] + a[0], S[1] + a[1] + 1] }; add(S, `Q${k},${l}a`, [a, c, d], low, -45, half); add(S, `Q${k},${l}b`, [a, b, c], high, -45, half) }
  add(S, 'Sc', [[-4, 13], [-3, 13], [-3, 14], [-2, 14], [-2, 15], [-4, 15]], 7, -45); add(S, 'Sd', [[-2, 14], [-1, 14], [0, 15], [-2, 15]], 9, -45)
  add(S, 'Se', [[-6, 19], [-4, 19], [-3, 20], [-4, 21], [-5, 20], [-6, 20]], 5, -45); add(S, 'Sf', [[-4, 19], [-2, 19], [-1, 20], [-2, 21], [-3, 20]], 5, -45); add(S, 'Sg', [[-2, 19], [0, 19], [-1, 20]], 7, -45)
  unit(S, 'S', 0, 20, 5, -45); add(S, 'Sh', [[0, 15], [1, 16], [0, 17]], 9, -45); add(S, 'Si', [[0, 17], [1, 18], [0, 19]], 9, -45)
  return all
}
