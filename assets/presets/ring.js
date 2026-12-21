import {arrow, ball, circle, color, label, legend, line, path, rect} from '../elements.js'

// 光滑水平圆环。A 顺时针以 v₀ 出发，B 静止在最右端。用圈、v₀、T₀ = 2πR/v₀ 作单位。
export function ringMotion({mA = 1, mB = 1, e = 1, gap = .25, count = e === 0 ? 1 : 2, polygon = 0} = {}, notes = {}) {
  const mass = mA+mB, V = mA/mass
  if (![mA,mB,mass,e,gap].every(Number.isFinite) || mA <= 0 || mB <= 0 || e < 0 || e > 1 ||
      gap <= 0 || gap >= 1 || !Number.isSafeInteger(count) || count < 1 || (!e && count > 1))
    throw new RangeError('两球质量为正，0 ≤ e ≤ 1，初始间隔在 0 到 1 圈之间，碰撞次数为正整数，粘连只碰一次')

  const start = {time:0, A:-gap, B:0, post:[1,0], i:0, reverse:0, shift:0}
  const collisions = [], places = []
  function travel(state, dt) {
    const [u,v] = state.post
    return {A:state.A+u*dt, B:state.B+v*dt, u, v}
  }
  let prev = start
  for (let i = 1; i <= count; i++) {
    // 除首段外，两球再次相遇需相对运动一圈。每碰一次，相对速度变为原来的 −e 倍。
    const dt = i === 1 ? gap : 1/Math.abs(prev.post[0]-prev.post[1])
    const {A,B,u,v} = travel(prev,dt), relative = (-e)**i
    if (!Number.isFinite(dt) || Math.abs(B-A-(i%2 ? 0 : 1)) > 1e-7)
      throw new RangeError('碰撞间隔超出计算精度，请减少演示次数')
    const theta = Math.abs(A-Math.round(A)) < 1e-7 ? 0 : A-Math.floor(A)
    const place = places.findIndex(p => Math.abs(p.theta-theta) < 1e-7)+1
    const hit = {i, time:prev.time+dt, A, B, theta, place:place || places.length+1,
      pre:[u,v], post:[V+mB*relative/mass,V-mA*relative/mass],
      reverse:prev.reverse+Math.max(0,-u*dt), shift:prev.shift+(u <= 0 ? v*dt : 0)}
    if (!place) places.push(hit)
    collisions.push(hit)
    prev = hit
  }
  const end = prev.time+(e === 0 ? 1/V : 0)
  function at(t, before = false) {
    const event = collisions.findLast(h => h.time < t || (!before && h.time === t)) || start
    return {...travel(event,Math.max(0,t-event.time)), t, k:event.i, event}
  }
  // 时间轴允许题目插入出发、途中等额外事件，碰撞序列只参与物理计算。
  const model = {mA, mB, e, gap, V, end, at, collisions, events:[...collisions],
    draw:(state,box) => ringFrame(state,box,{gap,e,places,polygon})}
  for (const hit of collisions) {
    const note = notes[hit.i]
    if (note) hit.note = {when:`第 ${hit.i} 撞`, ...(typeof note === 'function' ? note(model,hit) : note)}
  }
  return model
}

export function ringQuantity(v, unit = '') {
  if (Math.abs(v) < 1e-7) return '0'
  if (v < 0) return '−'+ringQuantity(-v,unit)
  if (Math.abs(v-1) < 1e-7) return unit || '1'
  for (const d of [2,3,4,6]) {
    const num = Math.round(v*d)
    if (Math.abs(v*d-num) < 1e-7) return (num === 1 && unit ? '' : num)+unit+'/'+d
  }
  return Number(v < .001 ? v.toPrecision(2) : v.toFixed(3))+unit
}

