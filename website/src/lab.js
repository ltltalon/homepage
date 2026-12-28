// A bench for building one part at a time; not part of the site.
//   /lab.html?part=desk&only=relief,rushmore&stop=relief   the desk with only these pieces loaded, at this stop
//   /lab.html?part=hall&only=in-water&stop=hall-in-water   the exhibition with only this room filled
//   /lab.html?part=arch                                    the drawings alone (also: about)
//   /lab.html?part=desk&only=relief#/relief                a project page on top
import { frame } from './lib/frame.js'
import { start } from './site.js'

const q = new URLSearchParams(location.search), names = (q.get('part') ?? 'desk').split(',')
const load = { desk: () => import('./desk/index.js'), hall: () => import('./hall/index.js'), arch: () => import('./arch/index.js'), about: () => import('./about/index.js') }
const print = { desk: () => import('./desk/page.js').then(m => m.deskPage()), work: () => import('./work/page.js').then(m => m.workPage()), hall: () => import('./hall/page.js').then(m => m.hallPage()), arch: () => import('./arch/page.js').then(m => m.archPage()), about: () => import('./about/page.js').then(m => m.aboutPage()), end: () => import('./desk/page.js').then(m => m.endPage()) }

document.body.insertAdjacentHTML('afterbegin', frame((await Promise.all(names.map(n => print[n]()))).join('')))
const parts = Object.fromEntries(await Promise.all(names.filter(n => load[n]).map(async n => [n, await load[n]()])))
const site = window.__site = start(parts, { only: q.get('only')?.split(',') })
if (q.get('stop')) site.steps.go(q.get('stop'), { instant: true })
