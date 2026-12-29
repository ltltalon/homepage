import { build, defineConfig } from 'vite'

// The page is written once in src/page.js and printed into index.html in English, title and description included, so the text is there before any script runs.
const prerender = {
  name: 'prerender',
  transformIndexHtml: {
    order: 'pre',
    async handler(html, { server }) {
      if (!html.includes('<!--page-->')) return html
      // The specifier is put together at run time on purpose: otherwise every edit to a page file would restart the dev server.
      const file = new URL('./src/page.js', import.meta.url).href
      const { page, head } = server ? await server.ssrLoadModule('/src/page.js') : await import(file)
      return html.replace('<!--head-->', () => head('en')).replace('<!--page-->', () => page('en'))
    },
  },
}

/** What draws the opening has to run before anything else has arrived. So it is bundled for itself and stands in the page, right behind the text, together with the Chinese words of the first screen. */
const opening = {
  name: 'opening',
  transformIndexHtml: {
    order: 'post',
    async handler(html, { server, bundle }) {
      if (!html.includes('class="desk-word"')) return html
      const { get } = server ? await server.ssrLoadModule('/src/content/index.js') : await import(new URL('./src/content/index.js', import.meta.url).href)
      const top = html.slice(html.indexOf('<header'), html.indexOf('<article')), ZH = JSON.stringify(Object.fromEntries([...top.matchAll(/data-t="([^"]+)"/g)].map(([, key]) => [key, get(key, 'zh')])))
      const [{ output: [{ code }] }] = await build({ configFile: false, logLevel: 'warn', root: import.meta.dirname, publicDir: false, define: { ZH, PIECES: JSON.stringify(server ? [] : pieces(bundle)) }, build: { write: false, target: 'es2022', minify: true, lib: { entry: 'src/opening/early.js', formats: ['iife'], name: 'early' } } })
      if (server) html = html.replace('</head>', ['base', 'desk', 'opening'].map(f => `  <link rel="stylesheet" href="/src/styles/${f}.css">\n`).join('') + '</head>') // while developing, the styles come with the modules, and that is too late for this
      return html.replace('</body>', () => `<script>${code.replace(/<(?=\/script|!--)/gi, '\\x3C')}</script>\n</body>`)
    },
  },
}
/** The files that the things in the room are built by, each with what it needs itself. */
function pieces(bundle) {
  const list = new Set(), take = c => { if (!c || c.isEntry || list.has(c.fileName)) return; list.add(c.fileName); c.imports.forEach(f => take(bundle[f])) }
  Object.values(bundle).filter(c => c.isDynamicEntry && /\/src\/desk\/props\//.test(c.facadeModuleId)).forEach(take)
  return [...list].map(f => './' + f)
}

// Several people can work on the same folder at once: `LANE=B npm run lab` gives each a server of their own, which never reloads by itself.
const lane = process.env.LANE
const PORTS = { A: 5191, B: 5192, C: 5193, D: 5194, E: 5195, F: 5196, G: 5197, H: 5198 }

export default defineConfig({
  base: './',
  plugins: [prerender, opening],
  cacheDir: lane ? `node_modules/.vite-${lane}` : undefined,
  server: lane ? { port: PORTS[lane], strictPort: true, hmr: false } : {},
  build: { target: 'es2022', chunkSizeWarningLimit: 900 },
})
