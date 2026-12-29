// What is written on the monitor: file names, a short program, and what came of it. Drawn on a canvas, and only again when it changes.
import { get } from '../../content/index.js'
import frame from './frame.js?raw'
import matcap from './matcap.glsl?raw'
import mips from './mips.js?raw'
import tangents from './tangents.js?raw'

export const W = 2048, H = 1152
/** The four problems, in the order of the tabs. The programs are the ones that run behind the picture next to them. */
export const FILES = [
  { id: 'tangents', name: 'tangents.js', code: tangents },
  { id: 'mips', name: 'mips.js', code: mips },
  { id: 'frame', name: 'frame.js', code: frame },
  { id: 'matcap', name: 'matcap.glsl', code: matcap },
]
export const INK = { back: '#0c2019', line: '#24473a', text: '#cdeadb', soft: '#7fb199', mint: '#9fd0b4', word: '#ffffff', string: '#f5c65a', number: '#ff9f7c', bad: '#ff7a52' }

const MONO = 'ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace'
const TEXT = '"RF Text", "Noto Sans SC Variable", "PingFang SC", "Microsoft YaHei", sans-serif'
const BIG = '"RF Display", "Noto Sans SC Variable", "PingFang SC", sans-serif'
export const font = (kind, size, weight = 600) => `${weight} ${size}px ${kind === 'mono' ? MONO : kind === 'big' ? BIG : TEXT}`

/** Where things are, in pixels of the canvas. On a phone the monitor is as wide as a hand: no program there, and everything else larger. */
export const LAYOUT = {
  full: { tabs: 84, tab: 31, pic: [780, 84, W, H], bar: 236, mark: 28, tag: 34, code: [40, 126, 704], size: 27, big: [40, 704, 128], line: 34 },
  small: { tabs: 136, tab: 60, pic: [0, 136, W, H], bar: 356, mark: 60, tag: 66, code: null, big: [56, 660, 176] },
}
/** Left and right edge of each tab. */
export function tabs(l) {
  if (!l.code) return FILES.map((_, i) => [(i * W) / 4, ((i + 1) * W) / 4])
  return FILES.map((_, i) => [i * 300 + 16, (i + 1) * 300 + 16])
}

const TOKEN = /(\/\/.*)|('[^']*')|\b(const|let|for|of|if|return|await|async|export|function|uniform|varying|void|new|true|false|null)\b|\b(\d[\d.e-]*)\b/g
/** A line of a program in pieces: [text, kind], where the kind is a note, a string, a word of the language, a number, or nothing. */
export function pieces(line) {
  const list = []
  let at = 0
  for (const m of line.matchAll(TOKEN)) {
    if (m.index > at) list.push([line.slice(at, m.index), ''])
    list.push([m[0], m[1] ? 'note' : m[2] ? 'string' : m[3] ? 'word' : 'number'])
    at = m.index + m[0].length
  }
  if (at < line.length) list.push([line.slice(at), ''])
  return list
}
const SHADE = { '': INK.text, note: INK.soft, string: INK.string, word: INK.word, number: INK.number }
function program(g, code, x, y, size) {
  const step = size * 1.58
  g.textBaseline = 'alphabetic'
  code.trimEnd().split('\n').forEach((line, i) => {
    let px = x
    for (const [s, kind] of pieces(line)) { g.font = font('mono', size, kind === 'word' ? 700 : 500); g.fillStyle = SHADE[kind]; g.fillText(s, px, y + i * step); px += g.measureText(s).width }
  })
}
/** One line of giant type, as large as the room allows. Returns its height. */
function giant(g, text, x, base, room, size, color) {
  let s = size
  for (g.font = font('big', s, 1000); g.measureText(text).width > room && s > 20; g.font = font('big', s, 1000)) s *= 0.96
  g.fillStyle = color; g.fillText(text, x, base)
  return s * 0.72
}
/** Breaks a text into lines. Latin words stay whole inside Chinese, and no line starts with a comma or a stop. */
function wrap(g, text, room) {
  const lines = ['']
  for (const part of text.match(/[!-~’]+ ?|\s|./g)) {
    const line = lines.at(-1)
    if (line && g.measureText((line + part).trimEnd()).width > room && !/^[，。、：；]/.test(part)) lines.push(part.trimStart()); else lines[lines.length - 1] += part
  }
  return lines
}

/** `g`: the canvas's context. `now`: which file is open. `lang`: 'zh' | 'en'. */
export function drawPage(g, l, now, lang) {
  const say = path => get('viewer.screen.' + path, lang), { id, code } = FILES[now], [x0, y0, x1, y1] = l.pic
  g.clearRect(0, 0, W, H)
  g.fillStyle = INK.back; g.fillRect(0, 0, W, y0); g.fillRect(0, y0, x0, H - y0)
  // tabs
  g.textBaseline = 'middle'; g.textAlign = 'center'
  tabs(l).forEach(([a, b], i) => {
    const on = i === now
    if (on) { g.fillStyle = INK.mint; g.fillRect(a, l.code ? 14 : 0, b - a, l.tabs - (l.code ? 14 : 0)) }
    g.font = font('mono', l.tab, on ? 700 : 500); g.fillStyle = on ? INK.back : INK.mint
    g.fillText(FILES[i].name, (a + b) / 2, l.tabs / 2 + (l.code ? 8 : 2))
  })
  g.fillStyle = INK.mint; g.fillRect(0, l.tabs - 4, W, 4)
  g.textAlign = 'left'
  if (!l.code) { // beside the robot
    const [x, room, most] = l.big, lines = say(id + '.big').split('|').map(s => s.trim())
    g.textBaseline = 'alphabetic'; g.shadowColor = 'rgba(6, 22, 16, .5)'; g.shadowBlur = 30 * g.getTransform().a // the only thing that does not grow with the canvas
    let size = most; for (g.font = font('big', size, 1000); lines.some(s => g.measureText(s).width > room); g.font = font('big', size, 1000)) size *= 0.96
    const step = size * (lang === 'zh' ? 1.14 : 0.98), middle = (l.tabs + H - l.bar) / 2 + size * 0.36
    g.fillStyle = '#fff'; lines.forEach((s, i) => g.fillText(s, x, middle + (i - (lines.length - 1) / 2) * step)); g.shadowBlur = 0
    return
  }
  const [cx, cy, room] = l.code
  program(g, code, cx, cy + 26, l.size)
  // what came of it
  g.textBaseline = 'alphabetic'; g.font = font('text', l.line, 600)
  const lines = wrap(g, say(id + '.line'), room), low = H - 44 - (lines.length - 1) * l.line * 1.36
  g.fillStyle = INK.text; lines.forEach((s, i) => g.fillText(s, cx, low + i * l.line * 1.36))
  giant(g, say(id + '.big').replace('|', ''), cx - 3, low - l.line * (lang === 'zh' ? 1.85 : 1.5), l.big[1], l.big[2], INK.mint) // Chinese characters reach below the line
}

/** Loads the parts of the fonts that a text needs, so that the canvas does not fall back to another one. */
export const fonts = lang => {
  const all = FILES.map(f => get(`viewer.screen.${f.id}.big`, lang) + get(`viewer.screen.${f.id}.line`, lang)).join('') + get('viewer.screen.before', lang) + get('viewer.screen.now', lang) + '0123456789 sm→.'
  return Promise.all([font('big', 40, 1000), font('text', 40, 600), font('text', 40, 800)].map(f => document.fonts.load(f, all))).catch(() => {})
}
