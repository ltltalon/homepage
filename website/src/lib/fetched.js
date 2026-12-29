// A file that is fetched before anybody asks for it; whoever does then is handed what is here: `take` in keep.js. A <link rel="preload"> would not do: Safari fetches the file a second time.

/** What it gives: { part, blob }: how much of it is here, 0–1, and a promise of all of it. */
export function fetched(url) {
  const f = { part: 0 }
  f.blob = (async () => {
    const r = await fetch(url), size = (+r.headers.get('content-length') || 1e6) * (r.headers.get('content-encoding') ? 1.2 : 1), body = r.body.getReader(), list = [] // that is its length on the way; a model unpacks to a fifth more
    if (!r.ok) throw new Error(`${r.status} ${url}`)
    for (let n = 0; ;) { const { done, value } = await body.read(); if (done) break; list.push(value); f.part = Math.min(1, (n += value.length) / size) }
    return new Blob(list, { type: r.headers.get('content-type') ?? '' })
  })()
  f.blob.catch(() => {}) // perhaps nobody is listening yet
  return f
}
