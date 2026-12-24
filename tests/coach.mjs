import {api,register} from './auth.mjs'
import assert from 'node:assert/strict'
const {jwt}=await register('ROLE_JOB_SEEKER')
for(const task of ['filters','feedback','gap','recommend','tips','requirements','responsibilities','benefits']){
 const {text}=await api('/ai/'+task,jwt,{input:'Remote Java developer jobs over 50000. Resume: Built Java APIs. Catalog: job id 3 Java and SQL developer.'})
 if(['filters','feedback','gap','recommend'].includes(task)){
 const obj=JSON.parse(text)
 assert(obj[({filters:'q',feedback:'score',gap:'matching',recommend:'matches'})[task]]!==undefined)
 }
 assert(text.length>5)
 console.log(task,'passed')
}
