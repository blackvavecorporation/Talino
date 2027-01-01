import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import worker from './worker.mjs'
const db=new DatabaseSync(':memory:')
for(const file of ['schema.sql','portal.sql'])db.exec(readFileSync(file,'utf8'))
const wrap=(q,a=[])=>({
 bind:(...args)=>wrap(q,args),
 first:()=>db.prepare(q).get(...a),
 all:()=>({results:db.prepare(q).all(...a)}),
 run:()=>({meta:db.prepare(q).run(...a)})
})
const env={DB:{prepare:wrap,batch:xs=>xs.map(x=>x.run())},LIMIT:{limit:()=>({success:true})},ADMIN_HASH:Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('test'))).toString('hex')}
const origin='https://test.example'
async function post(body,cookie='',route='portal',status=200){
 const json=JSON.stringify(body)
 const response=await worker.fetch(new Request(origin+'/api/'+route,{method:'POST',headers:{origin,cookie,'Content-Type':'application/json','Content-Length':String(Buffer.byteLength(json))},body:json}),env)
 const data=await response.json()
 assert.equal(response.status,status,JSON.stringify(data))
 return {...data,cookie:response.headers.get('Set-Cookie')?.split(';')[0]}
}
const admin=(await post({key:'test'},'','login')).cookie
const team=(action,b={})=>post({team:true,action,...b},admin)
async function apply(n){
 const email='a'+n+'@example.org'
 const {key}=await post({email,mobile:'987654321'+n,name:'Tester',role:'Developer',skills:'React',city:'Remote',experience:'Fresher',consent:'on'},'','apply')
 const {cookie}=await post({key,email,action:'signin'})
 return {cookie,owner:db.prepare('SELECT id FROM requests WHERE email=?').get(email).id}
}
const a=await apply(1),b=await apply(2)
await post({action:'support',question:'Help'},a.cookie,'portal',403)
await post({team:true,action:'paid',owner:a.owner,ref:'fake'},a.cookie,'portal',403)
await team('paid',{owner:a.owner,ref:'one'})
const {code}=await post({action:'load'},a.cookie)
assert.ok(code)
await post({action:'invite',code},b.cookie)
const {rewards}=await team('paid',{owner:b.owner,ref:'two'})
assert.equal(rewards[0].sponsor,a.owner)
await team('settle',{owner:b.owner})
const {jobs}=await team('post',{title:'Developer',company:'Example',city:'Remote',skills:'React, SQL',link:origin})
const {matches}=await post({action:'track',id:jobs[0].id,status:'Applied'},a.cookie)
assert.equal(matches[0].score,50)
assert.equal(matches[0].status,'Applied')
const {tickets}=await post({action:'support',question:'Help'},a.cookie)
await team('reply',{id:tickets[0].id,answer:'OK'})
assert.equal((await post({action:'load'},a.cookie)).tickets[0].answer,'OK')
assert.equal((await post({action:'load'},b.cookie)).tickets.length,0)
await team('issue',{owner:a.owner})
await post({action:'load'},a.cookie,'portal',401)
console.log('Worker portal flows passed')
