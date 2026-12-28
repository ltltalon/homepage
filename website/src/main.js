import { start } from './site.js'
import * as about from './about/index.js'
import * as arch from './arch/index.js'
import * as desk from './desk/index.js'
import * as hall from './hall/index.js'

const site = start({ desk, hall, arch, about })
if (import.meta.env.DEV) window.__site = site
