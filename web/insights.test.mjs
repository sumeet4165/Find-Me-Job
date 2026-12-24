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
