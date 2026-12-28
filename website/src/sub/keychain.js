import { buildKeychain, warmKeychain } from '../gl/keychain.js'
import { exhibit } from '../lib/exhibit.js'
import { out } from '../lib/html.js'
import { tech } from './blocks.js'
import { createDiagram } from './diagram.js'
import './keychain.css'

export default {
  html: () => exhibit('keychain', 'KEYCHAIN', {
    links: out('https://www.pockella.com/products/custom-3d-pet-cutout-keychain', 'keychain.shop') + out('https://www.meshy.ai/creative-lab/pet-cutout-keychain', 'open'),
    a: [0.06, 0.5], b: [0.52, 2],
  }) + tech('keychain'),
  stages: { keychain: buildKeychain },
  warm: warmKeychain,
  mount: (el, site, view) => createDiagram(el, view),
}
