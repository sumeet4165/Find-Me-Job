import assert from 'node:assert/strict'
import {metrics} from './src/insights.js'
const apps=['Submitted','Interview','Rejected','Withdrawn'].map((status,id)=>({id,created:new Date(),data:{status}}))
const m=metrics(apps,[{owner:1,created:new Date()}])
assert.equal(m.today,4)
assert.equal(m.coverage,50)
assert.equal(m.queue[0].id,0)
assert.equal(m.reviewedToday,1)
assert.equal(metrics([]).coverage,0)
console.log('Coverage, open queue, daily counts and empty dashboard passed')
import {generateWithRetry} from './src/retry.js'
for(const status of [200,400,429,502,503,504]){
 let calls=0
 const result=await generateWithRetry(async()=>({status:++calls===1?status:200}))
 const transient=[502,503,504].includes(status)
 assert.equal(calls,transient?2:1)
 assert.equal(result.status,transient?200:status)
}
console.log('Transient retry with quota and validation exclusions passed')
