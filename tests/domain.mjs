import {api,register} from './auth.mjs'
import assert from 'node:assert/strict'
export const employer=(await register('ROLE_EMPLOYER')).jwt
export const seeker=(await register('ROLE_JOB_SEEKER')).jwt
const other=(await register('ROLE_JOB_SEEKER')).jwt
const company=await api('/companies',employer,{name:'Automation '+Date.now()})
const post={title:'Java developer',description:'Build Spring APIs',companyId:company.id,location:'Pune',skills:'Java, SQL'}
export const job=await api('/jobs',employer,post)
await api('/jobs',seeker,post,'POST',403)
await api('/jobs',(await register('ROLE_EMPLOYER')).jwt,post,'POST',403)
assert((await api('/jobs?location=pune&q=java')).some(x=>x.id===job.id))
export const resume=await api('/resumes',seeker,{name:'CV',skills:'Java'})
assert.equal(resume.data.score,20)
await api('/resumes/'+resume.id,other,null,'GET',403)
const second=await api('/resumes',seeker,{name:'CV 2'})
await api('/resumes/'+second.id+'/default',seeker,null,'PUT')
assert.equal((await api('/resumes/'+resume.id,seeker)).data.primary,false)
await api('/resumes/'+second.id,seeker,null,'DELETE')
assert.equal((await api('/resumes/'+resume.id,seeker)).data.primary,true)
console.log('Companies, jobs and resumes passed')
