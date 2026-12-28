// The community centre: how its roof comes off. It is one heavy piece, and it moves the way one would do it by hand: straight up first, then it turns back while it hovers, and at the end it is put down on the south wall.
// It cannot be done with less, for one of the slanted columns stands behind the line it turns about, and would go through it. The other way round it is the same, so that at the end all three columns meet it at the same moment.
import { spring } from '../../desk/craft.js'

const OPEN = 1.466, LIFT = 0.5 // how far it turns, in radians, and how high it hovers while it does
const DOWN = 1.2 //               from here on it comes down

/** `home`: a point of the line it turns about, when it is closed. */
export function lid(home) {
  const up = spring(1.5, 0.75), turn = spring(2, 1)
  let open = false, aim = 0, ajar = 0
  const still = () => up.still && turn.still && aim === (open ? OPEN : 0) && up.x === up.to && turn.x === turn.to
  return {
    get open() { return open }, get closed() { return !open && !turn.x && !up.x },
    /** How far it is on its way, from 0 to 1. */
    get far() { return turn.x / OPEN },
    go(want) { open = want },
    /** A little off its columns, for a greeting or under the pointer, as long as it is closed. */
    ajar(much) { ajar = much },
    jump(want) { open = want; aim = turn.x = turn.to = want ? OPEN : 0; up.x = up.to = 0; up.v = turn.v = 0 },
    put(o) { o.position.set(home.x, home.y + up.x, home.z); o.rotation.x = -turn.x },
    /** Returns whether it has moved. */
    step(dt) {
      if (still() && up.to === (open ? 0 : ajar)) return false
      const free = up.x > LIFT * 0.6, bell = Math.sin(Math.PI * Math.min(1, aim / OPEN)) // slow, fast, slow
      if (open) { if (free || turn.x > 0.2) aim = Math.min(OPEN, aim + dt * (0.32 + 1.15 * bell)) } else if (free || turn.x < DOWN) aim = Math.max(0, aim - dt * (0.36 + 1.3 * bell))
      turn.to = aim
      up.to = open ? LIFT * Math.min(1, Math.max(0, (OPEN - turn.x) / (OPEN - DOWN))) : turn.x > 0.012 ? LIFT : ajar
      turn.step(dt); up.step(dt)
      if (up.x < 0) { up.x = 0; up.v *= -0.22 }
      if (turn.x < 0) { turn.x = 0; turn.v = 0 }
      if (turn.still) { turn.x = turn.to; turn.v = 0 }
      if (up.still) { up.x = up.to; up.v = 0 }
      return true
    },
  }
}
