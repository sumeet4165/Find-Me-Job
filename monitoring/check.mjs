import {randomBytes} from 'node:crypto'
const id = randomBytes(16).toString('hex')
const url = new URL(process.argv[2] ? '/api/jobs' : '/jobs', process.argv[2] || 'http://127.0.0.1:8080')
const response = await fetch(url,{headers:{traceparent:'00-'+id+'-'+randomBytes(8).toString('hex')+'-01'}, signal:AbortSignal.timeout(15000)})
console.log(url.href, response.status, id)
if (!response.ok) process.exit(1)
await response.arrayBuffer()
for (let n=0;n<25;n++){
  await new Promise(resolve=>setTimeout(resolve,1000))
  const rows=await (await fetch('http://127.0.0.1:8181/api/trace/'+id)).json()
  const services=new Set(rows.map(row=>row.service))
  if(services.has('fmj-job') && services.has('fmj-gateway')){
    console.log('Confirmed linked trace', [...services])
    process.exit(0)
  }
}
throw Error('Missing linked spans. Check tunnel, agent and collector.')
