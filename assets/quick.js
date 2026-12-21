import {sceneModel} from './presets/scene.js'
import {linearMotion} from './presets/linear.js'
import {beltMotion, beltFriction} from './presets/belt.js'
import {ringMotion, ringAngle, ringJourney} from './presets/ring.js'
import {projectileMotion, projectileComponents} from './presets/projectile.js'

export const presets = Object.freeze({
  linear: {motion:linearMotion, params:['v0','a','t']},
  belt: {motion:beltMotion, params:['L','v','mu']},
  ring: {motion:ringMotion, params:['mA','mB','gap','e','count']},
  projectile: {motion:projectileMotion, params:['vx','vy','h','g']}
})

function presetModel(preset,{params,notes,solution}) {
  if (!Object.hasOwn(presets,preset)) throw new Error('未知预设：'+preset)
  const used = new Set()
  const handlers = Object.fromEntries(Object.entries(notes ?? {}).map(([key,note])=>[key,(model,hit)=>{
    used.add(key)
    const {mark,steps=solution,...rest} = note
    let drawMark
    if (mark==='friction' && preset==='belt') drawMark=beltFriction
    else if (mark==='components' && preset==='projectile') drawMark=projectileComponents
    else if (preset==='ring' && hit.i>1 && (mark==='angle' || mark==='journey'))
      drawMark=(mark==='angle' ? ringAngle : ringJourney)(model.collisions[hit.i-2],hit)
    else if (mark) throw new Error('标注与事件不匹配：'+mark)
    return {...rest,steps,mark:drawMark}
  }]))
  const model=presets[preset].motion(params,handlers)
  for (const key of Object.keys(handlers)) if (!used.has(key)) throw new Error('当前条件未发生此事件：'+key)
  return model
}

// 同一份事件负责时间轴、逐步解析和整问答案。口径特殊的物理量可另加独立对照。
function checks(review) {
  return (model,params)=>{
    const pairs = {...review?.compare?.(model,params)}
    function add(time,expected,final=false) {
      if (!expected) return
      const state = model.at(time)
      for (const [key,value] of Object.entries(expected)) {
        const actual = final && !Object.hasOwn(state,key) ? model[key] : state[key]
        pairs[(final ? '末态' : time)+' · '+key]=[actual,value]
      }
    }
    for (const event of model.events) add(event.time,event.expected ?? event.note?.expected)
    add(model.end,review?.expected,true)
    return pairs
  }
}

export function solutionFor(part,model) {
  return part.solution ?? model.events.flatMap(e=>e.note?.steps ?? [])
}

export function defineLesson(spec) {
  const {source,url,stem,original,initial,parts=[spec]}=spec
  const text=original ?? [stem,...parts.map(q=>q.prompt)].filter(Boolean).join('\n')
  if (typeof spec.solve==='function') return {...spec,original:text}
  if (!stem || !parts.length) throw new Error('请提供题干和小问')
  const models=[]
  const questions=parts.map(part=>{
    const {title,prompt,demo}=part
    const review = spec.parts ? {...spec.review,...part.review} : part.review
    const preset=part.preset ?? spec.preset
    const model=preset ? presetModel(preset,part) : sceneModel(part)
    models.push(model)
    return {title,prompt,demo,solution:solutionFor(part,model),review:{...review,compare:checks(review)}}
  })
  return {source,url,stem,initial,original:text,
    parts:questions,solve:({part})=>models[part-1]}
}

export {defineLesson as scene, defineLesson as quickLesson}