export function ringFrame({A,B,k,event,u,v}, {w,h}, {gap,e,places,polygon}) {
  const {PI,sin,cos,min,max,abs,hypot} = Math, TAU = 2*PI
  const {a,b,ink,minor,accent} = color
  const narrow = w < 460, inset = min(24,max(0,(380-w)/4))
  const O = [w/2,(h+inset)/2]
  const R = min((w-86)/2,(h-inset-(narrow?108:125))/2), br = min(17,max(11.5,R*.092)), band = br*2+5
  const point = (turn,radius=R) => [O[0]+radius*cos(turn*TAU),O[1]+radius*sin(turn*TAU)]
  const tangent = (turn,dist,radius=R) => {
    const [x,y] = point(turn,radius)
    return [x-dist*sin(turn*TAU),y+dist*cos(turn*TAU)]
  }
  // 把相对圈数 0…1 映射到相切的两端。B 静止时锚定 B，A 停下或反弹时按各自路程缩短弧段。
  const contact = Math.asin(br/R)/PI
  const span = !k && gap > contact && gap < 1-contact ? 1-contact/gap : 1-2*contact
  function centers(A,B) {
    const right = B-2*contact*(event.shift+(u <= 0 ? B-event.B : 0))
    return [right-contact-(B-A)*span,right]
  }
  const turns = centers(A,B), origin = centers(event.A,event.B)
  const pts = turns.map(x=>point(x)), common = (turns[0]+turns[1])/2
  let svg = circle(O,R,color.paper,band)+circle(O,R,color.rule,1)
  const seen = polygon ? places.filter(p=>p.i <= k) : []
  if (polygon >= 3 && seen.length === polygon)
    svg += path('M'+seen.map(p=>point(p.theta)).join('L')+'Z',accent,1.8)
  for (const ev of seen) {
    const p = point(ev.theta)
    if (pts.every(q=>hypot(q[0]-p[0],q[1]-p[1]) > br+5)) svg += circle(p,3.6,'none',0,accent)
    svg += label(point(ev.theta,R+br+18),ev.place,accent,14)
  }
  const joined = k && !e, trailing = B-A < .5 ? 0 : 1
  for (const [i,speed,c] of [[0,u,a],[1,v,b]]) {
    if (abs(speed) < 1e-8) continue
    const turn = turns[i], extent = max(-.3,min(.3,turn-origin[i]))
    for (let j=1; j<=10; j++) {
      const f = j/11, q = point(turn-extent*f)
      if (hypot(q[0]-pts[1-i][0],q[1]-pts[1-i][1]) > br*1.3)
        svg += `<g opacity="${.54*(1-f)}">${circle(q,br*.32*(1-f),'none',0,c)}</g>`
    }
    if (!joined) {
      const behind = speed > 0 ? trailing === i : trailing !== i
      const d = behind ? -(br+5)*min(1,max(0,(.8-min(B-A,1-B+A)*TAU)/.35)) : 0
      const start = Math.sign(speed)*(br+3)
      svg += arrow(tangent(turn,start,R+d),tangent(turn,start+speed*min(R*.30,49),R+d),c,2.6)
    }
  }
  if (joined) svg += arrow(tangent(common,2*br+3),tangent(common,2*br+3+R*.38*u),a)
  svg += ball(pts[0],'A',a,br)+ball(pts[1],'B',b,br)
  svg += legend(w,[['A',ringQuantity(u,'v₀'),a],['B',ringQuantity(v,'v₀'),b]])
  const edge = narrow ? 16 : 28
  if (seen.length >= 2) svg += label([edge,h-edge],seen.length+' 个碰撞点',minor,13,'start')
  if (k) svg += label([w-edge,h-edge],'已碰 '+k+' 次',ink,13,'end')
  return {svg,w,O,R,br,point,common,turns,pts}
}

