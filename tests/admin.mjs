import {api,register} from './auth.mjs'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
const account=await register('ROLE_JOB_SEEKER')
const id=Number(account.user.id)
assert(Number.isSafeInteger(id))
function role(value){
 execFileSync('docker',['compose','exec','-T','postgres','psql','-v','ON_ERROR_STOP=1','-U','postgres','portal','-c',
 "update users set role='"+value+"' where id="+id+" and email='"+account.data.email+"'"])
}
try{
 role('ROLE_ADMIN')
 const {jwt}=await api('/auth/login',null,{email:account.data.email,password:account.data.password})
 const owner=await register('ROLE_EMPLOYER')
 const company=await api('/companies',owner.jwt,{name:'Test company'})
 await api('/companies/'+company.id,jwt,{active:false},'PUT')
 await api('/jobs',owner.jwt,{title:'Test',description:'Test',companyId:company.id},'POST',403)
 await api('/companies/'+company.id,jwt,{active:true},'PUT')
 assert((await api('/admin/users',jwt)).some(x=>x.id===owner.user.id))
 for(const type of ['tag','skill','category']){
 const m=await api('/metadata',jwt,{name:'Test '+id,type})
 await api('/metadata/'+m.id,jwt,null,'DELETE')
 }
 await api('/admin/users/'+owner.user.id+'/SUSPENDED',jwt,null,'PUT')
 await api('/users/me',owner.jwt,null,'GET',401)
 await api('/admin/users/'+owner.user.id+'/ACTIVE',jwt,null,'PUT')
 await api('/users/me',owner.jwt)
 console.log('Admin users, company suspension, and job metadata passed')
}finally{role('ROLE_JOB_SEEKER')}
