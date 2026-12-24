import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
const base=process.env.API || 'http://localhost:5001'
export async function api(path,token,body,method=body?'POST':'GET',status=200){
 const r=await fetch((process.env.API || (/^\/(auth|users|admin)/.test(path)?base:"http://localhost:5002"))+path,{method,headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:body?JSON.stringify(body):undefined})
 const text=await r.text()
 assert.equal(r.status,status,method+' '+path+' '+r.status+' expected '+status)
 return text && r.ok ? JSON.parse(text):null
}
export async function register(role){
 const data={fullName:'Portal test',email:randomUUID()+'@example.invalid',password:randomUUID(),role}
 const {jwt,user}=await api('/auth/signup',null,data)
 assert.equal(user.role,role)
 assert(!('password' in user))
 assert.equal((await api('/users/me',jwt)).email,data.email)
 return {jwt,user,data}
}
if(import.meta.url===new URL('file://'+process.argv[1]).href){
 const {jwt,data}=await register('ROLE_JOB_SEEKER')
 await api('/auth/signup',null,data,'POST',409)
 await api('/auth/signup',null,{...data,email:'admin@example.invalid',role:'ROLE_ADMIN'},'POST',403)
 await api('/auth/login',null,{email:data.email,password:'invalid'},'POST',401)
 const login=await api('/auth/login',null,{email:data.email,password:data.password})
 await api('/admin/users',jwt,null,'GET',403)
 await api('/users/me',null,null,'GET',401)
 await api('/users/me','invalid',null,'GET',401)
 assert.equal((await api('/users/me',login.jwt,{fullName:'Updated'},'PUT')).fullName,'Updated')
 console.log('Identity checks passed')
}
