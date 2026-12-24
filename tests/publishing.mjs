import {api,register} from './auth.mjs'
import assert from 'node:assert/strict'
const {jwt}=await register('ROLE_EMPLOYER')
const c=await api('/companies',jwt,{name:'Publisher',logo:'data:image/jpeg;base64,AA=='})
const body={companyId:c.id,status:'Draft',title:'Engineer'}
const draft=await api('/jobs',jwt,body)
const path='/jobs/'+draft.id
await api(path,null,null,'GET',404)
assert(!(await api('/jobs')).some(j=>j.id===draft.id))
assert((await api('/jobs/mine',jwt)).some(j=>j.id===draft.id))
const published={...body,status:'Open',description:'Testing',salaryMin:40000,salaryMax:90000,requirements:'Java',benefits:'Insurance'}
await api(path,jwt,{...published,salaryMin:120000},'PUT',400)
await api(path,jwt,published,'PUT')
await Promise.all([1,2,3].map(()=>api(path+'/view',null,{})))
assert.equal((await api(path)).data.views,3)
assert.equal((await api(path,jwt,{...published,views:77},'PUT')).data.views,3)
const image='data:image/jpeg;base64,'+'A'.repeat(32000)
assert.equal((await api('/users/me',jwt,{fullName:'Upload check',profileImage:image},'PUT')).profileImage,image)
console.log('Draft privacy, publication, concurrent views, salary and profile image passed')
