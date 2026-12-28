// Tangents, worked out away from the page.
import { add } from './triangle.js'

onmessage = ({ data }) => {
  const { p, uv, index } = data
  const sum = new Float32Array(p.length)

  for (let i = 0; i < index.length; i += 3)
    add(sum, p, uv, index, i)

  // hand the memory over, do not copy it
  postMessage(sum, [sum.buffer])
}
