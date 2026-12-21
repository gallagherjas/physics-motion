import {coordinates} from '../diagrams.js'
import {arrow, circle, color, legend, line, path} from '../elements.js'
import {fitScene} from './scene.js'

// 忽略空气阻力，向右、向上为正，地面 y = 0。速度分量为初值，采用国际单位制。
export function projectileMotion({vx=0, vy=0, h=0, g=10, t}, notes={}) {
  if (![vx,vy,h,g].every(Number.isFinite) || g<=0 || h<0 || (!h && vy<=0))
    throw new RangeError('初高非负，重力加速度为正，从地面抛出时竖直初速度须向上')
  const impact = Math.hypot(vy,Math.sqrt(2*g*h))
  const flight = vy<0 ? 2*h/(impact-vy) : (vy+impact)/g
  const apex = vy/g
  let end = t ?? flight
  if (!Number.isFinite(end) || end<=0 || end>flight*(1+1e-12))
    throw new RangeError('演示时长 t 须为正且不超过落地时间')
  if (Math.abs(end-flight)<=flight*1e-12) end = flight
  if (Math.abs(end-apex)<=end*1e-12) end = apex
  function at(t) {
    const u = t===apex ? 0 : vy-g*t
    const y = t===flight ? 0 : h+(vy+u)*t/2
    return {t,x:vx*t,y,vx,vy:u,speed:Math.hypot(vx,u)}
  }
  const peakTime = Math.max(0,Math.min(apex,end)), peakHeight = at(peakTime).y

  // 箭头表示同一小段时间 dt 内以瞬时速度匀速前进的位移。箭端高度在 apex-dt 处取极大值。
  const width = 320, height = 220, inset = 16
  const final = at(end)
  const dt = .22*Math.max(Math.abs(final.x),peakHeight)/Math.max(at(0).speed,final.speed)
  const high = at(Math.max(0,Math.min(apex-dt,end)))
  const top = Math.max(peakHeight,high.y+high.vy*dt), bottom = Math.min(0,final.y+final.vy*dt)
  const span = vx*(end+dt), scale = Math.min((width-2*inset)/Math.abs(span),(height-2*inset)/(top-bottom))
  const xy = coordinates([(width-span*scale)/2,(height+(top+bottom)*scale)/2],scale)
  const start = xy(0,h), floor = xy(0,0)[1]+6
  function draw(state, {w,h:boxHeight}) {
    const compact = w<460
    const row = compact?20:26, first = compact?17:28, header = first+2.5*row
    const resize = fitScene({w,h:boxHeight-header},[width,height])
    const fit = svg => '<g transform="translate(0 '+header+')">'+resize(svg)+'</g>'
    const {x,y,t} = state, p = xy(x,y), tip = xy(x+vx*dt,y+state.vy*dt)
    let svg = line([10,floor],[width-10,floor],color.ink,1.7)
    if (h && Math.abs(final.x*scale)>12) svg += line(start,[start[0],floor],color.faint,1,'3 4')
    // 抛物线的控制点在初速度切线上。竖直往返时起终点可能重合，直接画已走过的高度区间。
    if (t) {
      svg += vx ? path('M'+start+'Q'+xy(x/2,h+vy*t/2)+' '+p,color.faint,1.7)
        : line(xy(0,Math.min(h,y)),xy(0,at(Math.min(t,peakTime)).y),color.faint,1.7)
      svg += circle(start,5,color.faint,1.5,color.surface)
    }
    svg = fit(svg+circle(p,6,'none',0,color.a)+arrow(p,tip,color.a))
      + legend(w,[['v',speedText(state.speed),color.a]],7)
    return {svg,w,row,p,tip,fit}
  }

  const events = []
  const model = {end,peakTime,peakHeight,landed:end===flight,at,events,draw}
  function add(key,time) {
    const note = notes[key]
    events.push({time,note:typeof note==='function' ? note(model) : note})
  }
  add('entry',0)
  if (apex>0 && apex<end) add('apex',apex)
  add('arrival',end)
  return model
}

const speedText = n => Number(n.toPrecision(3))+' m/s'

export function projectileComponents({w,row,p:[x,y],tip:[u,v],fit}, {vx,vy}) {
  const values = legend(w,[['vₓ',speedText(vx),color.accent],['vᵧ',speedText(vy),color.accent]],7)
  const legs = Math.min(Math.abs(u-x),Math.abs(v-y))>7
    ? path('M'+[u,y]+'V'+v+'H'+x,color.accent,1,'none','3 3')
      + arrow([x+6*Math.sign(u-x),y],[u,y],color.accent,1.6)
      + arrow([x,y+6*Math.sign(v-y)],[x,v],color.accent,1.6) : ''
  return '<g transform="translate(0 '+row+')">'+values+'</g>'+fit(legs)
}
