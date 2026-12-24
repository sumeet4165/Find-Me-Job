import {api} from './auth.mjs'
import {job,resume,seeker,employer} from './domain.mjs'
import assert from 'node:assert/strict'
const saved=await api('/saved/'+job.id,seeker,{},'POST')
await api('/saved/'+saved.id,seeker,null,'DELETE')
const data={jobId:job.id,resumeId:resume.id,cover:'Test'}
const app=await api('/applications',seeker,data)
await api('/applications',seeker,data,'POST',409)
const path='/applications/'+app.id
await api(path+'/notes',employer,{text:'Check Java'})
await api(path+'/notes',seeker,null,'GET',403)
assert.equal((await api(path+'/notes',employer))[0].data.text,'Check Java')
await api(path+'/Interview',employer,null,'PUT')
assert.equal((await api('/applications',seeker))[0].data.status,'Interview')
console.log('Saved jobs, application submission, review and notes passed')
if(process.env.TEST_AI){
 const result=await api('/ai/match',seeker,{input:'Job needs Java and SQL. Candidate has Java.'})
 assert.match(result.text,/SQL/i)
 console.log('Live Gemini skill comparison passed')
}
