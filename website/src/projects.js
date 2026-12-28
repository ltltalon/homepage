// The six 3D projects, in the order the camera visits them. F1–F6 on the desk follow the same order.
// `bg` / `fg` are the project's two colours: its card on the desk, its page, and the wipe between the two.
export const PROJECTS = [
  { id: 'relief', word: 'RELIEF', bg: '#cbd5e1', fg: '#12296a' },
  { id: 'rushmore', word: 'RUSHMORE', bg: '#dcae45', fg: '#0c1a35' },
  { id: 'viewer', word: '20°', bg: '#9fd0b4', fg: '#0f2a20' },
  { id: 'keycap', word: 'KEYCAP', bg: '#3a2013', fg: '#fbe9d2' },
  { id: 'keychain', word: 'KEYCHAIN', bg: '#e9dfcb', fg: '#2b2118' },
  { id: 'graffiti', word: 'GRAFFITI', bg: '#1b6f7a', fg: '#eefcfb' },
]
export const project = id => PROJECTS.find(p => p.id === id)
/** The one after `id`; the last one leads back to the first. */
export const after = id => PROJECTS[(PROJECTS.findIndex(p => p.id === id) + 1) % PROJECTS.length]
