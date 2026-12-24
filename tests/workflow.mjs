import {api} from './auth.mjs'
import {job,employer,seeker,resume} from './domain.mjs'
import assert from 'node:assert/strict'
const cv='/resumes/'+resume.id
const data={name:'Sample',experience:[{title:'Engineering',description:'Java API'}],skills:[{name:'Java'}],template:'Classic'}
assert.equal((await api(cv,seeker,data,'PUT')).data.score,30)
const key=(await api(cv+'/visibility/true',seeker,null,'PUT')).data.shareId
const pub='/resumes/public/'+key
assert.equal((await api(pub)).experience[0].description,'Java API')
const form={jobId:job.id,resumeId:resume.id,expectedSalary:'75000',availableFrom:'2029-05-23'}
const item=await api('/applications',seeker,form)
assert(!item.data.resume.shareId)
await api(cv+'/visibility/false',seeker,null,'PUT')
await api(pub,null,null,'GET',404)
const path='/applications/'+item.id
const interview=new Date(Date.now()+86400000).toISOString()
const result=await api(path+'/Interview',employer,{interview,note:'Private'},'PUT')
assert.equal(result.data.history[1].interview,interview)
const retry=await api(path+'/Interview',employer,{interview,note:'Private'},'PUT')
assert.deepEqual(retry.data.history,result.data.history)
assert.equal((await api(path+'/notes',employer)).length,1)
assert(!JSON.stringify(result).includes('Private'))
assert.equal((await api(path+'/notes',employer))[0].data.text,'Private')
await api(path+'/review/evidence',employer,{summary:'Java evidence'},'PUT')
assert((await api('/applications/reviews',employer)).some(r=>r.owner===item.id))
await api('/applications/reviews',seeker,null,'GET',403)
assert((await api('/applications/alerts',seeker)).some(a=>!a.data.seen))
await api('/applications/alerts/read',seeker,null,'PUT')
assert((await api('/applications/alerts',seeker)).every(a=>a.data.seen))
await api(path+'/Withdrawn',employer,null,'PUT',403)
await api(path+'/Withdrawn',seeker,null,'PUT')
await api(path+'/Hired',employer,null,'PUT',409)
console.log('Resume sharing, revocation, status timeline, notes, interview, review, alerts and withdrawal passed')
