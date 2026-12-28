// Who Talon is, as behaviour: the photo drifts a little, the giant lines fit the width.
import { fitAll } from '../ui/type.js'

export function createAbout() {
  const root = document.querySelector('.about'), photo = root.querySelector('.ab-photo')
  let top = 0, vh = 1
  return {
    measure(size) { vh = size.vh; fitAll(root, size); top = root.getBoundingClientRect().top + scrollY },
    stops: () => [{ id: 'about', y: top, time: 1.1 }],
    frame(y) { if (y + vh > top && y < top + vh) photo.style.setProperty('--s', ((y - top) / vh).toFixed(4)) },
  }
}
