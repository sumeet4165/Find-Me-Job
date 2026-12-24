import {api,register} from './auth.mjs'
import assert from 'node:assert/strict'
const {jwt}=await register('ROLE_JOB_SEEKER')
for(const task of ['match','search','resume','job','cover','screen']){
 const {text}=await api('/ai/'+task,jwt,{input:'Java developer role needs Java and SQL. Developer built a Java scheduling API. Looking for Java jobs.'})
 assert(text.length>1)
 console.log('Gemini '+task+' passed')
}
