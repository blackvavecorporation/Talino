import {spawn} from 'node:child_process'
import {mkdtempSync,readFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {once} from 'node:events'
const dir=mkdtempSync(join(tmpdir(),'talino-'))
const server=spawn(process.execPath,['--input-type=module','-e',"import handler from './backend.mjs';import {createServer} from 'node:http';const s=createServer(handler).listen(0,'127.0.0.1',()=>console.log('http://127.0.0.1:'+s.address().port))"],{env:{...process.env,PORT:'0',DATA_DIR:dir,ORIGIN:''},stdio:['ignore','pipe','inherit']})
try{
 const origin=String((await once(server.stdout,'data'))[0]).trim()
 let cookie=''
 const api=(route,data,source=origin)=>fetch(origin+'/api/'+route,{method:data?'POST':'GET',headers:{origin:source,cookie,'Content-Type':'application/json'},body:JSON.stringify(data)})
 
 assert.equal((await api('requests')).status,401)
 assert.equal((await api('delete',{id:1})).status,401)
 assert.equal((await api('stage',{id:1,stage:'Closed'})).status,401)
 assert.equal((await api('login',{key:'wrong'})).status,401)
 const profile={name:'Test',mobile:'9876543210',email:'test@example.org',city:'Remote',experience:'Fresher',skills:'Java',role:'Developer',consent:'on'}
 assert.equal((await api('apply',profile,'https://example.org')).status,403)
 assert.equal((await api('apply',{...profile,consent:''})).status,400)
 assert.equal((await api('apply',profile)).status,200)
 assert.equal((await api('apply',{...profile,email:'TEST@example.org',mobile:'8765432109'})).status,409)
 assert.equal((await api('apply',{...profile,email:'different@example.org',mobile:'+91 98765-43210'})).status,409)
 assert.equal((await api('apply',{...profile,mobile:'123'})).status,400)
 assert.equal((await api('contactForm',{...profile,message:'Hello'})).status,200)
 const login=await api('login',{key:readFileSync(dir+'/admin-key.txt','utf8')})
 cookie=login.headers.get('set-cookie').split(';')[0]
 assert.equal((await api('stage',{id:1,stage:'invalid'})).status,400)
 assert.equal((await api('stage',{id:1,stage:'Referred'})).status,200)
 assert.equal((await (await api('requests')).json()).requests[0].stage,'Referred')
 for(const table of ['requests','messages']){
  assert.equal((await (await api('requests')).json())[table].length,1)
  await api('delete',{table,id:1})
  assert.equal((await (await api('requests')).json())[table].length,0)
 }
 await api('logout',{})
 assert.equal((await api('requests')).status,401)
}finally{server.kill()}
