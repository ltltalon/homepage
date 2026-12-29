// What is needed further down the page sets out before the visitor gets there. A stage is made ready while the page stands still, and whoever goes on quickly leaves no time for that; but until then the line has nothing to do.
import { ahead, asked, pause } from './keep.js'
import { small } from './small.js'

/** The files without which there is nothing to be seen at a stop, in the order of the page, as paths in public/models/. What only gets finer there is not among them. */
const WAY = Object.entries({
  'work-rushmore': ['rushmore.glb'],
  'work-viewer': ['robot.glb'],
  'work-keycap': ['keys/golden.glb', 'keys/near.glb'],
  'work-keychain': ['keychain-leather.glb', 'keychain-rocky.glb', 'keychain-collie.glb'],
  arch: ['hall/building-light.webp', 'hall/building-lamps.webp', 'hall/boards.webp'],
  'hall-sandbox': ['hall/sandbox-far.glb', 'hall/sandbox-far.webp', 'host.glb'],
  'hall-sihui-tracks': ['hall/sihui-tracks-far.glb', 'hall/sihui-tracks-far.webp'],
  'hall-meet-me-in-the-middle': ['hall/meet-me-in-the-middle-far.glb', 'hall/meet-me-in-the-middle-far.webp'],
  'hall-crack-trees-and-komorebi': ['hall/crack-trees-and-komorebi-far.glb'],
  'hall-in-water': ['hall/in-water-far.glb'],
  'hall-academy-of-arts-and-design': ['hall/academy-of-arts-and-design-far.glb'],
  'hall-courtyard-community-center': ['hall/courtyard-community-center-far.glb'],
}).flatMap(([stop, files]) => files.map(file => [stop, small('models/' + file)]))

/** Has them fetched two at a time, beginning with what is needed next. What the visitor has passed is left out, and so is what has been asked for by then. While a project page lies over all this, the line is its own. */
export async function onward({ steps, sub }) {
  const at = id => steps.stops.findIndex(s => s.id === id), next = () => WAY.find(([stop, path]) => at(stop) >= Math.max(0, at(steps.at)) && !asked(path))?.[1]
  const one = async () => { for (;;) { while (sub.isOpen) await pause(400); const path = next(); if (!path) return; await ahead(path) } }
  await Promise.all([one(), one()])
}
