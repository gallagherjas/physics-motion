import {arrow, circle, color, label, legend, line, path, rect} from '../elements.js'
import {velocityChart} from './chart.js'

// 水平传送带，向右为正。箱速 u、带速 v，时间和长度均用国际单位制。
export function beltMotion({L, v0 = 0, v, mu, g = 10, stop = Infinity, chart = false, chartMax = Math.max(v0, v)}, notes = {}) {
  if (![L, v0, v, mu, g, chartMax].every(Number.isFinite) || L <= 0 || g <= 0 || mu < 0 ||
      v0 < 0 || v < 0 || typeof stop !== 'number' || !(stop >= 0) || chartMax < Math.max(v0, v)) {
    throw new RangeError('水平传送带需要正长度、正重力加速度、非负的速度、摩擦因数及停带时刻，纵轴须容纳全部速度')
  }
  const a = mu*g, eps = 1e-12*L
  // 停带前后各是一段恒定带速的运动。比较同速所需距离与余程，确定先同速、先到达或中途停住。
  function phase(t0, x0, u0, speed) {
    const ax = Math.sign(speed-u0)*a
    const dt = speed === u0 ? 0 : Math.abs(speed-u0)/a
    const s = (u0+speed)*dt/2, left = L-x0
    const match = s <= left+eps ? t0+dt : Infinity
    const arrived = speed > 0 || s >= left-eps
    const end = match === Infinity
      ? t0 + 2*left/(u0+Math.sqrt(u0*u0+2*ax*left))
      : match + (speed && left-s > eps ? (left-s)/speed : 0)
    function at(t, before) {
      const same = t >= match, elapsed = same ? dt : t-t0
      const u = same ? speed : u0+ax*elapsed
      const x = x0+(u0+u)*elapsed/2+(same ? speed*(t-match) : 0)
      return {x: t === end && arrived ? L : x, u, v: speed, ax: t < match || (before && t === match) ? ax : 0}
    }
    return {match, end, arrived, at}
  }
  const first = phase(0, 0, v0, v)
  // 浮点误差内的同时事件共用一个时刻，避免同速和停带按钮重叠。
  if (Number.isFinite(stop)) {
    for (const time of [first.match, first.end]) if (Math.abs(stop-time) <= stop*1e-12) stop = time
  }
  if (!v || stop > first.end) stop = Infinity
  const halt = stop < Infinity ? first.at(stop) : null
  const last = halt ? phase(stop, halt.x, halt.u, 0) : first
  const {end, arrived} = last
  if (!Number.isFinite(end) || end <= 0) throw new RangeError('箱子静止，无法演示通过过程')
  const match = first.match <= stop ? first.match : Infinity
  const slide = first.at(Math.min(match, stop, end)).x
  function at(t, before = false) {
    const segment = t < stop || (before && t === stop) ? first : last
    return {t, belt: v*Math.min(t,stop), ...segment.at(t,before)}
  }
  const events = []
  const model = {L, v0, v, chart, chartMax, accel: at(0).ax, match, stop, slide, arrived, end, events, at,
    draw: (state, box) => beltFrame(state, box, model)}
  function add(name, time) {
    const note = notes[name]
    events.push({time, note: typeof note === 'function' ? note(model) : note})
  }
  add('entry', 0)
  if (match > 0 && match < Math.min(stop, end)) add('match', match)
  if (stop > 0 && stop < end) add('stop', stop)
  add(arrived ? 'arrival' : 'rest', end)
  return model
}

export function beltFriction({x, y, side, w}, {ax}) {
  const d = Math.sign(ax), mid = y-side/2
  if (!d) {
    const right = x < w/2
    return label([x+(right ? side : -side), mid], 'f = 0', color.accent, 15, right ? 'start' : 'end')
  }
  const start = x + d*(side/2+3), end = start + d*side
  return arrow([start,mid], [end,mid]) + label([(start+end)/2,mid-14], 'f', color.accent, 16)
}

// 两端小轮和下方驱动轮由外公切线连接。带面标记与轮辐都按实际走带长度平移或转动。
export function beltConveyor({w, h}, left, y, distance) {
  const right = w-left, mid = w/2
  const r = Math.min(.035*h, .024*w), R = 1.6*r, thick = .54*r
  const upper = y+thick/2+r, lower = y+h*.185
  const dx = mid-left, dy = lower-upper, d = Math.hypot(dx,dy)
  const angle = Math.acos((R-r)/d)-Math.atan2(dy,dx)
  const c = Math.cos(angle), s = Math.sin(angle)
  const arc = radius => 'A'+radius+','+radius+' 0 0 1 '
  const route = 'M'+[left,y+thick/2]+'H'+right
    + arc(r)+[right+r*c,upper+r*s]+'L'+[mid+R*c,lower+R*s]
    + arc(R)+[mid-R*c,lower+R*s]+'L'+[left-r*c,upper+r*s]
    + arc(r)+[left,y+thick/2]+'Z'
  const length = 2*dx + 2*Math.sqrt(d*d-(R-r)**2) + r*(Math.PI+2*angle) + R*(Math.PI-2*angle)
  const pitch = length/Math.round(length/(4*r))
  function wheel(x, y, radius) {
    const theta = distance/radius
    const spoke = [x+.76*radius*Math.cos(theta),y+.76*radius*Math.sin(theta)]
    return circle([x,y],radius,color.minor,1.5,color.paper)
      + line([x,y],spoke,color.faint,radius*.24)
      + circle([x,y],.27*radius,'none',0,color.ink)
  }
  let svg = ''
  for (const [start, end] of [[9,left],[right,w-9]]) {
    svg += rect([start,y],end-start,r*1.4,color.paper,2)
    for (let x = start+2; x < end-r; x += 9) svg += line([x,y+2],[x+r*.7,y+r],color.faint,1.3)
    svg += line([start,y+1.5],[end,y+1.5],color.ink,3)
  }
  return svg + rect([mid-R*.8,lower+R*.65],R*1.6,R*.7,color.minor,2)
    + wheel(left,upper,r) + wheel(right,upper,r) + wheel(mid,lower,R)
    + path(route,color.b,thick)
    + '<g stroke-dashoffset="'+(-distance)+'" opacity=".72">'
    + path(route,color.surface,thick*.48,'none',(pitch*.19)+' '+(pitch*.81))+'</g>'
}

export function beltFrame(state, box, model) {
  const {w, h} = box, {L,chart} = model, {u, v, belt} = state
  const size = w < 460 ? 13 : 16
  const side = h*.083, left = Math.max(side*1.5+10, .12*w), scale = (w-2*left)/L
  const X = value => left+value*scale
  const x = X(state.x), y = h*(chart ? .69 : .56)
  const speed = value => value.toFixed(2)+' m/s'
  const svg = legend(w, [['箱', speed(u), color.a], ['带', speed(v), color.b]],6)
    + (chart ? velocityChart(state,box,model) : '') + beltConveyor(box,left,y,belt*scale)
    + rect([x-side/2,y-side],side,side,color.a,side*.09)
    + rect([x-side*.11,y-side],side*.22,side*.34,'rgba(255,255,255,.64)')
  function span(start, end, text) {
    const x1 = X(start), x2 = X(end), y1 = y-2*side
    const tick = x => line([x,y1-5],[x,y1+5],color.accent,1.6)
    return line([x1,y1],[x2,y1],color.accent,1.6)+tick(x1)+tick(x2)
      + label([(x1+x2)/2,y1-14],text,color.accent,size)
  }
  return {svg, x, y, side, span, w}
}
