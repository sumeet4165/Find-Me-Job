// Opt-in deployment smoke test, using only synthetic identities and the internal mail sandbox.
import assert from 'node:assert/strict'
import {origin} from '../web/test-target.mjs'
import {api,register} from '../tests/auth.mjs'
import {pdf} from '../web/src/resumeData.js'
import {setTimeout as wait} from 'node:timers/promises'
assert.equal(process.env.TEST_AZURE,'1')
process.env.API=origin+'/api'
const eye='http://127.0.0.1:8181/api'
await fetch(eye+'/health').then(r=>assert(r.ok))
const employer=(await register('ROLE_EMPLOYER')).jwt
const {jwt:user,user:applicant}=await register('ROLE_JOB_SEEKER')
const company=await api('/companies',employer,{name:'Trace QA '+Date.now()})
const job=await api('/jobs',employer,{title:'Tracing QA '+Date.now(),companyId:company.id,location:'Pune',description:'Synthetic verification',skills:'Java'})
async function request(path,token,method='GET',body,content='application/json'){
 const res=await fetch(process.env.API+path,{method,headers:{Authorization:'Bearer '+token,'Content-Type':content},body})
 assert.equal(res.status,200,path+' HTTP '+res.status)
 return res
}
async function trace(res,required){
 const id=res.headers.get('x-trace-id')
 assert.match(id||'',/^[a-f0-9]{32}$/)
 let rows
 for(let n=0;n<35;n++){
   rows=(await (await fetch(eye+'/trace/'+id)).json()).filter(r=>r.kind==='span')
   if(required.every(service=>rows.some(r=>r.service==='fmj-'+service)) &&
      rows.every(r=>!r.parent||rows.some(p=>p.span===r.parent)))break
   await wait(1000)
 }
 console.log(id,rows.map(r=>r.service+' '+r.label+' '+r.status).join('\n'))
 for(const name of required)assert(rows.some(r=>r.service==='fmj-'+name),'missing '+name)
 assert.equal(rows.filter(r=>!r.parent).length,1)
 assert.equal(rows.find(r=>!r.parent).service,'fmj-gateway')
 for(const row of rows){
   assert(!row.failed,row.label)
   if(row.parent)assert(rows.some(r=>r.span===row.parent),'missing parent '+row.label)
 }
 return rows
}
try{
 const doc=Buffer.from((await pdf({name:'Synthetic QA',skills:'Java, SQL'})).output('arraybuffer'))
 const resume=await (await request('/resumes/upload?name=TraceQA.pdf',user,'POST',doc,'application/octet-stream')).json()
 const save=await request('/saved/'+job.id,user,'POST','{}')
 const saved=await save.json()
 await api('/saved/'+saved.id,user,null,'DELETE')
 const history=await request('/ai/history',user)
 await history.arrayBuffer()
 const data={jobId:job.id,resumeId:resume.id,cover:'Synthetic QA'}
 const submit=await request('/applications',user,'POST',JSON.stringify(data))
 const app=await submit.json()
 console.log('Submitted',app.id,'Trace',submit.headers.get('x-trace-id'))
 const path='/applications/'+app.id
 assert.equal(app.data.status,'Submitted')
 assert.equal(app.owner,applicant.id)
 assert((await api('/applications/alerts',user)).some(a=>!a.data.seen))
 assert((await api('/applications/alerts',employer)).some(a=>!a.data.seen))
 assert.deepEqual(Buffer.from(await (await request(path+'/document',employer)).arrayBuffer()),doc)
 await api('/applications',user,data,'POST',409)
 await api(path+'/notes',employer,{text:'Synthetic QA'})
 await api(path+'/notes',user,null,'GET',403)
 await api(path+'/Interview',employer,null,'PUT')
 assert.equal((await api('/applications',user)).find(a=>a.id===app.id).data.status,'Interview')
 const rows=await trace(submit,['gateway','application','user','job','company','resume','notification'])
 const find=name=>rows.find(r=>r.label===name)
 assert(find('PostgreSQL INSERT application'))
 assert(rows.some(r=>r.service==='fmj-resume' && r.label.includes('document')))
 assert.equal(find('application-events process').parent,find('application-events publish').span)
 assert.equal(find('SMTP send').parent,find('application-events process').span)
 await trace(save,['gateway','preference','user'])
 await trace(history,['gateway','ai','user'])
 console.log('Tracing and application checks passed')
}finally{
 await api('/jobs/'+job.id,employer,{...job.data,status:'Draft'},'PUT')
 await api('/jobs/'+job.id,null,null,'GET',404)
 console.log('QA job returned to draft',job.id)
}
