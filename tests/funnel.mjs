import {api,register} from './auth.mjs'
import assert from 'node:assert/strict'
const {jwt}=await register('ROLE_EMPLOYER')
const {text}=await api('/ai/insights',jwt,{input:'Open roles 3, views 50, applications 10, waiting for review 5.'})
assert(text.length>10)
console.log('Aggregate funnel insights passed')
