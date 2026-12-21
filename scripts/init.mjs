import {existsSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs'
import {dirname, join} from 'node:path'
import {presets} from '../assets/quick.js'

const [dir, ...modes] = process.argv.slice(2)
const types = [...Object.keys(presets), 'scene', 'custom']
if (!modes.length || modes.some(mode => !types.includes(mode))) {
  console.log('用法：node init.mjs 工作目录 类型 [更多类型...]\n类型：'+types.join('、'))
  process.exit(dir === '--help' ? 0 : 1)
}

const json = data => JSON.stringify(data,null,2)+'\n'
function template(mode) {
  if (!Object.hasOwn(presets,mode))
    return readFileSync(new URL('../assets/templates/'+mode+'.js',import.meta.url),'utf8')
  return json({preset:mode, source:'', stem:'',
    prompt:'', params:Object.fromEntries(presets[mode].params.map(name=>[name,null])),
    notes:{}, review:{source:'', expected:{}}})
}

const batch = modes.length > 1
const files = new Map()
const plan = modes.map((mode,i) => {
  const prefix = batch ? String(i+1).padStart(2,'0')+'/' : ''
  const input = prefix+'题目.'+(Object.hasOwn(presets,mode) ? 'json' : 'js')
  files.set(join(dir,input), template(mode))
  return {name:'第 '+(i+1)+' 题', input, images:[]}
})
if (batch) files.set(join(dir,'清单.json'),json(plan))

// 先检查整个批次，再独占创建，避免覆盖已开工的题。
for (const file of files.keys()) {
  if (existsSync(file)) throw new Error('文件已存在，沿用现有文件或另选目录：'+file)
}
for (const [file,content] of files) {
  mkdirSync(dirname(file),{recursive:true})
  writeFileSync(file,content,{flag:'wx'})
  console.log(file)
}
if (!batch) console.log(files.values().next().value)
