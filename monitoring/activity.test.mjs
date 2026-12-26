import assert from 'node:assert/strict'
import {activity} from './activity.mjs'
const trace='a'.repeat(32), span='b'.repeat(16)
const line='INFO [eye=/] c.s.trace.ActivityLog : FMJ activity ['+trace+' / '+span+'] Submit job application | Completed HTTP 200 | 22 ms'
const log=activity(line)
assert.equal(log.body.stringValue,'Submit job application · Completed HTTP 200 · 22 ms')
assert.equal(log.traceId,trace)
assert.equal(log.spanId,span)
assert.equal(activity(line.replace('Completed HTTP 200','Rejected HTTP 409')).severityNumber,13)
assert.equal(activity(line.replace('Completed HTTP 200','Failed')).severityNumber,17)
for(const bad of [line+' private',line.replace(trace,'oops'),line.replace('Submit job application','Resume data'),line.replace('ActivityLog','Other')])assert.equal(activity(bad),null)
console.log('Activity formatting, severity, correlation and redaction passed')
