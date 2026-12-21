import assert from 'node:assert/strict'
import {existsSync, mkdirSync, readFileSync, realpathSync, writeFileSync} from 'node:fs'
import {dirname,join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {runInNewContext} from 'node:vm'

const filled = value => typeof value === 'string' && value.trim().length > 0
const invalid = /NaN|Infinity|undefined/
function checkSteps(steps, context) {
  assert(Array.isArray(steps) && filled(steps[0]) && steps.every(step =>
    Array.isArray(step) ? step.length && step.every(filled) : filled(step) && !/[?？]/.test(step)
  ) && !invalid.test(steps.flat().join(' ')), '请用陈述句和有效算式写出解题过程：' + context)
}

function compare(review, model, params) {
  const pairs = Object.entries(review.compare(model, params))
  assert(pairs.length, `第 ${params.part} 问缺少对照项`)
  for (const [name, pair] of pairs) {
    const context = `${JSON.stringify(params)} · ${name}`
    assert(filled(name) && Array.isArray(pair) && pair.length === 2, context + ' 应为 [实测, 预期]')
    const [actual, expected] = pair
    const matches = typeof expected === 'number'
      ? Number.isFinite(actual) && Number.isFinite(expected) && Math.abs(actual-expected) <= 1e-8 * Math.max(1,Math.abs(expected))
      : (typeof expected === 'boolean' || filled(expected)) && actual === expected
    assert(matches, `${context}：实测 ${actual}，预期 ${expected}`)
  }
  return pairs.length
}

function samples({end, seconds = 8, events}) {
  assert([end, seconds].every(x => Number.isFinite(x) && x > 0), '运动和播放时长必须为正')
  const labels = new Set(), times = new Set([0]), notes = new Map()
  let previous = -1
  for (const {time, note} of events) {
    assert(time >= 0 && time <= end && time > previous && Number.isFinite(time), '事件应按时间递增，同刻事件请合并')
    previous = time
    if (!note) continue
    assert(filled(note.label) && !labels.has(note.label), '请检查按钮名称：' + note.label)
    assert(!('title' in note), '解析直接写推导，去掉 note.title')
    checkSteps(note.steps, note.label)
    labels.add(note.label)
    notes.set(time, note)
  }
  assert(labels.size, '请为关键事件添加解析')
  // 每段按自身时长取两端内侧和中点，极短区间的舍入重复不覆盖事件标注。
  let start = 0
  for (const stop of [...events.map(e => e.time), end]) {
    const span = stop - start, delta = span * 1e-6
    times.add(start + delta).add(start + span/2).add(stop - delta).add(stop)
    start = stop
  }
  return Array.from(times, time => ({time, note: notes.get(time)}))
}

// 状态可能引用事件，画面可能携带绘图函数。只比较数据，数值在序列化成 null 前检查。
function snapshot(state, frame, context) {
  const seen = new Set()
  return JSON.stringify([state, frame], (key, value) => {
    if (typeof value === 'number') assert(Number.isFinite(value), `检查状态与画面数值 ${key}，${context}`)
    if (value && typeof value === 'object') {
      if (seen.has(value)) return
      seen.add(value)
    }
    return typeof value === 'bigint' ? String(value) : value
  })
}

function checkFrames(model, points, stageSize, params, onFrame) {
  const widths = [320, 950]
  for (const w of widths) {
    const box = stageSize(w), context = `${JSON.stringify(params)} · ${w}px`
    let index = 0
    function paint({time, note}, save) {
      const where = `t = ${time} · ${context}`
      const state = model.at(time), frame = model.draw(state, box)
      const before = snapshot(state, frame, where)
      const mark = note?.mark == null ? '' : note.mark(frame, state)
      if (note?.mark) assert(before === snapshot(state, frame, where), '标注修改了底图或状态，' + where)
      assert(filled(frame.svg) && typeof mark === 'string' && !invalid.test(frame.svg + mark), '检查画面与标注，' + where)
      if (save && note) onFrame?.({part: params.part, index: ++index, box, svg: frame.svg, mark})
      return before + '\n' + mark
    }
    const forward = points.map(p => paint(p, true))
    for (let i = points.length - 1; i >= 0; i--) {
      assert(forward[i] === paint(points[i], false), `反向跳帧结果不一致，t = ${points[i].time} · ${context}`)
    }
  }
  return points.length * widths.length
}

export function verify(lesson, stageSize, {hasImages = false, onFrame} = {}) {
  const {parts, inputs = {}} = lesson
  assert(lesson.original || hasImages, '请提供原题文字或原题图片')
  assert(!lesson.url || /^https?:\/\//.test(lesson.url), '来源应为网页链接')
  assert(parts[(lesson.initial ?? 1) - 1], '初始小问不存在')
  const defaults = {}
  for (const [key, field] of Object.entries(inputs)) {
    const value = field.initial ?? field.options[0]
    assert(key !== 'part' && field.label && field.options.length && field.options.includes(value), '参数无效：' + key)
    defaults[key] = value
  }

  const stats = {parts: parts.length, cases: 0, checks: 0, frames: 0}
  parts.forEach((part, index) => {
    assert(part.prompt && (parts.length === 1 || part.title), '缺少小问或标题')
    const {review} = part
    assert(review && typeof review.compare === 'function' && filled(review.source) !== filled(review.independent),
      `第 ${index+1} 问需提供 review.compare，并注明同题解析出处 source 或独立复核依据 independent`)
    if (part.solution !== undefined) checkSteps(part.solution, `第 ${index+1} 问原题解析`)
    assert(!review.url || /^https?:\/\//.test(review.url), '解析出处应为网页链接')
    function check(params, save) {
      const model = lesson.solve(params), points = samples(model)
      stats.checks += compare(review, model, params)
      stats.frames += checkFrames(model, points, stageSize, params, save)
      stats.cases++
    }
    const params = {...defaults, part: index + 1}
    check(params, onFrame)
    for (const key of part.inputs ?? []) {
      assert(inputs[key], '未定义参数：' + key)
      for (const v of inputs[key].options) if (v !== params[key]) check({...params, [key]: v})
    }
  })
  return stats
}

function paintColors(html, svg) {
  const root = html.match(/:root\s*\{([^}]+)\}/)?.[1] ?? ''
  const colors = new Map(Array.from(root.matchAll(/(--[\w-]+)\s*:\s*([^;]+)/g), m => [m[1], m[2].trim()]))
  return svg.replace(/var\((--[\w-]+)\)/g, (s, key) => colors.get(key) ?? s)
}

// 同一行对应同一关键帧。直接复用构建校验的画面，避免二次运行题目。
export function preview(html, frames) {
  const rows = new Map()
  for (const {part,index,box:{w,h},svg,mark} of frames) {
    const key = part+' · '+index
    if (!rows.has(key)) rows.set(key,[])
    rows.get(key).push(`<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${svg}${mark}</svg>`)
  }
  const body = [...rows].map(([key,[mobile,desktop]],i) =>
    `<g transform="translate(0 ${i*308})"><rect width="900" height="300" fill="var(--surface)"/>
${mobile}<g transform="translate(330 0) scale(.6)">${desktop}</g>
<path d="M325 0V300" stroke="var(--rule)"/><text x="335" y="296" fill="var(--minor)" font-size="10">${key}</text></g>`)
  return paintColors(html,`<svg xmlns="http://www.w3.org/2000/svg" width="900" height="${rows.size*308-8}" font-family="sans-serif" stroke-linecap="round" stroke-linejoin="round"><rect width="100%" height="100%" fill="var(--paper)"/>${body.join('')}</svg>`)
}

function exportFrames(dir, html, frames) {
  const pad = n => String(n).padStart(2, '0')
  mkdirSync(dir, {recursive: true})
  for (const {part, index, box: {w, h}, svg, mark} of frames) {
    const image = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" stroke-linecap="round" stroke-linejoin="round" font-family="sans-serif" font-weight="500">
<rect width="${w}" height="${h}" fill="var(--surface)"/>
<g id="base">${svg}</g><g id="overlay">${mark}</g>
</svg>`
    writeFileSync(join(dir, `${pad(part)}-${pad(index)}-${w}.svg`), paintColors(html,image))
  }
}

if (process.argv[1] && existsSync(process.argv[1]) && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [file, flag, dir, ...extra] = process.argv.slice(2)
  assert(/\.html$/i.test(file) && (!flag || flag === '--frames' && dir && !extra.length), '用法：node verify.mjs 课件.html [--frames 目录]')
  const html = readFileSync(file, 'utf8')
  // 复读已审阅的成品，保留原加载路径和装配逻辑，跳过播放器挂载。
  const script = html.match(/<script>([\s\S]+)\n\s*(mount\(lesson\)|mountBook\(catalog,loadQuestion\));?\s*<\/script>/)
  assert(script,'找不到课件入口')
  const single = script[2]==='mount(lesson)'
  const document = {
    createElement:()=>({remove(){}}),
    head:{append(tag) {
      assert(/^questions\/\d+\.js$/.test(tag.src),'无效的题目数据包')
      const name = join(dirname(file),tag.src)
      runInNewContext(readFileSync(name,'utf8'),{document:{currentScript:tag}},{filename:name})
      tag.onload()
    }}
  }
  const result = single ? '({lesson,stageSize})' : '({catalog,loadQuestion,stageSize})'
  const app = runInNewContext(script[1]+'\n;'+result,{document},{filename:file})
  const total = {parts:0,cases:0,checks:0,frames:0}
  const rows = single ? [{}] : app.catalog
  let failed = 0, shots = 0
  for (const [i,row] of rows.entries()) {
    if (row.failed) {failed++;continue}
    const {lesson,images} = single ? app : await app.loadQuestion(i)
    if (images) for (const path of images) {
      assert(path.startsWith('data:image/') || existsSync(join(dirname(file),path)),'原图缺失：'+path)
    }
    const hasImages = single ? /<img\b[^>]*\bsrc="data:image\//i.test(html.slice(0,script.index)) : !!images.length
    const frames = []
    const stats = verify(lesson,app.stageSize,{hasImages,onFrame:dir ? frame=>frames.push(frame) : undefined})
    for (const key of Object.keys(total)) total[key]+=stats[key]
    if (dir) exportFrames(single ? dir : join(dir,String(i+1).padStart(2,'0')),html,frames)
    shots+=frames.length
  }
  console.log([rows.length+' 题',total.parts+' 问',total.cases+' 组参数',total.checks+' 项对照',total.frames+' 帧往返校验'].join(' · '))
  if (dir) console.log(shots+' 张关键帧 · '+dir)
  if (failed) {console.error(failed+' 题未生成');process.exitCode=1}
}
