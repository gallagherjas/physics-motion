import {arrow, circle, color, label, line, path, rect} from './elements.js'

// 返回物理坐标到画布的映射 xy(x,y)。右、上为正，按两轴比例缩放后逆时针旋转 theta 弧度。
export function coordinates(origin, sx=1, sy=sx, theta=0) {
  const [ox,oy] = origin, c = Math.cos(theta), s = Math.sin(theta)
  return (x,y) => [ox + sx*x*c - sy*y*s, oy - sx*x*s - sy*y*c]
}

// 把局部 SVG 放到指定原点，逆时针旋转 theta 弧度并等比缩放。组内仍按画布坐标向下为正。
export function place(origin, theta, svg, scale=1) {
  return `<g transform="translate(${origin}) rotate(${-theta*180/Math.PI}) scale(${scale})">${svg}</g>`
}

// 在矩形对角点间铺匀强场。in 向里、out 向外、[dx,dy] 沿画布方向。inside([x,y]) 筛选标记中心。
export function uniformField(p, q, direction, spacing=24, ink=color.faint, inside=()=>true) {
  const w = Math.abs(q[0]-p[0]), h = Math.abs(q[1]-p[1])
  if (!Number.isFinite(spacing) || spacing<=0 || !Number.isFinite(w+h)) throw new RangeError('场区需有限坐标和正间距')
  if (!w || !h) return ''
  const size = Math.min(w,h,spacing), r = Math.min(5,size*.14)
  const count = length => Math.max(1,Math.floor(length/spacing+1e-10))
  const cols = count(w), rows = count(h)
  const left = (p[0]+q[0]-(cols-1)*spacing)/2, top = (p[1]+q[1]-(rows-1)*spacing)/2
  let symbol
  if (direction === 'in') symbol = (x,y) => path(`M${x-r},${y-r}l${2*r},${2*r}m0,${-2*r}l${-2*r},${2*r}`,ink,1.4)
  else if (direction === 'out') symbol = (x,y) => circle([x,y],r*.65,'none',0,ink)
  else {
    const d = Array.isArray(direction) && direction.length===2 && Math.hypot(...direction)
    if (!d || !Number.isFinite(d)) throw new Error('场方向需为 in、out 或非零向量 [dx,dy]')
    const [u,v] = direction.map(n=>n*size*.32/d)
    symbol = (x,y) => arrow([x-u,y-v],[x+u,y+v],ink,1.4)
  }
  let svg = ''
  for (let i=0; i<cols; i++) for (let j=0; j<rows; j++) {
    const x = left+i*spacing, y = top+j*spacing
    if (inside([x,y])) svg += symbol(x,y)
  }
  return svg
}

// 以质心 p 定位带名称的矩形物块或钩码。
export function block(p, name='', fill=color.a, w=36, h=26) {
  return rect([p[0]-w/2,p[1]-h/2],w,h,fill,3)
    + (name==='' ? '' : label(p,name,color.surface,Math.min(16,h*.6,w*.6)))
}

// 两端点确定弹簧的位置和伸长，伸缩时保持圈数与半径。
export function spring(p, q, turns=8, r=8, ink=color.ink) {
  if (!Number.isSafeInteger(turns) || turns<=0 || !Number.isFinite(r) || r<=0) throw new RangeError('弹簧圈数需为正整数，半径为正')
  const dx = q[0]-p[0], dy = q[1]-p[1], d = Math.hypot(dx,dy)
  if (!d) return ''
  const step = d/(2*turns)
  const half = y => 'c'+[step/3,y,2*step/3,y,step,0]
  const coil = half(4*r/3)+half(-4*r/3)
  return place(p,Math.atan2(-dy,dx),path('M0,0'+coil.repeat(turns),ink,1.8))
}

// 画滑轮。给出两端点时，绳从 from 沿切线绕过轮缘到 to，默认顺时针。
export function pulley(center, r, from, to, clockwise=true) {
  if (!Number.isFinite(r) || r<=0) throw new RangeError('滑轮半径需为正')
  const wheel = circle(center,r,color.minor,1.5,color.paper)+circle(center,r*.18,'none',0,color.ink)
  if (!from && !to) return wheel
  if (!from || !to) throw new Error('画绳时请同时给出两端点')
  const [x,y] = center, sign = clockwise ? 1 : -1, tau = 2*Math.PI
  function tangent([u,v], side) {
    const d = Math.hypot(u-x,v-y), gap = d-r
    if (gap < -r*1e-10) throw new RangeError('绳端点须在轮缘上或轮外')
    return Math.atan2(v-y,u-x) + side*(gap<r*1e-10 ? 0 : Math.acos(r/d))
  }
  const a = tangent(from,sign), b = tangent(to,-sign)
  const span = (sign*(b-a)+2*tau)%tau
  const point = t => [x+r*Math.cos(t),y+r*Math.sin(t)]
  const arc = span<1e-9 || tau-span<1e-9 ? '' : 'A'+[r,r,0,span>Math.PI?1:0,clockwise?1:0,...point(b)]
  return wheel + path('M'+from+'L'+point(a)+arc+'L'+to)
}

// 标注两点间的长度，文字沿垂线偏移。水平向右时正值在下，负值在上。
export function dimension(p, q, text, offset=13, ink=color.accent, size=13) {
  const dx = q[0]-p[0], dy = q[1]-p[1], d = Math.hypot(dx,dy)
  if (!d) return ''
  const u = -dy/d, v = dx/d
  const tick = ([x,y]) => line([x-4*u,y-4*v],[x+4*u,y+4*v],ink,1.5)
  const mid = [p[0]+dx/2+offset*u,p[1]+dy/2+offset*v]
  const anchor = Math.abs(u)<.5 ? 'middle' : offset*u>0 ? 'start' : 'end'
  return line(p,q,ink,1.5)+tick(p)+tick(q)+label(mid,text,ink,size,anchor)
}

// 从 from 到 to 画角标，弧度从水平向右起算，逆时针为正。
export function angleMark(center, r, from, to, text='', ink=color.accent) {
  if (from===to) return ''
  const xy = coordinates(center), mid = (from+to)/2
  const point = (t,d=r) => xy(d*Math.cos(t),d*Math.sin(t))
  const arc = t => 'A'+[r,r,0,0,to>from?0:1,...point(t)]
  return path('M'+point(from)+arc(mid)+arc(to),ink,1.5) + (text ? label(point(mid,r+13),text,ink) : '')
}
