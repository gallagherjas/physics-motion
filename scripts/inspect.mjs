import * as library from '../assets/index.js'

const names = process.argv.slice(2)
const keys = names.length ? names : Object.keys(library)
const available = keys.filter(k=>Object.hasOwn(library,k))
if (names.length) console.log("import {"+available.join(', ')+"} from 'physics-motion'\n")
for (const k of keys) {
  if (!Object.hasOwn(library,k)) {
    console.error('未找到 '+k+'。省略名称可列出所有组件。')
    process.exitCode=1
    continue
  }
  const value = library[k]
  const signature = typeof value==='function'
    ? String(value).match(/^(?:async )?function\s+(\w+\s*\(.*?\))\s*\{/s)?.[1]?.replace(/\s+/g,' ')
    : k+' · '+Object.keys(value).join('、')
  console.log(signature?.replace(/^\w+(?=\()/,k) ?? k)
}
