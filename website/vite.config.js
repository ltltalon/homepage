import { defineConfig } from 'vite'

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

// Several people can work on the same folder at once: `LANE=B npm run lab` gives each a server of their own, which never reloads by itself.
const lane = process.env.LANE
const PORTS = { A: 5191, B: 5192, C: 5193, D: 5194, E: 5195, F: 5196, G: 5197, H: 5198 }

export default defineConfig({
  base: './',
  plugins: [prerender],
  cacheDir: lane ? `node_modules/.vite-${lane}` : undefined,
  server: lane ? { port: PORTS[lane], strictPort: true, hmr: false } : {},
  build: { target: 'es2022', chunkSizeWarningLimit: 900 },
})
