// How the project pages come and go. Every movement is a picture of one number, 0 where it begins and 1 where it leads;
// the shell lets the number run, and turns it back when somebody wants to (shell.js). `place(u)` draws it, `drop()` clears everything away.
import { clamp, ease, lerp, span } from '../gl/engine.js'
import { setWord } from '../ui/word.js'
import { createEntry } from './entry.js'

const CAP = 0.711 // height of a capital, in em
const BAR = 34 // the line in the top bar that decides about its ink, as in ui/bar.js

export const px = v => v.toFixed(2) + 'px'
export const shift = (el, y, x = 0) => { el.style.transform = `translate3d(${px(x)}, ${px(y)}, 0)` }
const capOf = el => parseFloat(getComputedStyle(el).fontSize) * CAP
const box = el => el.getBoundingClientRect()
const add = (layer, name, tag = 'div') => { const el = document.createElement(tag); el.className = name; layer.append(el); return el }

/** Whether a page shows its first screen, with the thing in its place and the word at full height. */
export const atHead = (leaf, { vh }) => {
  const s = leaf.el.querySelector('.ex'), r = s && box(s)
  return !!s && r.top <= 0.5 && r.top > -0.06 * Math.max(1, r.height - vh)
}
/** Whether the way to `next` is in sight on a page. */
export const atFoot = (leaf, next, { vh }) => { const a = leaf.el.querySelector('.sub-next, .dt-next'); return !!a && a.hash === '#/' + next && box(a).top < vh - 40 }

/* ---------- from page to page ---------- */

/** What a page has painted behind the top bar becomes a part of the page for the time being. */
function strip(bar, page) {
  page.bar()
  const el = add(page.el, 'mv-strip')
  el.style.background = bar.dataset.back; el.style.top = px(page.y)
  return el
}

/**
 * On to the next project. The name this page ends with is the one the next begins with: the ground it stands on is drawn up over the page, the word goes with it, growing,
 * and changes its ink at a line across the screen, where the two overlap by a pixel, or the ground would shine through. The thing itself comes up behind it.
 */
export function createSheet({ a, b, layer, bar, size }) {
  const { vw, vh, gut } = size, width = vw - gut * 2
  const link = a.el.querySelector('.sub-next'), foot = link.querySelector('.fit'), stage = b.el.querySelector('.ex'), head = stage.querySelector('.word'), caps = [...b.el.querySelectorAll('.ex .cap > *')]
  const from = box(link).top, low = box(caps[0].parentElement)
  const band = strip(bar, a), ground = add(layer, 'mv-ground'), label = link.firstElementChild.cloneNode(true)
  ground.style.background = getComputedStyle(stage).backgroundColor; ground.style.color = getComputedStyle(link).color
  label.style.cssText = `position:absolute;left:${px(gut)};top:${px(box(link.firstElementChild).top - from)}`; ground.append(label)
  const words = [foot, head].map(el => {
    const w = add(layer, 'fit mv-word', 'span')
    w.lang = 'en'; w.textContent = w.dataset.word = el.dataset.word; w.style.color = getComputedStyle(el).color; w.style.left = px(gut)
    return w
  })
  const at = [box(foot).top, box(head).top], tall = [capOf(foot), capOf(head)], line = Math.round(Math.max(vh * 0.55, at[1] + tall[1] + 4))
  stage.style.transition = 'none'; b.el.classList.add('is-coming') // from here on it is only the thing and the caption; one stage fades when its colour changes
  let under = null
  return {
    time: 1,
    place(u) {
      const edge = from * (1 - u), top = lerp(...at, u), cap = lerp(...tall, u), cut = Math.round(clamp(line - top, 0, cap * 1.2))
      shift(a.el, -0.35 * from * u); shift(band, 0.35 * from * u); shift(ground, edge)
      label.style.opacity = clamp(1 - u * 5)
      for (const w of words) { setWord(w, width, cap); w.style.top = px(top) }
      words[0].style.clipPath = `inset(${cut - 1}px -9vw -9vh)`; words[1].style.clipPath = `inset(-9vh -9vw calc(100% - ${cut}px))`
      const out = (1 - clamp((u - 0.5) / 0.5)) * (vh - low.top)
      for (const c of caps) shift(c, out)
      b.entry?.to(clamp(1 - u * 1.12)) // it hangs on a spring, and would come in late
      const now = edge < BAR ? b : a
      if (now !== under) (under = now).bar()
    },
    drop() {
      band.remove(); layer.textContent = ''; b.el.classList.remove('is-coming')
      void getComputedStyle(stage).backgroundColor; stage.style.transition = ''
      for (const c of caps) c.style.transform = ''
      a.el.style.transform = ''
    },
  }
}

