import { buildRelief } from '../gl/relief.js'
import { heights, picture } from '../gl/slab.js'
import { exhibit } from '../lib/exhibit.js'
import { out } from '../lib/html.js'
import { tech } from './blocks.js'
import { createDiagram } from './diagram.js'
import './relief.css'

export default {
  html: () => exhibit('relief', 'RELIEF', { links: out('https://www.meshy.ai/3d-tools/3d-relief-generator', 'open') }) + tech('relief'),
  stages: { relief: buildRelief },
  warm: () => Promise.all([heights(), picture()]),
  mount: root => createDiagram(root, root),
}
