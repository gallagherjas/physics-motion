// 播放与构建检查共用同一画布尺寸。元素位置用 [x, y]，返回的 SVG 字符串可以相加。
export function stageSize(w) {
  return {w, h: Math.round(Math.max(300, Math.min(500, w * .53 + 80)))}
}
export const color = Object.fromEntries(
  ['a', 'b', 'accent', 'ink', 'minor', 'faint', 'surface', 'paper', 'rule'].map(k => [k, `var(--${k})`])
)

export function path(d, stroke = color.ink, width = 2, fill = 'none', dash = '') {
  return `<path d="${d}" stroke="${stroke}" stroke-width="${width}" fill="${fill}" stroke-dasharray="${dash || 'none'}"/>`
}
export function line(p, q, stroke, width, dash) {
  return path(`M${p}L${q}`, stroke, width, 'none', dash)
}
export function circle([x, y], r, stroke = color.ink, width = 2, fill = 'none') {
  return `<circle cx="${x}" cy="${y}" r="${r}" stroke="${stroke}" stroke-width="${width}" fill="${fill}"/>`
}
export function rect([x, y], w, h, fill = color.ink, radius = 0) {
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${radius}" fill="${fill}"/>`
}
export function label([x, y], text, fill = color.ink, size = 14, anchor = 'middle') {
  const safe = String(text).replaceAll('&', '&amp;').replaceAll('<', '&lt;')
  return `<text x="${x}" y="${y}" text-anchor="${anchor}" dominant-baseline="central" font-size="${size}" fill="${fill}">${safe}</text>`
}
export function ball(p, name, fill = color.a, r = 15) {
  return circle(p, r, 'none', 0, fill) + label(p, name, color.surface, Math.min(15, r))
}
// 图例统一靠右上角，物体名和读数各自对齐，数值改变时色标保持原位。
export function legend(w, rows, width=5.3) {
  const compact = w < 460, size = compact ? 13 : 16
  const right = w - (compact ? 15 : 26), left = right - width * size
  return rows.map(([name, value, fill], i) => {
    const y = (compact ? 17 : 28) + i * (compact ? 20 : 26)
    return circle([left-size, y], size*.3, 'none', 0, fill)
      + label([left, y], name, color.ink, size)
      + label([right, y], value, color.ink, size, 'end')
  }).join('')
}
export function arrow(p, q, stroke = color.accent, width = 2.4) {
  const [x, y] = q, dx = x - p[0], dy = y - p[1], length = Math.hypot(dx, dy)
  if (length < .01) return ''
  const f = Math.min(.45, 10 / length), a = dx * f, b = dy * f
  return path(`M${p}L${q}M${x-a-b/2},${y-b+a/2}L${q}L${x-a+b/2},${y-b-a/2}`, stroke, width)
}
export function frac(top, bottom) {
  return `<span class="frac"><span>${top}</span><span>${bottom}</span></span>`
}
