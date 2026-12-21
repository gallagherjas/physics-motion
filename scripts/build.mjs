import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {existsSync,readFileSync,unlinkSync} from 'node:fs'
import {once} from 'node:events'
import {availableParallelism} from 'node:os'
import {dirname,extname,join,resolve} from 'node:path'
import {parseArgs} from 'node:util'
import {Worker} from 'node:worker_threads'
import {compiler,imageType,page,runtime,write} from './compile.mjs'

const {values,positionals:[list,...args]} = parseArgs({allowPositionals:true,
  options:{jobs:{type:'string'},match:{type:'boolean'},preview:{type:'string'}}})
const jobs = Number(values.jobs ?? Math.min(5,availableParallelism()))
assert(Number.isSafeInteger(jobs) && jobs > 0,'--jobs 应为正整数')
assert(list && args.length,'用法：node build.mjs 题目或清单 输出.html或目录 [题图 ...] [--jobs 数量] [--preview 文件或目录]')
const data = /\.json$/i.test(list) ? JSON.parse(readFileSync(list,'utf8').replace(/^\uFEFF/,'')) : null
const manifest = Array.isArray(data)
const local = path => resolve(dirname(list),path)
const plan = manifest ? data : [{input:resolve(list),images:args.slice(1).map(path=>resolve(path))}]
assert(plan.length, '清单应为非空数组')
assert(!values.match || manifest, '原图匹配需要题库清单')
assert(!manifest || values.match || args.length===1,'批量题图请登记在清单中')
if (values.preview && !manifest) assert(/\.svg$/i.test(values.preview),'单题预览应为 SVG 文件')
const hash = data => createHash('sha256').update(data).digest('hex')
const digest = file => hash(readFileSync(file))

const groupSize = 32
if (values.match) {
  const key = args.map(digest).join()
  const matches = plan.filter(job => {
    if (job?.images?.length !== args.length) return false
    try { return job.images.map(local).map(digest).join() === key }
    catch (error) { console.error(error.message); return false }
  }).map(job=>({...job,input:typeof job.input==='string' ? local(job.input) : job.input,images:job.images.map(local)}))
  console.log(JSON.stringify(matches,null,2))
} else {
  await buildAll(resolve(args[0]))
}

function cached(file,expected) {
  return expected && existsSync(file) && digest(file)===expected
}

// 按题缓存校验结果，按组写入。记录边界由构建器写出，无需执行上次构建的题目代码。
function restore(dir,previous) {
  const found = new Map()
  for (const [index,group] of (previous.groups ?? []).entries()) {
    const out = join(dir,'questions',index+'.js')
    if (!cached(out,group.sum)) continue
    const text = readFileSync(out,'utf8')
    for (const {key,start,end,preview,name} of group.rows)
      found.set(key,{data:text.slice(start,end),preview,name})
  }
  return found
}

function saveGroups(dir,records,previous) {
  const groups = []
  for (let i=0;i<records.length;i+=groupSize) {
    const rows = [], file = join(dir,'questions',groups.length+'.js')
    let text = 'document.currentScript.records = [\n'
    for (const record of records.slice(i,i+groupSize)) {
      if (!record) { text+='null,\n'; continue }
      const {key,data,preview,name} = record
      const start = text.length
      text+=data
      rows.push({key,start,end:text.length,preview,name})
      text+=',\n'
    }
    text+=']\n'
    const sum = hash(text)
    if (!cached(file,sum)) write(file,text)
    groups.push({sum,rows})
  }
  for (let n=groups.length;n<(previous.groups?.length ?? 0);n++) {
    const file = join(dir,'questions',n+'.js')
    if (cached(file,previous.groups[n].sum)) unlinkSync(file)
  }
  return groups
}

// 固定数量的执行线程消费整个批次，每个题目在独立上下文中校验。
async function checkAll(tasks,lib,threads) {
  const pending = tasks.values()
  async function worker() {
    const thread = threads>1 ? new Worker(new URL('./worker.mjs',import.meta.url),{workerData:lib}) : null
    const compile = thread ? async task=>{
      thread.postMessage(task)
      const [result] = await once(thread,'message')
      return result
    } : compiler(lib)
    try {
      for (const task of pending) {
        try {
          const {file,source,images,items} = task
          const result = await compile({file,source,hasImages:!!images.length,sheet:!!values.preview})
          if (result.error) throw new Error(result.error)
          if (!manifest) {
            result.references.forEach((ref,i)=>console.log('第 '+(i+1)+' 问 · '+ref))
            console.log(result.stats.checks+' 项对照 · '+result.stats.frames+' 帧')
          }
          task.name = result.name
          if (values.preview) {
            for (const {sheet} of items) write(sheet,result.svg)
            task.preview = hash(result.svg)
          }
          task.data = '['+result.code+','+JSON.stringify(images)+']'
        } catch (error) { task.error = error }
      }
    } finally { await thread?.terminate() }
  }
  await Promise.all(Array.from({length:threads},worker))
}

