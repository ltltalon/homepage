// What one triangle adds to the tangents of its three corners: the direction in which u grows on it.
export function add(sum, p, uv, index, i) {
  const a = index[i], b = index[i + 1], c = index[i + 2]
  const u = uv[b * 2] - uv[a * 2], v = uv[b * 2 + 1] - uv[a * 2 + 1], s = uv[c * 2] - uv[a * 2], t = uv[c * 2 + 1] - uv[a * 2 + 1]
  const r = 1 / (u * t - s * v || 1e-9)
  for (let k = 0; k < 3; k++) {
    const d = ((p[b * 3 + k] - p[a * 3 + k]) * t - (p[c * 3 + k] - p[a * 3 + k]) * v) * r
    sum[a * 3 + k] += d; sum[b * 3 + k] += d; sum[c * 3 + k] += d
  }
}
