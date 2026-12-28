// For things that are fetched once and used in several places.

/** Keeps what `make` returns under a key. A failure is not kept, so that it can be asked for again. */
export function keeper() {
  const kept = new Map()
  return (key, make) => {
    if (!kept.has(key)) { const p = make(); kept.set(key, p); p.catch(() => kept.delete(key)) }
    return kept.get(key)
  }
}

/** Tries again when it fails, after `wait` ms and then after three times as long. Usually it was only the network. */
export async function insist(make, tries = 3, wait = 1500) {
  for (let n = 1; ; n++) {
    try { return await make() } catch (err) { if (n === tries) throw err }
    await new Promise(done => setTimeout(done, wait * 3 ** (n - 1)))
  }
}

/** Resolves when the network has come back, or after `ms`. */
export const back = ms => new Promise(done => {
  const on = () => { clearTimeout(t); removeEventListener('online', on); done() }, t = setTimeout(on, ms)
  addEventListener('online', on)
})

/** For what has not come even after `insist`, and may come late: it is asked for again when the network is back, or after 20, 40, 60 … seconds. Gives nothing if it never comes. */
export async function later(make, rounds = 5) {
  for (let n = 1; n <= rounds; n++) {
    await back(20000 * n)
    try { return await make() } catch { /* the next round */ }
  }
}

/** A file that is not a model or a picture. An error page of the server counts as a failure. */
export const file = url => insist(async () => {
  const r = await fetch(url)
  if (!r.ok) throw new Error(`${r.status} ${url}`)
  return r
})
