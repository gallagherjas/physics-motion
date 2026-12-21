import {parentPort,workerData} from 'node:worker_threads'
import {compiler} from './compile.mjs'

const compile = compiler(workerData)
parentPort.on('message', task => {
  try { parentPort.postMessage(compile(task)) }
  catch (error) { parentPort.postMessage({error:error.message}) }
})
