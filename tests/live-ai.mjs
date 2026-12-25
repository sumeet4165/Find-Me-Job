import fs from 'node:fs'
import assert from 'node:assert/strict'
import {setTimeout as pause} from 'node:timers/promises'
import {api,register} from './auth.mjs'
assert(process.env.LIVE_AI==='1' && process.env.API,'Set LIVE_AI=1 and API for synthetic checks')
assert(['https://findmejob-4165.koreacentral.cloudapp.azure.com/api','http://127.0.0.1:5173/api'].includes(process.env.API),'Unexpected demo API origin')
const vault=JSON.parse(fs.readFileSync(process.env.DEMO_FILE||'.env.demo'))
async function login(alias){
 const email=alias+'@demo.findmejob.test'
 return (await api('/auth/login',null,{email,password:vault[email]})).jwt
}
const admin=await login('admin'), employer=await login('employer')
const stats=()=>api('/ai/metrics',admin)
const start=await stats()
const {jwt}=await register('ROLE_JOB_SEEKER')
const cv='Built a Java Spring Boot API with PostgreSQL. Reduced latency by 25%. Target role: Java backend engineer with Kafka.'
const tasks={coach:'Give one practical Java interview preparation tip.',filters:'Remote Java jobs over 50000',feedback:cv,recommend:cv,tips:cv,job:cv,requirements:cv,responsibilities:cv,benefits:cv,screen:cv,insights:'3 openings, 50 views, 10 applications, 5 in review.',match:cv,search:'Show Java positions'}
async function stream(task,input,token,localOnly=false){
 const res=await fetch(process.env.API+'/ai/stream/'+task,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({input,localOnly})})
 assert.equal(res.status,200)
 const events=(await res.text()).trim().split('\n').map(s=>JSON.parse(s))
 const err=events.find(e=>e.error)
 if(err)throw Error(err.error)
 assert.equal(events.at(-1).state,'done')
 assert(events.some(e=>e.delta?.trim()))
 return events.find(e=>e.source)?.source
}
try{
 for(const q of ['Show my saved jobs','Find remote Java openings I haven’t applied to','Summarize my application statuses'])assert.equal(await stream('coach',q,jwt,true),'Local')
 assert.equal((await api('/ai/history',jwt)).length,6)
 await api('/ai/history',jwt,null,'DELETE')
 assert.equal((await stats()).provider,start.provider)
 console.log('Local lookups and history passed')
 for(const task of process.argv.length>2?process.argv.slice(2):Object.keys(tasks)){
  const input=tasks[task]
  assert(input)
  const token=['job','requirements','responsibilities','benefits','screen','insights'].includes(task)?employer:jwt
  try{
   if(['coach','tips','job','requirements','responsibilities','benefits'].includes(task)){
    const source=await stream(task,input,token)
    if(task==='coach'){
     assert.equal(source,'Gemini')
     assert.equal(await stream(task,input,token),'Cached')
    }
   }else{
    const {text}=await api('/ai/'+task,token,{input})
    assert(text.trim())
    const key={filters:'q',feedback:'score',recommend:'matches'}[task]
    if(key)assert(Object.hasOwn(JSON.parse(text),key))
   }
   console.log(task,'passed')
  }catch(e){
   console.error(task,e.message)
   process.exitCode=1
   if(/quota|429|limit|throttl/i.test(e.message))break
  }
  await pause(13000)
 }
}finally{
 await api('/ai/history',jwt,null,'DELETE')
 const end=await stats()
 for(const k of ['provider','cached','failures'])console.log(k,end[k]-start[k])
}
