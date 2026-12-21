import {angleMark, block, coordinates, place, pulley} from './diagrams.js'
import {arrow, circle, color, label, line, path, rect} from './elements.js'

// 以板底左端为轴，x 沿板向右、y 垂直板面向外。物块由下往上填，轮轴位于两股平行绳的中线。
export function incline(origin, theta, length, blocks = [], wheelX, ropeEnd) {
  const p = coordinates(origin,1,1,theta), thickness = 6
  let top = thickness, board = rect([0,-top],length,top,color.minor,2), names = ''
  const bodies = blocks.map(({x=length/2,w=36,h=26,name='',ink=color.a}) => {
    const bottom = top, y = top+h/2
    top += h
    board += `<g fill-opacity=".1" stroke="${ink}">${block([x,-y],'',ink,w,h)}</g>`
    if (name) names += label(p(x,y),name,ink,Math.min(16,w*.6,h*.6))
    return {x,y,left:x-w/2,right:x+w/2,bottom,top,ink}
  })
  if (wheelX != null) {
    const [lower,upper] = bodies
    if (!lower || bodies.length>2) throw new RangeError('绕绳需要一个或两个物块')
    // 单块时上股绳默认与下股等长，可指定自由端的板坐标。
    const [x,y] = upper ? [upper.right,upper.y] : ropeEnd ?? [lower.right,2*top-lower.y]
    if (wheelX < Math.max(x,lower.right)) throw new RangeError('轮轴应在两绳端的右侧')
    const mid = (lower.y+y)/2, r = (y-lower.y)/2
    board += path(`M${wheelX},${-mid}H${Math.min(wheelX+r+4,length-2)}V${-thickness}`,color.minor,4)
      + pulley([wheelX,-mid],r,[x,-y],[lower.right,-lower.y])
  }
  const svg = line([origin[0]-10,origin[1]],[origin[0]+length+10,origin[1]],color.faint,1.5)
    + angleMark(origin,Math.min(62,length/4),0,theta)
    + place(origin,theta,board) + circle(origin,4,color.ink,1.5,color.surface) + names

  // 起点、分量和可选文字位置沿用板坐标，标签始终水平。
  function force([x,y],[dx,dy],text,ink=color.accent,at) {
    const d = Math.hypot(dx,dy)
    if (d < .01) return ''
    const tip = [x+dx,y+dy]
    const pos = at ?? [tip[0]+12*dx/d,tip[1]+12*dy/d]
    return arrow(p(x,y),p(...tip),ink) + (text ? label(p(...pos),text,ink,13) : '')
  }
  return {svg,p,blocks:bodies,force}
}
