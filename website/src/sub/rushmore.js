import { model } from '../gl/engine.js'
import { buildRushmore } from '../gl/rushmore.js'
import { exhibit } from '../lib/exhibit.js'
import { out } from '../lib/html.js'
import { tech } from './blocks.js'
import { createDiagram } from './diagram.js'
import './rushmore.css'

export default {
  html: () => exhibit('rushmore', 'RUSHMORE', { links: out('https://www.meshy.ai/templates', 'open'), a: [0.08, 0.6] }) + tech('rushmore'),
  stages: { rushmore: buildRushmore },
  warm: () => model('rushmore'),
  mount: (el, site, view) => createDiagram(el, view),
}
