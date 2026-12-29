// For things that are fetched once and used in several places.
import { fetched } from './fetched.js'

/** Keeps what `make` returns under a key. A failure is not kept, so that it can be asked for again. */
export function keeper() {
  const kept = new Map()
  return (key, make) => {
    if (!kept.has(key)) { const p = make(); kept.set(key, p); p.catch(() => kept.delete(key)) }
    return kept.get(key)
  }
}

export const pause = ms => new Promise(done => setTimeout(done, ms))

/** Tries again when it fails, after `wait` ms and then after three times as long. Usually it was only the network. */
export async function insist(make, tries = 3, wait = 1500) {
  for (let n = 1; ; n++) {
    try { return await make() } catch (err) { if (n === tries) throw err }
    await pause(wait * 3 ** (n - 1))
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

/** What has been fetched ahead, by its path in public/, or null once somebody has taken it. The first of it is on its way before this program is here: opening/early.js. */
const store = self.opening?.files ?? {}
/** Has a file fetched, so that whoever asks for it later has it at once. That costs the page nothing but the line. */
export const ahead = path => insist(() => { const f = store[path] = fetched(import.meta.env.BASE_URL + path); return f.blob }).catch(() => { store[path] = null })
/** Whether somebody has had a file fetched ahead, or has loaded it, already. */
export const asked = path => path in store
/** Loads a file, a path in public/, with `load(address)`: from what has been fetched ahead, or from the server. `came`: hears how much of it is here, 0–1. */
export async function take(path, load, came) {
  const f = store[path]; store[path] = null
  if (f) {
    const t = came && setInterval(() => came(f.part), 60), blob = await f.blob.catch(() => {}), url = blob && URL.createObjectURL(blob); clearInterval(t)
    if (url) try { return await load(url) } catch { /* then from the server */ } finally { URL.revokeObjectURL(url) }
  }
  return insist(() => load(import.meta.env.BASE_URL + path))
}

/** A file that is not a model or a picture. An error page of the server counts as a failure. */
export const file = url => insist(async () => {
  const r = await fetch(url)
  if (!r.ok) throw new Error(`${r.status} ${url}`)
  return r
})
