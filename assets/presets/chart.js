import {circle, color, label, line, path} from '../elements.js'

// 图线只画至当前时刻。带速突降处用虚线连接两侧的值，同速段由绿底红线表示。
export function velocityChart({t, u, v}, {w, h}, {end, v0, v: speed, chartMax, stop, at, events}) {
  const compact = w < 460, font = compact ? 12 : 14
  const tick = n => String(Number(n.toPrecision(3)))
  const levels = v0 > chartMax*.2 && v0 < chartMax*.8 ? [v0,chartMax] : [chartMax]
  const left = Math.max(30, ...levels.map(n => 12+tick(n).length*font*.6))
  const right = w-(compact ? 128 : 166), top = 26, base = .36*h
  const point = (s, speed) => [left+(right-left)*s/end, base-(base-top)*speed/chartMax]
  const text = (p, str, anchor) => label(p, str, color.minor, font, anchor)
  let svg = text([left,top-15], 'm/s') + text([right+16,base], 't/s')
    + text([left-9,base], '0', 'end')
    + line([left,top-4],[left,base],color.faint,1.3)
    + line([left,base],[right+3,base],color.faint,1.3)
  for (const level of levels) {
    const p = point(0,level)
    svg += text([left-9,p[1]], tick(level), 'end') + line(p,point(end,level),color.rule,1.3,'3 5')
  }
  const step = end < 1 ? end/3 : Math.ceil(end/4)
  for (let i = step; i <= end; i += step) {
    const [x] = point(i,0)
    svg += line([x,base],[x,base+4],color.faint,1.2) + text([x,base+13],tick(i))
  }
  const to = point(t,u)
  svg += line(point(t,0),point(t,Math.max(u,v ?? 0)), color.faint,1,'3 4')
  if (speed != null) svg += line(point(0,speed),point(Math.min(t,stop),speed), color.b,4.8)
  if (stop != null && t >= stop) {
    svg += line(point(stop,speed),point(stop,0), color.b,1.8,'3 4')
      + line(point(stop,0),point(t,0),color.b,4.8)
  }
  const times = events.filter(e => e.time < t).map(e => e.time).concat(t)
  const curve = times.map(s => point(s,at(s).u)).join('L')
  return svg + path('M'+curve,color.a,2.4)
    + (v == null ? '' : circle(point(t,v),4.8,'none',0,color.b))
    + circle(to,3.2,'none',0,color.a)
}
