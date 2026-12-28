import { model } from '../gl/engine.js'
import { buildKeycap } from '../gl/keycap.js'
import { exhibit } from '../lib/exhibit.js'
import { out } from '../lib/html.js'
import { tech } from './blocks.js'
import { createDiagram } from './diagram.js'
import './keycap.css'

export default {
  html: () => exhibit('keycap', 'KEYCAP', { links: out('https://www.meshy.ai/creative-lab/keycap', 'open'), nav: 'light', a: [0.12, 0.58], b: [0.7, 2] }) + tech('keycap'),
  stages: { keycap: buildKeycap },
  warm: () => Promise.all([model('keys/golden'), model('keys/near')]),
  mount: (el, site, view) => createDiagram(el, view),
}
