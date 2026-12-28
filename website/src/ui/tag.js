// The label beside the pointer, with the name of what is under it. It stands above the pointer and to its right, and over the head of a small thing it would hide.
// At the edge of the screen it changes sides, and it stays out of the navigation.
export function createTag(section) {
  const tag = section.querySelector('.tag')
  let px = 0, py = 0, up = 0
  function beside() {
    const w = tag.offsetWidth, h = tag.offsetHeight, x = px + 18 + w > innerWidth - 8 ? px - 18 - w : px + 18, over = py - Math.max(18, up + 8) - h, y = over < 60 ? py + 28 : over
    tag.style.transform = `translate(${x}px, ${y - tag.parentElement.getBoundingClientRect().top}px)`
  }
  section.addEventListener('pointermove', e => { px = e.clientX; py = e.clientY; beside() })
  return {
    /** `name`: what it says, or nothing. `head`: how far the thing reaches above the pointer, in px. */
    say(name, head = 0) {
      if (name && (tag.textContent !== name || up !== head)) { tag.textContent = name; up = head; beside() }
      tag.classList.toggle('on', !!name)
    },
  }
}
