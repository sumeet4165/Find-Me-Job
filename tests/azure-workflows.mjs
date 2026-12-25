// Synthetic data only. Close only jobs created by this run.
import {origin,demoFile} from '../web/test-target.mjs'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
assert.equal(process.env.TEST_AZURE,'1')
process.env.API=origin+'/api'
const {api,register}=await import('./auth.mjs')
const suite=process.argv[2]
assert(['publishing','apply','workflow','documents','render','admin'].includes(suite))
const original=globalThis.fetch
const created=new Map()
globalThis.fetch=async (url,opts)=>{
 const res=await original(url,opts)
 if(String(url)===process.env.API+'/jobs' && opts?.method==='POST' && res.ok){
  const job=await res.clone().json()
  created.set(job.id,{jwt:opts.headers.Authorization.slice(7),data:job.data})
 }
 return res
}
try {
 if(suite==='admin'){
  const email='admin@demo.findmejob.test'
  const {jwt}=await api('/auth/login',null,{email,password:JSON.parse(readFileSync(demoFile))[email]})
  const owner=await register('ROLE_EMPLOYER')
  const company=await api('/companies',owner.jwt,{name:'QA '+owner.user.id})
  await api('/companies/'+company.id,jwt,{active:false},'PUT')
  await api('/jobs',owner.jwt,{title:'Test',description:'Test',companyId:company.id},'POST',403)
  assert((await api('/admin/users',jwt)).some(x=>x.id===owner.user.id))
  for(const type of ['tag','skill','category']){
   const m=await api('/metadata',jwt,{name:'QA '+owner.user.id,type})
   await api('/metadata/'+m.id,jwt,null,'DELETE')
  }
  await api('/admin/users/'+owner.user.id+'/SUSPENDED',jwt,null,'PUT')
  await api('/users/me',owner.jwt,null,'GET',401)
  await api('/admin/users/'+owner.user.id+'/ACTIVE',jwt,null,'PUT')
  await api('/users/me',owner.jwt)
  console.log('Admin controls passed')
 }else await import(suite==='render'?'../web/render.test.mjs':'./'+suite+'.mjs')
}finally{
 globalThis.fetch=original
 for(const [id,{jwt,data}] of created){
  await api('/jobs/'+id,jwt,{...data,status:'Draft'},'PUT')
  await api('/jobs/'+id,null,null,'GET',404)
  console.log('Test posting returned to draft',id)
 }
}
