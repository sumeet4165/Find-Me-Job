// Read-only check for a recent successful submission, including the asynchronous mail path.
import assert from 'node:assert/strict'
import {setTimeout as wait} from 'node:timers/promises'
const id=process.argv[2]
assert.match(id||'',/^[a-f0-9]{32}$/,'Pass a successful application trace ID')
const required=['Submit job application','Insert application record','Publish application event to Kafka',
 'Process application event from Kafka','Send notification to mail server']
for(let attempt=0;attempt<18;attempt++){
 const response=await fetch('http://127.0.0.1:8181/api/trace/'+id,{signal:AbortSignal.timeout(5000)})
 assert(response.ok)
 const rows=await response.json()
 const logs=rows.filter(r=>r.kind==='log')
 const spans=rows.filter(r=>r.kind==='span')
 const missing=required.filter(action=>!logs.some(l=>l.label.startsWith(action+' · Completed') &&
   spans.some(s=>s.span===l.span && s.service===l.service)))
 if(!missing.length){
   console.log('All five application, database, Kafka and mail events linked to their own spans.')
   console.log([...new Set(logs.map(l=>l.service))])
   break
 }
 if(attempt===17)throw Error('Missing linked events: '+missing.join(', '))
 await wait(5000)
}
