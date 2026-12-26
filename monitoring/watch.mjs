import {activity} from './activity.mjs'
import {execFileSync} from 'node:child_process'
import {setTimeout as wait} from 'node:timers/promises'
import {homedir} from 'node:os'
import {writeFileSync,rmSync,readFileSync} from 'node:fs'
const pid=new URL('./runtime/watch.pid',import.meta.url)
const onVm=process.argv.includes("--on-vm")
const ssh=(...args)=>onVm?execFileSync("/bin/sh",["-c",args[1]],{encoding:"utf8",timeout:25000,maxBuffer:4000000,stdio:["ignore","pipe","ignore"]}):execFileSync('ssh',['-S',homedir()+'/.ssh/fmj-eye-control','-o','ProxyCommand=false','-o','BatchMode=yes',...args],{encoding:'utf8',timeout:18000,maxBuffer:4000000,stdio:['ignore','pipe','ignore']})
const host='azureuser@52.141.4.148'
const names='gateway job company user resume application preference notification ai registry config web postgres redis kafka mail vectors'.split(' ')
const resource=name=>({attributes:[{key:'service.name',value:{stringValue:'fmj-'+name}}]})
async function send(kind,body){
 const r=await fetch('http://127.0.0.1:'+(onVm?14318:4318)+'/v1/'+kind,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(4000)})
 if(!r.ok)throw Error('collector '+r.status)
}
// Keep structured diagnostics only. URLs, request data and arbitrary messages stay out of DuckDB.
function record(line,timestamp){
 const business=activity(line)
 if(business)return {...business,timeUnixNano:String(BigInt(Date.parse(timestamp))*1000000n)}
 const http=line.match(/"(GET|POST|PATCH|PUT|DELETE|HEAD|OPTIONS) .*? HTTP\/[\d.]+" (\d{3})/)
 const exception=line.match(/\b[A-Za-z0-9]{1,65}(?:Exception|Error)\b/)?.[0]
 const logger=line.match(/\]\s+([\w.$]{2,100})\s+:/)?.[1]
 const severityText=http ? (+http[2]>=500?'ERROR':+http[2]>=400?'WARN':'INFO') :
   /\b(ERROR|FATAL|PANIC)\b/i.test(line)||exception?'ERROR':/\bWARN(ING)?\b/i.test(line)?'WARN':'INFO'
 const category=['Connection refused','Connection reset','timed out','Started','Starting','Shutdown','Registered','Heartbeat','Ready to accept connections','Listening','Failed','Disconnected','Connected','Checkpoint','Initialized','Completed','Retrying'].find(x=>line.toLowerCase().includes(x.toLowerCase()))
 const event = /resolving eureka endpoints/i.test(line)?'Resolving Eureka endpoints':
   /adding property source/i.test(line)?'Loading configuration':
   /eviction task/i.test(line)?'Checking expired registrations':
   /renewal threshold/i.test(line)?'Checking renewal threshold':
   /server started/i.test(line)?'Server started':category
 const text=http?http[1]+' HTTP '+http[2]:[logger,exception||event].filter(Boolean).join(' · ')||'Container log'
 const ids=line.match(/\[eye=([a-f0-9]{32})\/([a-f0-9]{16})\]/)
 return {...(ids?{traceId:ids[1],spanId:ids[2]}:{}),timeUnixNano:String(BigInt(Date.parse(timestamp))*1000000n),severityText,severityNumber:{INFO:9,WARN:13,ERROR:17}[severityText],body:{stringValue:text}}
}
async function collect(since,history=false){
 const raw=ssh(host,`set -e
cd portal
end=$(date +%s)
echo "$end"
sudo -n docker stats --no-stream --format '{{.Name}} {{.CPUPerc}} {{.MemUsage}}' $(sudo -n docker ps -q --filter label=com.docker.compose.project=findmejob)
echo LOGS
sudo -n docker compose logs --timestamps --no-color --tail 200 --since ${since} --until "$end" ${names.join(' ')}`)
 const [stats,logs]=raw.split('\nLOGS\n')
 const [end,...lines]=stats.split('\n')
 const timeUnixNano=end+'000000000'
 const samples=new Map()
 for(const line of lines){
  const m=line.match(/^findmejob-(\w+)-1 ([\d.]+)% ([\d.]+)(GiB|MiB|KiB|B)/)
  if(m)samples.set(m[1],[+m[2],+m[3]*({GiB:1024,MiB:1,KiB:1/1024,B:1/1048576}[m[4]])])
 }
 if(!samples.size)throw Error('no stats')
 const resourceMetrics=names.map(name=>{
  const pair=samples.get(name)
  const gauge=(name,unit,asDouble)=>({name,unit,gauge:{dataPoints:[{timeUnixNano,asDouble}]}})
  const metrics=[gauge('container.running','1',pair?1:0)]
  if(pair)metrics.push(gauge('container.cpu','%',pair[0]),gauge('container.memory','MiB',+pair[1].toFixed(2)))
  return {resource:resource(name),scopeMetrics:[{metrics}]}
 })
 if(!history)await send('metrics',{resourceMetrics})
 const grouped=new Map()
 for(const l of logs.split('\n')){
  const m=l.match(/^\s*(\w+)-1\s+\| (\S+) (.*)$/)
  if(!m||!names.includes(m[1])||!Number.isFinite(Date.parse(m[2])))continue
  if(history&&!history.has(m[1]))continue
  if(/resolving eureka endpoints/i.test(m[3]) && !/\b(WARN|ERROR|FATAL)\b/.test(m[3]))continue
  const entry=record(m[3],m[2])
  // Discard uninformative INFO lines that contain only a logger name.
  if(entry.severityNumber===9 && !entry.body.stringValue.includes(' · ') &&
     (entry.body.stringValue==='Container log' || /^[\w.$]+\.[\w.$]+$/.test(entry.body.stringValue)))continue
  if(!grouped.has(m[1]))grouped.set(m[1],[])
  grouped.get(m[1]).push(entry)
 }
 const resourceLogs=Array.from(grouped,([name,logRecords])=>({resource:resource(name),scopeLogs:[{logRecords}]}))
 if(resourceLogs.length)await send('logs',{resourceLogs})
 console.log(new Date().toISOString(),samples.size,'containers',grouped.size,'log sources')
 return Number(end)
}
if(process.argv.includes('--once'))await collect(Math.floor(Date.now()/1000)-300)
else {
 try {process.kill(Number(readFileSync(pid)),0); process.exit(0)} catch {}
 writeFileSync(pid,String(process.pid))
 process.on('exit',()=>rmSync(pid,{force:true}))
 process.on('SIGTERM',()=>process.exit(0))
 let since=Math.floor(Date.now()/1000)-(process.argv.includes("--fresh")?0:120)
 try {
  const missing=new Set()
  for(const name of names){
   const res=await fetch('http://127.0.0.1:'+(onVm?18181:8181)+'/api/events?kind=log&minutes=30&service=fmj-'+name,{signal:AbortSignal.timeout(2000)})
   if(res.ok && !(await res.json()).length)missing.add(name)
  }
  if(missing.size && !process.argv.includes("--fresh")) await collect(Math.floor(Date.now()/1000)-1800,missing)
 }catch{console.error('History unavailable')}
 while(true){
  if(!onVm)try{ssh('-O','check',host)}catch{break}
  try{since=await collect(since)}catch{console.error(new Date().toISOString(),'Collection unavailable')}
  await wait(30000)
 }
}
