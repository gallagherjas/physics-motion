// 本地直接打开时用普通脚本读取分组，避免 file:// 对 fetch 和外部模块的限制。
// 只保留最近一组工厂，选中某题后才创建它的模型。
function questionLoader(rows,size) {
  let group, pending
  function read(n) {
    return new Promise((resolve,reject) => {
      const script = document.createElement('script')
      script.src = 'questions/'+n+'.js'
      script.onload = () => { resolve(script.records); script.remove() }
      script.onerror = () => {
        script.remove()
        reject(new Error('题目加载失败，请检查课件目录是否完整'))
      }
      document.head.append(script)
    })
  }
  return async index => {
    const slot = rows[index].slot, n = Math.floor(slot/size)
    if (n!==group) {group=n; pending=read(n)}
    const request = pending
    try {
      const [create,images] = (await request)[slot%size]
      return {lesson:create(Physics),images}
    } catch (error) {
      if (pending===request) group=undefined
      throw error
    }
  }
}
