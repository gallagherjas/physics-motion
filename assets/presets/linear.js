import {circle, color, label, legend, line} from '../elements.js'
import {block} from '../diagrams.js'
import {velocityChart} from './chart.js'

// 沿正方向做匀速或匀变速直线运动，终点由时间或位移确定。采用国际单位制。
export function linearMotion({v0=0, a=0, t, x, until, chart=false}, notes={}) {
  if (until === 'rest' && a < 0 && t == null && x == null) t = -v0/a
  else if (until != null) throw new RangeError('停车条件仅适用于减速，省略 t 和 x')
  if (![v0,a,t ?? x].every(Number.isFinite) || v0<0 || (t == null)===(x == null) || (t ?? x)<=0)
    throw new RangeError('初速非负。给出正的用时 t、正的位移 x 或停车条件')
  const end = t ?? (2*x/(v0+Math.sqrt(Math.max(0,v0*v0+2*a*x))))
  if (!Number.isFinite(end) || v0+a*end < -1e-12*v0 || (v0===0 && a<=0))
    throw new RangeError('该段必须沿正方向运动，终点不能越过停止点')
  const at = t => ({t, x:(v0+.5*a*t)*t, u:Math.max(0,v0+a*t), ax:a})
  const events = [{time:0},{time:end}]
  const length = at(end).x, chartMax = Math.max(v0,at(end).u)
  const model = {at, end, events, v0, chartMax, draw}
  for (const [i,key] of ['entry','arrival'].entries()) {
    const note = notes[key]
    events[i].note = typeof note === 'function' ? note(model) : note
  }
  function draw(state,box) {
    const {w,h}=box, compact=w<460, font=compact?13:16
    const start=compact?24:44, finish=w-start, y=h*(chart ? .73 : .59)
    const x=start+(finish-start)*state.x/length
    const size=Math.min(34,h*.085)
    const fmt = n=>String(Number(n.toPrecision(4)))
    let svg = (chart ? velocityChart(state,box,model) : '')
      + legend(w,[['v', fmt(state.u)+' m/s',color.a]],6)
      + line([start-size/2,y],[finish+size/2,y],color.ink,2)
      + block([x,y-size/2],'',color.a,size,size)
      + label([start,y+26],'0',color.minor,font,'middle')
      + label([finish+size/2,y+26],fmt(length)+' m',color.minor,font,'end')
    // 相等时间间隔的历史位置，与物块使用同一坐标换算。
    for(let i=1; i<10 && i*end/10<state.t; i++){
      const past=start+(finish-start)*at(i*end/10).x/length
      if(x-past>size*.7) svg+=circle([past,y-size*.5],2.8,'none',0,color.faint)
    }
    return {svg,x,y,size,start,finish}
  }
  return model
}