async function buildAll(dir) {
  const portable = /\.html$/i.test(dir)
  const start = performance.now(), lib = runtime()
  const revision = hash(lib+['compile','verify','build','worker'].map(
    name=>digest(new URL('./'+name+'.mjs',import.meta.url))).join())
  const cache = join(dir,'.physics-motion.json')
  let previous = {}
  try { if (!portable) previous = JSON.parse(readFileSync(cache,'utf8')) ?? {} }
  catch (error) { if (error.code!=='ENOENT' && !(error instanceof SyntaxError)) throw error }
  const found = previous.revision===revision ? restore(dir,previous) : new Map()
  const rows = plan.map((job,i)=>({name:String(job?.name || '第 '+(i+1)+' 题')}))
  const media = new Map(), unique = new Map(), embedded = new Map()
  function picture(file) {
    if (media.has(file)) return media.get(file)
    const type = imageType(file), bytes = readFileSync(file), sum = hash(bytes)
    const name = 'images/'+sum+'.'+type, out = join(dir,name)
    if (portable) embedded.set(name,'data:image/'+type+';base64,'+bytes.toString('base64'))
    else if (!cached(out,sum)) write(out,bytes)
    media.set(file,name)
    return name
  }

  function fail(i,error) {
    rows[i].failed = true
    console.error('第 '+(i+1)+' 题（'+rows[i].name+'）失败：'+error.message)
  }
  for (const [i,job] of plan.entries()) {
    try {
      const inline = job.input && typeof job.input==='object'
      const file = inline ? (i+1)+'.json' : local(job.input)
      const source = inline ? JSON.stringify(job.input) : readFileSync(file,'utf8')
      const images = (job.images ?? []).map(p=>picture(local(p)))
      const key = hash(JSON.stringify([extname(file),source,images]))
      const sheet = values.preview && (manifest ? resolve(values.preview,String(i+1).padStart(2,'0')+'.svg') : resolve(values.preview))
      if (!unique.has(key)) unique.set(key,{key,images,file,source,items:[]})
      unique.get(key).items.push({i,sheet})
    } catch (error) { fail(i,error) }
  }
  const tasks = []
  for (const task of unique.values()) {
    const old = found.get(task.key)
    if (old && task.items.every(({sheet})=>!sheet || cached(sheet,old.preview))) Object.assign(task,old)
    else tasks.push(task)
  }
  const threads = Math.min(tasks.length,jobs,availableParallelism())
  await checkAll(tasks,lib,threads)
  const records = []
  for (const task of unique.values()) {
    const slot = task.items[0].i
    for (const {i} of task.items) {
      if (task.error) fail(i,task.error)
      else {
        rows[i].slot = slot
        if (!plan[i].name && task.name) rows[i].name = task.name
      }
    }
    if (!task.error) records[slot] = task
  }
  if (!manifest && rows[0].failed) {process.exitCode=1;return}
  const output = portable ? dir : join(dir,'index.html')
  let loader
  if (portable) {
    loader = 'const records = ['+records.map(r=>r.data).join(',\n')+']\n'+
      'const pictures = '+JSON.stringify(Object.fromEntries(embedded))+'\n'+
      'function loadQuestion(i){const [create,paths]=records[catalog[i].slot];return {lesson:create(Physics),images:paths.map(path=>pictures[path])}}'
  } else {
    const groups = saveGroups(dir,records,previous)
    write(cache,JSON.stringify({revision,groups}))
    loader = readFileSync(new URL('../assets/book.js',import.meta.url),'utf8')+
      '\nconst loadQuestion = questionLoader(catalog,'+groupSize+')'
  }
  const book = page(lib+'const catalog = '+JSON.stringify(rows)+'\n'+loader+'\n')
  if (!cached(output,hash(book))) write(output,book)
  const failed = rows.filter(row=>row.failed).length
  console.log('共 '+rows.length+' 题 · 失败 '+failed+' · 本次构建 '+tasks.length+' · 并发 '+threads+
    ' · '+Math.round(performance.now()-start)+' ms · '+output)
  if (failed) process.exitCode=1
}
