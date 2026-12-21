import {arrow, circle, color, label, line, path} from '../elements.js'

export function fitScene({w,h},[width,height]) {
  const scale = Math.min(w/width,h/height)
  const transform = 'translate('+[(w-width*scale)/2,(h-height*scale)/2]+') scale('+scale+')'
  return svg => '<g transform="'+transform+'">'+svg+'</g>'
}

// 设计坐标只变换一次，标注与动画共用返回的锚点。
export function sceneModel({end, seconds, at, draw, size=[320,220], frames, plots=[]}) {
  const [width, height] = size
  if (![width,height,end].every(n => Number.isFinite(n) && n > 0) || plots.length > 2)
    throw new Error('请检查画幅、时长和图线数量')
  const events = frames.map(frame => {
    if (typeof frame === 'number') return {time:frame}
    const {time, mark, expected, ...note} = frame
    if (expected && !mark && !Object.keys(note).length) return {time,expected}
    if (mark) note.mark = ({fit,detail},state) => fit(mark(detail,state))
    return {time, note, expected}
  })
  const state = t => ({...at(t),t})
  const graphs = plots.map(plot => timePlot(plot,end,state,events))
  function paint(s, {w,h}) {
    const side = w >= 560
    const gw = !graphs.length ? 0 : side ? Math.round(w*.37) : w/graphs.length
    const gh = !graphs.length ? 0 : side ? h/graphs.length : Math.round(h*.36)
    const dw = w - (side ? gw : 0), dh = h - (side ? 0 : gh)
    const fit = fitScene({w:dw,h:dh},size)
    const drawing = draw(s,{w:width,h:height})
    const detail = typeof drawing === 'string' ? {svg:drawing} : drawing
    if (!detail?.svg) throw new Error('draw 需要返回 SVG 字符串或带 svg 的对象')
    const charts = graphs.map((graph,i) =>
      graph(s,side ? dw : i*gw,side ? i*gh : dh,gw,gh)).join('')
    return {svg:fit(detail.svg)+charts,fit,detail}
  }
  return {end,seconds,events,at:state,draw:paint}
}

// 在分段交界处保留准确的折点。仅用于连续量，播放和跳帧都以当前状态为终点。
export function timePlot({key, min=0, max, name=key, color:ink=color.a, axis='t'}, end, at, events) {
  if (!key || ![min,max].every(Number.isFinite) || !(min <= 0 && max > min && max >= 0)) throw new Error('请检查曲线字段和含零的纵轴范围')
  const times = new Set(Array.from({length:101},(_,i)=>end*(i/100)))
  events.forEach(e=>times.add(e.time))
  const points = Array.from(times).sort((a,b)=>a-b).map(at)
  return (s,x,y,w,h) => {
    const font = w < 200 ? 11 : w < 300 ? 13 : 15
    const left=x+32, right=x+w-30, top=y+25, bottom=y+h-22
    const X = t => left+(right-left)*t/end
    const Y = v => top+(bottom-top)*(max-v)/(max-min)
    const point = row => {
      const v = row[key]
      if (!Number.isFinite(v) || v < min-1e-8 || v > max+1e-8) throw new Error(name+' 超出图线范围')
      return [X(row.t),Y(v)]
    }
    const p = point(s)
    let svg = arrow([left,bottom],[left,top-7],color.minor,1.3)
      + arrow([left,Y(0)],[right+8,Y(0)],color.minor,1.3)
      + label([left+7,top-10],name,ink,font,'start')
      + label([right+11,Y(0)-11],axis,color.minor,font)
      + label([left-6,Y(0)],'0',color.minor,font,'end')
    for (const v of [min,max]) if (v) {
      svg += label([left-6,Y(v)],v,color.minor,font,'end') + line([left,Y(v)],[right,Y(v)],color.rule,1,'3 4')
    }
    for (const t of [end/2,end]) {
      svg += line([X(t),Y(0)],[X(t),Y(0)+4],color.faint,1)
        + label([X(t),Y(0)+13],Number(t.toPrecision(3)),color.minor,font)
    }
    return svg + line([p[0],Y(0)],p,color.faint,1,'3 3')
      + path('M'+points.filter(q=>q.t<s.t).map(point).concat([p]).join('L'),ink,2.2)
      + circle(p,3.5,color.surface,1,ink)
  }
}

export function vector([x,y],[dx,dy],text,ink=color.accent) {
  const d = Math.hypot(dx,dy)
  if (d < .01) return ''
  return arrow([x,y],[x+dx,y+dy],ink) + label([x+dx+11*dx/d,y+dy+11*dy/d],text,ink,13)
}

export function trail(points,ink=color.a,width=2) {
  return points.length < 2 ? '' : path('M'+points.join('L'),ink,width)
}