/**
 * Any other two pages: the later one lies on top, and comes up over the earlier one, or goes down again and gives way to it. `roll`: the earlier one ends with the way to the later.
 * There both stand on the same ground, and no edge would be seen between them: they are one long strip, and move as one.
 */
export function createSlide({ a, b, bar, size, roll }) {
  const { vh } = size, along = (roll ? 1 : 0.25) * vh, [bandB, bandA] = [b, a].map(p => strip(bar, p))
  if (!b.off) b.el.style.clipPath = `inset(${b.y}px 0 0)` // what is further up on it stays out of the picture
  let under = null
  return {
    time: 0.8,
    place(u) {
      const edge = vh * (1 - u)
      shift(a.el, -along * u); shift(b.el, edge)
      if (!roll) shift(bandA, along * u)
      const now = edge < BAR ? b : a
      if (roll || now !== under) (under = now).bar()
    },
    drop() { bandB.remove(); bandA.remove(); a.el.style.transform = b.el.style.transform = b.el.style.clipPath = '' },
  }
}

/* ---------- out of the home page, and back ---------- */

/** The words of a text one by one, with their places on the screen and the line they are in. In Chinese every sign by itself, as a line can break anywhere. */
function words(el) {
  const list = [], walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), range = document.createRange()
  for (let n; (n = walk.nextNode());) {
    const css = getComputedStyle(n.parentElement)
    for (const m of n.data.matchAll(/[\u3000-\u9fff\uff00-\uffef]|[^\s\u3000-\u9fff\uff00-\uffef]+/g)) {
      range.setStart(n, m.index); range.setEnd(n, m.index + m[0].length)
      const r = range.getBoundingClientRect(), last = list.at(-1)
      if (r.width) list.push({ text: m[0], x: r.left, y: r.top, h: r.height, line: last ? last.line + (r.top > last.y + last.h * 0.6) : 0, css })
    }
  }
  return list
}

/** The window a page is seen through while it grows: from a card to the whole screen. */
const window_ = (r, { vw, vh }, round) => k => {
  const o = 1 - k, w = { top: r.top * o, right: (vw - r.right) * o, bottom: (vh - r.bottom) * o, left: r.left * o }
  return { ...w, wide: vw - w.left - w.right, css: `inset(${px(w.top)} ${px(w.right)} ${px(w.bottom)} ${px(w.left)} round ${px(round * o)})` }
}
/** `card`: what it grows out of. */
export const opened = (card, size) => window_(box(card), size, parseFloat(getComputedStyle(card).borderTopLeftRadius) || 0)

/**
 * The text of a card goes over into the page, word by word. `pairs`: [on the card, on the page]. What the page goes on with after the same words, stays where it is;
 * and what only one of the two has makes way for the other.
 */
