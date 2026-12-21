import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {mkdirSync, readFileSync, renameSync, rmSync, writeFileSync} from 'node:fs'
import {dirname, extname, resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {Script, createContext} from 'node:vm'
import {preview, verify} from './verify.mjs'

const root = fileURLToPath(new URL('..',import.meta.url))
const load = createRequire(import.meta.url)
// 优先用独立安装，仓库内直接复用组件库的构建工具。
const esbuild = load(load.resolve('esbuild',{paths:[
  root, resolve(root,'../../../packages/video-components'), resolve('packages/video-components')
]}))
const options = {target:'es2022',minify:true,charset:'utf8',legalComments:'none'}
export const template = readFileSync(resolve(root,'assets/player.html'),'utf8')
export function runtime() {
  const built = esbuild.buildSync({...options,entryPoints:[resolve(root,'assets/index.js')],
    bundle:true,write:false,platform:'browser',format:'iife',globalName:'Physics'})
  return built.outputFiles[0].text+'\nconst {stageSize} = Physics\n'
}

export function write(file,data) {
  mkdirSync(dirname(file),{recursive:true})
  const tmp = file+'.'+process.pid+'.tmp'
  writeFileSync(tmp,data,{flag:'wx'})
  try { renameSync(tmp,file) }
  catch (error) { rmSync(tmp,{force:true}); throw error }
}

export function imageType(file) {
  const type = {'.png':'png','.jpg':'jpeg','.jpeg':'jpeg','.webp':'webp'}[extname(file).toLowerCase()]
  assert(type,'请提供 PNG、JPEG 或 WebP 原题图片')
  return type
}

function factory(source,file,names) {
  if (/\.json$/i.test(file)) {
    const data = JSON.parse(source)
    return 'p=>p.defineLesson('+JSON.stringify(data)+')'
  }
  assert(/\.(?:m?js)$/i.test(file),'题目文件应为 .js、.mjs 或 .json')
  if (/^\s*(?:import\s|import\{|export\s)/m.test(source)) {
    const {code} = esbuild.transformSync(source,{...options,format:'cjs',sourcefile:file})
    // 把模块局部变量隔开，压缩器可以自由重命名，不会遮蔽组件库引用。
    return 'p=>{const out={exports:{}};((module,require)=>{\n'+code+
      '\n})(out,id=>{if(id==="physics-motion")return p;throw Error("未注册的组件库 "+id)});return p.defineLesson(out.exports.default)}'
  }
  // 旧版全局函数题仅在装载时接入同一套共享组件。
  return '({'+names+'})=>{return (()=>{\n'+source+'\nreturn lesson})()}'
}

export function compiler(library) {
  const base = new Script(library+'\nObject.freeze(Physics)')
  return ({file,source,hasImages,sheet}) => {
    const context = createContext()
    const api = base.runInContext(context)
    const code = factory(source.replace(/^\uFEFF/,''),file,Object.keys(api).join(','))
    const lesson = new Script('('+code+')(Physics)',{filename:file}).runInContext(context)
    assert(lesson?.parts,'题目需默认导出课件')
    const frames = []
    const stats = verify(lesson,api.stageSize,{hasImages,onFrame:sheet ? f=>frames.push(f) : undefined})
    const references = lesson.parts.map(({review})=>review.source || review.independent)
    return {code,name:lesson.source,stats,references,svg:sheet ? preview(template,frames) : undefined}
  }
}

export function page(code) {
  return template.replace('/* lesson */',()=>code.replace(/<\/script/gi,'<\\/script'))
}