// A 可能反向，路程等于有向位移加上两倍反向路程。B 始终顺时针或静止。
export function ringDistances(from,to) {
  if (!(from.i < to.i)) throw new RangeError('比较路程须按先后顺序选取两次不同碰撞')
  return [to.A-from.A+2*(to.reverse-from.reverse),to.B-from.B].map(d=>Math.abs(d)<1e-7 ? 0 : d)
}
export function ringCompare(from,to) {
  const lengths = ringDistances(from,to)
  return ({O,R}) => {
    const width = R*.88, start = O[0]-width/2
    return lengths.map((s,i)=>{
      const y = O[1]+(i?1:-1)*R*.18, c = i?color.b:color.a
      return label([start-8,y],i?'B':'A',c,12,'end')+rect([start,y-3],width,6,color.paper,3)
        +rect([start,y-3],width*s/Math.max(...lengths),6,c,3)
    }).join('')
  }
}

// 左侧列出两次碰撞之间的路程，右侧保留本次碰后的速度。单段不超过一圈时描出 A 的轨迹。
export function ringJourney(from,to,text = '') {
  const {PI,min,max} = Math, TAU = 2*PI, laps = ringDistances(from,to)
  return ({w,O,R,br,point}) => {
    const small = w<460, edge = small?15:26, size = small?12:14
    const rowY = i => small?14+i*19:28+i*26
    const values = laps.map(d=>ringQuantity(d)+' 圈')
    const start = edge + Math.max(...values.map(s=>s.length*.62*size))+size+12
    const [px,py] = point(to.theta,R+br+18)
    const safeRight = py < rowY(2)+15 ? px-12 : O[0]-16
    const width = min(108,w*.18,max(22,safeRight-start))
    const scale = width / max(...laps)
    const caption = small ? `${from.i}→${to.i} 撞` : `第 ${from.i} 撞至第 ${to.i} 撞`
    let g = label([edge,rowY(2)],caption,color.minor,size,'start')
      + label([w-edge,rowY(2)],`第 ${to.i} 撞后${to.post[0]<0?'速度':'速率'}`,color.minor,size,'end')
    laps.forEach((d,i)=>{
      const y = rowY(i), c = i?color.b:color.a
      g += label([edge,y],i?'B':'A',c,size+1,'start') + label([start-8,y],values[i],color.ink,size,'end')
      g += rect([start,y-3],width,6,color.paper,3)
      if (d) g += rect([start,y-3],d*scale,6,c,3)
    })
    const gap = Math.asin((br+2)/R)/TAU, sign = Math.sign(to.A-from.A)
    const begin = from.theta+sign*(laps[1]?6/(TAU*R):gap)
    const end = from.theta+sign*laps[0]-sign*(laps[1]?gap:3*gap)
    const span = sign*(end-begin)
    if (to.i === from.i+1 && span > 0 && laps[0] <= 1+1e-7)
      g += path(`M${point(begin)} A${R} ${R} 0 ${span>.5?1:0} ${sign>0?1:0} ${point(end)}`,color.a,3)
    return text ? g+label(O,text,color.ink,small?14:16) : g
  }
}

// 两个碰点之间的顺时针圆心角，保留超过 180° 的优角。
export function ringAngle(from,to) {
  const d = to.place === from.place ? 0 : (to.theta-from.theta+1)%1
  return ({O,R,br,point}) => {
    const ray = t => line(O,point(t,R-br-3),color.accent,1.6)
    const r = .32*R, arc = `M${point(from.theta,r)} A${r} ${r} 0 ${d>.5?1:0} 1 ${point(to.theta,r)}`
    const text = Number((360*d).toFixed(2))+'°', radius = .62*R
    const turn = from.theta+(2*Math.PI*d*radius < text.length*9 ? -.1 : d/2)
    const pos = point(turn,radius), width = text.length*8+4
    return ray(from.theta)+(d ? ray(to.theta)+path(arc,color.accent,2) : '')
      + rect([pos[0]-width/2,pos[1]-9],width,18,color.surface,3)
      + label(pos,text,color.ink,14)
  }
}