export function createWords(pairs, layer) {
  const going = [], changing = [], hidden = []
  for (const [from, to] of pairs) {
    if (!from) continue
    const a = words(from), b = to ? words(to) : [], same = a.length > 0 && a.every((w, i) => w.text === b[i]?.text)
    if (!same) {
      const r = box(from), copy = from.cloneNode(true), css = getComputedStyle(from)
      copy.style.cssText += `;position:absolute;margin:0;left:${px(r.left)};top:${px(r.top)};width:${px(r.width + 1)};font:${css.font};letter-spacing:${css.letterSpacing};color:${css.color};pointer-events:none`
      layer.append(copy); changing.push({ copy, to }); continue
    }
    const rest = b[a.length], [p, q] = [a[0], b[0]]
    hidden.push(to); to.style.clipPath = `inset(${rest ? px(rest.y - box(to).top) : '100%'} -9px -9px)`
    a.forEach((w, i) => {
      const el = add(layer, 'mv-text', 'span'), t = b[i]
      el.textContent = w.text
      el.style.cssText = `font:${w.css.font};letter-spacing:${w.css.letterSpacing};color:${w.css.color};line-height:${px(w.h)}`
      going.push({ el, p, q, from: [w.x - p.x, w.y - p.y], to: [t.x - q.x, t.y - q.y], up: Math.sign(w.line - t.line), grown: t.h / w.h })
    })
  }
  const coming = pairs.map(([, to]) => to).filter(Boolean)
  return {
    /** `dx`, `dy`: how far that which has no place in the page is taken along. */
    place(k, dx = 0, dy = 0) {
      const early = ease(clamp(k / 0.6)), late = ease(clamp((k - 0.4) / 0.6))
      for (const { el, p, q, from, to, up, grown } of going) { // a word that changes to another line goes along its own first, or it would run through the others
        const x = lerp(p.x, q.x, k) + lerp(from[0], to[0], up > 0 ? early : up ? late : k), y = lerp(p.y, q.y, k) + lerp(from[1], to[1], up > 0 ? late : up ? early : k)
        el.style.transform = `translate(${px(x)},${px(y)})${Math.abs(grown - 1) > 0.01 ? ` scale(${lerp(1, grown, k).toFixed(4)})` : ''}`
      }
      for (const { copy } of changing) { copy.style.opacity = clamp(1 - k * 5); shift(copy, dy, dx) }
      for (const el of coming) el.style.opacity = clamp(k * 5 - 1)
    },
    drop() {
      for (const { el } of going) el.remove()
      for (const { copy } of changing) copy.remove()
      for (const el of coming) el.style.opacity = ''
      for (const el of hidden) el.style.clipPath = ''
    },
  }
}

/**
 * A page grows out of the card of its project. The card gets as wide and tall as the screen; its text goes over into the caption of the page;
 * the giant word is let down from the upper edge and grows with the width; and the thing comes up from below.
 */
export function createGrow({ box: dialog, leaf, layer, size, card }) {
  const { vw, gut } = size, view = opened(card, size), stage = leaf.el.querySelector('.ex'), word = stage.querySelector('.word'), cap = stage.querySelector('.cap'), right = cap.querySelector('.cap-r')
  const paper = leaf.first ? document.createElement('div') : layer // the words are printed on the page: the thing passes in front of them
  if (leaf.first) { paper.className = 'mv-paper'; leaf.first.canvas.before(paper) }
  const text = createWords([[card.querySelector('h2, h3'), cap.querySelector('h2')], [card.querySelector('p'), cap.querySelector('.cap-l p')], [card.querySelector('.card-go')]], paper)
  const pad = parseFloat(getComputedStyle(card).paddingLeft), top = box(word).top, tall = capOf(word), far = size.vh - box(cap).top
  return {
    time: 0.85,
    place(k) {
      const w = view(k), side = lerp(pad, gut, k), high = setWord(word, w.wide - side * 2, tall * lerp(0.42, 1, k)) * CAP
      dialog.style.clipPath = w.css
      shift(word, w.top + lerp(-high - 12, top, ease(clamp(k * 1.15))) - top, w.left + side - gut)
      text.place(k)
      if (right) shift(right, (1 - span(k, 0.5, 1)) * far)
      leaf.entry?.to(1 - k)
    },
    drop() {
      text.drop(); dialog.style.clipPath = word.style.transform = ''
      if (paper !== layer) paper.remove()
      if (right) right.style.transform = ''
      setWord(word, vw - gut * 2, tall)
    },
  }
}

/** Whether a screen of the overview (work/) shows just what the page begins with, so that one can take the place of the other. `home`: its stage. A page that opens may still be without its picture, but not one that closes. */
export const alike = (leaf, home, size, opens) => !!home.view?.camera?.view && !home.asleep && !!leaf.first && (opens || !!leaf.first.view?.camera?.view) && atHead(leaf, size) && [home, leaf.first].every(({ state: { drag } }) => !drag.x && !drag.y)

