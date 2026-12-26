import {readFileSync} from 'node:fs'
const labels=new Set(readFileSync(new URL('./actions.txt',import.meta.url),'utf8').trim().split(/\r?\n/))

// Only trust the fixed Spring logger and a complete, allowlisted message.
export function activity(line) {
 const match=line.match(/\bActivityLog\s*:\s*FMJ activity \[([a-f0-9]{32}) \/ ([a-f0-9]{16})\] ([a-zA-Z -]{1,60}) \| (Failed|Rejected|Completed)( HTTP [1-5]\d\d)? \| (\d{1,12}) ms$/)
 if(!match || !labels.has(match[3]))return null
 const [,traceId,spanId,label,result,http='',duration]=match
 const severityNumber={Failed:17,Rejected:13,Completed:9}[result]
 const severityText={Failed:'ERROR',Rejected:'WARN',Completed:'INFO'}[result]
 return {traceId,spanId,severityNumber,severityText,
   body:{stringValue:label+' · '+result+http+' · '+duration+' ms'}}
}
