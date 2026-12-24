// Initialize local least-privilege accounts once. Credentials stay in the ignored .env.
import {execFileSync} from 'node:child_process'
import {appendFileSync,readFileSync} from 'node:fs'
import {randomBytes} from 'node:crypto'
const env=readFileSync('.env','utf8')
const services=['company','job','resume','application','preference','user']
for(const service of [...services,'vector']){
 const key=service.toUpperCase()+'_DB_PASSWORD'
 if(!new RegExp('^'+key+'=','m').test(env))appendFileSync('.env','\n'+key+'='+randomBytes(32).toString('hex')+'\n',{mode:0o600})
}
if(process.argv.includes('--keys-only'))process.exit()
function sql(input){
 return execFileSync('docker',['compose','exec','-T','postgres','psql','-XAtq','-U','postgres','-d','portal','-v','ON_ERROR_STOP=1'],{input,encoding:'utf8'}).trim()
}
if(sql("SELECT to_regclass('public.records')") && sql('SELECT count(*) FROM records')!=='0')throw Error('Legacy domain records detected. Migrate them before switching to isolated databases.')
for(const service of services){
 const role='fmj_'+service
 const db=service==='user'?'portal':role
 const pass=readFileSync('.env','utf8').match(new RegExp('^'+service.toUpperCase()+'_DB_PASSWORD=([a-f0-9]{64})$','m'))?.[1]
 if(!pass)throw Error('Invalid local database configuration for '+service)
 if(!sql("SELECT 1 FROM pg_roles WHERE rolname='"+role+"'"))sql("CREATE ROLE "+role+" LOGIN PASSWORD '"+pass+"'")
 if(!sql("SELECT 1 FROM pg_database WHERE datname='"+db+"'"))sql('CREATE DATABASE '+db+' OWNER '+role)
 sql('REVOKE CONNECT ON DATABASE '+db+' FROM PUBLIC; GRANT CONNECT ON DATABASE '+db+' TO '+role)
 if(service==='user')sql(`GRANT USAGE, CREATE ON SCHEMA public TO fmj_user;
 ALTER TABLE IF EXISTS users OWNER TO fmj_user;
 ALTER TABLE IF EXISTS users ALTER COLUMN profile_image TYPE text;
 ALTER SEQUENCE IF EXISTS users_seq OWNER TO fmj_user;`)
}
console.log('Verified service database provisioning')
