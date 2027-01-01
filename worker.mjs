import {portal,issue,enroll} from './portal.mjs'
import {stages} from './stages.mjs'
import {verifyAdmin} from './google-admin.mjs'
import {profile,pack,unpack,maxFile,isPdf,duplicate} from './profile.mjs'
const digest=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),x=>x.toString(16).padStart(2,'0')).join('')
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; sandbox"}
const reply=(status,data='',cookie)=>Response.json(data,{status,headers:cookie?{...headers,'Set-Cookie':cookie}:headers})
const cookie=s=>'__Host-team='+s+'; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age='+(s?1800:0)
export default {async fetch(req,env){
 try{return await handle(req,env)}catch{return reply(500,'Could not complete this request. Please try again later.')}
}}
async function withinLimit(env,key){
 if(!(await env.LIMIT.limit({key})).success)return false
 const {UPSTASH_REDIS_REST_URL:url,UPSTASH_REDIS_REST_TOKEN:token}=env
 if(!url?.startsWith('https://')||!token)return true
 try{
  const id='talino:'+await digest(key)+':'+Math.floor(Date.now()/60000)
  const res=await fetch(url+'/multi-exec',{
   method:'POST',signal:AbortSignal.timeout(1200),
   headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
   body:JSON.stringify([['INCR',id],['EXPIRE',id,60]])
  })
  if(res.ok){
   const [count]=await res.json()
   if(Number.isInteger(count.result))return count.result<=8
  }
 }catch{/* Cloudflare's limiter is still active during Redis outages. */}
 return true
}
async function handle(req,env){
 const url=new URL(req.url)
 if(!url.pathname.startsWith('/api/'))return env.ASSETS.fetch(req)
 const route=url.pathname.slice(5),post=req.method==='POST'
 const sql=(q,...args)=>args.length?env.DB.prepare(q).bind(...args):env.DB.prepare(q)
 const client=env.GOOGLE_CLIENT_ID?.trim()
 const sessionHash=token=>digest(client?'google:'+client+':'+token:token)
 if(route==='auth-config'&&!post){
  if(!client)return reply(200,{mode:'key'})
  const nonce=crypto.randomUUID()
  return reply(200,{mode:'google',client,nonce},'__Host-signin='+nonce+'; Secure; HttpOnly; SameSite=Strict; Path=/; Max-Age=300')
 }
 if(!client&&!env.ADMIN_HASH)return reply(503,'Service is being configured.')
 if(post){
  if(req.headers.get('origin')!==url.origin)return reply(403)
  const key=req.headers.get('cf-connecting-ip')+':'+route
  if(!await withinLimit(env,key))return reply(429,'Too many requests. Try again in a minute.')
 }else if(req.method!=='GET')return reply(405)
 const pub=['apply','contactForm','login'].includes(route)
 const sid=req.headers.get('cookie')?.match(/(?:^|; *)__Host-team=([a-f0-9-]{36})(?:;|$)/)?.[1]
 const session=sid?await sessionHash(sid):''
 if(route!=='portal'&&!pub&&(!session||!await sql('SELECT id FROM sessions WHERE id=? AND expires>?',session,Date.now()).first()))return reply(401,'Please log in again.')
 if(!post&&route==='requests'){
  const [profiles,messages]=await env.DB.batch([
   sql("SELECT id,name,email,mobile,role,experience,skills,city,submitted,storage IS NOT NULL AS hasResume,COALESCE(stage,'New') AS stage FROM requests LEFT JOIN reviews ON requests.id=reviews.owner ORDER BY submitted DESC"),
   sql('SELECT * FROM messages ORDER BY submitted DESC')])
  return reply(200,{requests:profiles.results,messages:messages.results})
 }
 if(!post&&route==='resume'){
  const id=url.searchParams.get('id')||''
  const row=await sql('SELECT storage FROM requests WHERE id=?',id).first()
  if(!row?.storage)return reply(404)
  let bytes
  if(row.storage==='r2'){
   const file=await env.RESUMES.get(id)
   if(!file)return reply(404)
   bytes=new Uint8Array(await file.arrayBuffer())
  }else{
   const parts=await sql('SELECT bytes FROM files WHERE owner=? ORDER BY part',id).all()
   bytes=new Uint8Array(await new Blob(parts.results.map(r=>new Uint8Array(r.bytes))).arrayBuffer())
  }
  return new Response(unpack(bytes),{headers:{...headers,'Content-Type':'application/pdf','Content-Disposition':'attachment; filename="resume-'+id+'.pdf"'}})
 }
 if(!post)return reply(404)
 const size=Number(req.headers.get('content-length'))
 if(!size||size>(route==='apply'?maxFile+16384:8192))return reply(413,'Check request size. PDF limit is 5 MB.')
 const multipart=route==='apply'&&req.headers.get('content-type')?.startsWith('multipart/form-data;')
 if(!multipart&&!req.headers.get('content-type')?.startsWith('application/json'))return reply(415)
 let b
 try{b=multipart?Object.fromEntries(await req.formData()):await req.json()}catch{return reply(400)}
 if(!b||typeof b!=='object')return reply(400)
 if(route==='portal'){
  const group=['signin','coach','support','track'].includes(b.action)?b.action:b.team?'team':'candidate'
  if(!await withinLimit(env,req.headers.get('cf-connecting-ip')+':portal:'+group))return reply(429,'Please wait a minute before trying again.')
  const admin=!!(b.team&&session&&await sql('SELECT id FROM sessions WHERE id=? AND expires>?',session,Date.now()).first())
  return portal({sql,b,admin,cookies:req.headers.get('cookie'),env,cloud:true,send:reply})
 }
 if(route==='login'){
  if(client){
   const nonce=req.headers.get('cookie')?.match(/(?:^|; *)__Host-signin=([a-f0-9-]{36})(?:;|$)/)?.[1]
   if(!await verifyAdmin(b.credential,client,nonce))return reply(401,'Sign-in denied. Use the authorized Google account or reload to try again.')
  }else if(typeof b.key!=='string'||await digest(b.key)!==env.ADMIN_HASH)return reply(401,'Invalid team key.')
  const token=crypto.randomUUID()
  await env.DB.batch([sql('DELETE FROM sessions WHERE expires<=?',Date.now()),sql('INSERT INTO sessions VALUES(?,?)',await sessionHash(token),Date.now()+1800000)])
  const result=reply(200,'',cookie(token))
  if(client)result.headers.append('Set-Cookie','__Host-signin=; Secure; HttpOnly; SameSite=Strict; Path=/; Max-Age=0')
  return result
 }
 if(route==='logout'){
  await sql('DELETE FROM sessions WHERE id=?',session).run()
  return reply(200,'',cookie(''))
 }
 if(route==='stage'){
  if(!stages.includes(b.stage)||typeof b.id!=='string')return reply(400,'Invalid review status.')
  const result=await sql('INSERT INTO reviews(owner,stage) SELECT id,? FROM requests WHERE id=? ON CONFLICT(owner) DO UPDATE SET stage=excluded.stage,updated=CURRENT_TIMESTAMP',b.stage,b.id).run()
  return result.meta.changes?reply(200):reply(404,'Profile no longer available.')
 }
 if(route==='delete'){
  if(b.table==='messages')await sql('DELETE FROM messages WHERE id=?',b.id).run()
  else{
   const row=await sql('SELECT storage FROM requests WHERE id=?',b.id).first()
   if(row?.storage==='r2')await env.RESUMES.delete(b.id)
   await sql('DELETE FROM requests WHERE id=?',b.id).run()
  }
  return reply(200)
 }
 const id=crypto.randomUUID()
 if(route==='contactForm'){
  if(b.consent!=='on'||typeof b.email!=='string'||b.email.length>254||!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(b.email)||typeof b.message!=='string'||!b.message.trim()||b.message.length>800)return reply(400,'Check your email and message.')
  await sql('INSERT INTO messages(id,email,message) VALUES(?,?,?)',id,b.email,b.message).run()
  return reply(200)
 }
 if(route!=='apply')return reply(404)
 const values=profile(b)
 if(!values)return reply(400,'Check your email, phone number and required fields.')
 if(await sql('SELECT id FROM requests WHERE email=? OR mobile=?',values[1],values[6]).first())return reply(409,duplicate)
 const file=b.resume
 let storage=null,parts=[]
 if(file&&(file.name||file.size)){
  if(file.size>maxFile)return reply(413,'PDF must be 5 MB or smaller.')
  if(file.type!=='application/pdf'||!file.name?.toLowerCase().endsWith('.pdf'))return reply(400,'Please choose a PDF.')
  const bytes=new Uint8Array(await file.arrayBuffer())
  if(!isPdf(bytes))return reply(400,'Invalid PDF file.')
  const packed=await pack(bytes)
  if(env.RESUMES){
   await env.RESUMES.put(id,packed)
   storage='r2'
  }else{
   storage='d1'
   for(let i=0;i<packed.length;i+=1000000)parts.push(sql('INSERT INTO files VALUES(?,?,?)',id,i,packed.slice(i,i+1000000).buffer))
  }
 }
 const access=await issue(id)
 try{
  await env.DB.batch([sql('INSERT INTO requests(id,name,email,role,skills,city,experience,mobile,storage) VALUES(?,?,?,?,?,?,?,?,?)',id,...values,storage),sql(enroll,...access.args),...parts])
 }catch(err){
  if(storage==='r2')await env.RESUMES.delete(id)
  if(String(err).includes('UNIQUE'))return reply(409,duplicate)
  throw err
 }
 return reply(200,{key:access.key})
}
