import worker from '../worker.mjs'

export function onRequest({request,env,waitUntil}) {
  return worker.fetch(request,env,{waitUntil})
}