/**
 * Out of the overview nobody goes anywhere: its screen looks like the first one of the page. The top bar gives way to that of the page, what stands at the right makes way for its links,
 * and in the end the page is there instead. `home`: the stage of that screen; `dive` in work/index.js takes it to the first picture of the page. `opens`: which way it begins.
 */
export function createStay({ box: dialog, leaf, bar, size, card, home, opens }) {
  const nav = document.querySelector('.nav'), right = leaf.el.querySelector('.ex .cap-r'), far = Math.max(...[card, right].map(el => size.vh - box(el).top)) + 8
  const left = card.parentElement.querySelector('.cap-l'), step = box(leaf.el.querySelector('.ex .cap-l')).top - box(left).top // on a phone it stands above the other one, which is not as tall there
  /** The thing on stage `a` begins where the one on stage `b` was, which may be a little lower, or smaller. */
  const as = (a, b) => { const [p, q] = [a, b].map(s => s.view.camera); return [p.view.offsetY - q.view.offsetY, p.position.length() / q.position.length()] }
  if (!opens) createEntry(home).nudge(...as(home, leaf.first))
  leaf.entry.set(0); leaf.el.classList.add('is-bare')
  return {
    time: 0.6,
    /** At the end it waits, until the thing on the home page has come to rest and the page is all there. Nobody sees that. */
    ready: late => leaf.ready && late > 0.7,
    place(k) {
      const out = ease(clamp(k / 0.55)), come = ease(clamp((k - 0.4) / 0.6))
      shift(nav, -60 * out); shift(bar, -60 * (1 - come))
      shift(card, far * out); shift(right, far * (1 - come)); shift(left, step * ease(k))
    },
    drop(there) {
      leaf.el.classList.remove('is-bare')
      for (const el of [nav, bar, card, right, left]) el.style.transform = ''
      if (there && leaf.ready && !leaf.first.failed) leaf.entry.nudge(...as(leaf.first, home)); else if (there) leaf.entry.set(1)
    },
  }
}

/** Where the card and the page have nothing in common to look at, because the page is read further down: the card itself makes way, downwards, or comes back up in front of everything. */
export function createCover({ box: dialog, layer, size, card }) {
  const r = box(card), view = opened(card, size), copy = card.cloneNode(true), css = getComputedStyle(card)
  let ground = card
  while (ground && /^(transparent|rgba\(.*, 0\))$/.test(getComputedStyle(ground).backgroundColor)) ground = ground.parentElement
  for (const el of [copy, ...copy.querySelectorAll('[id]')]) el.removeAttribute('id')
  copy.style.cssText += `;position:absolute;left:${px(r.left)};top:${px(r.top)};width:${px(r.width)};height:${px(r.height)};margin:0;opacity:1;translate:none;transform:none;transition:none;border-radius:0;font-size:${css.fontSize};color:${css.color};background:${ground ? getComputedStyle(ground).backgroundColor : 'var(--bg)'}`
  layer.append(copy)
  return {
    time: 0.8,
    place(k) {
      dialog.style.clipPath = view(k).css
      shift(copy, clamp(k / 0.7) * (dialog.clientHeight - r.top + 10))
    },
    drop() { layer.textContent = ''; dialog.style.clipPath = '' },
  }
}

/** With nothing to grow out of, a page is drawn up over the edge of the screen like a sheet. `screen`: one of the overview; it stands on the same ground, and makes way as it would for the next one. */
export function createLift({ box: dialog, leaf, bar, screen }) {
  const high = dialog.clientHeight, nav = document.querySelector('.nav')
  return {
    time: 0.8,
    place(k) {
      const edge = high * (1 - k)
      dialog.style.clipPath = `inset(${px(edge)} 0 0)`
      shift(leaf.el, edge); shift(bar, edge)
      if (screen) { shift(screen, edge - high); shift(nav, -60 * ease(clamp(k / 0.5))) }
      leaf.entry?.to(1 - k)
    },
    drop() {
      dialog.style.clipPath = leaf.el.style.transform = bar.style.transform = ''
      if (screen) screen.style.transform = nav.style.transform = ''
    },
  }
}
