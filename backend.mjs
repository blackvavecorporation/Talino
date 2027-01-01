import {portal,issue,enroll} from './portal.mjs'
import {stages} from './stages.mjs'
import {DatabaseSync} from 'node:sqlite'
import {randomBytes, timingSafeEqual, createHash} from 'node:crypto'
import {mkdirSync,readFileSync,existsSync,writeFileSync} from 'node:fs'
const dir=process.env.DATA_DIR||'data'
mkdirSync(dir,{recursive:true,mode:0o700})
const token=()=>randomBytes(32).toString('hex')
const file=dir+'/admin-key.txt'
if(!existsSync(file))writeFileSync(file,token(),{mode:0o600,flag:'wx'})
const key=readFileSync(file,'utf8').trim()
if(key.length<32)throw Error('Invalid admin key')
const db=new DatabaseSync(dir+'/talino.sqlite')
db.exec('CREATE TABLE IF NOT EXISTS requests(id INTEGER PRIMARY KEY,name TEXT,email TEXT UNIQUE COLLATE NOCASE,role TEXT,skills TEXT,city TEXT,experience TEXT,submitted TEXT DEFAULT CURRENT_TIMESTAMP)')
db.exec('CREATE TABLE IF NOT EXISTS messages(id INTEGER PRIMARY KEY,email TEXT,message TEXT,submitted TEXT DEFAULT CURRENT_TIMESTAMP)')
import {maxFile,profile,pack,unpack,duplicate} from './profile.mjs'
if(!db.prepare('PRAGMA table_info(requests)').all().some(c=>c.name==='mobile'))db.exec('ALTER TABLE requests ADD COLUMN mobile TEXT')
db.exec('CREATE UNIQUE INDEX IF NOT EXISTS unique_mobile ON requests(mobile)')
if(!db.prepare('PRAGMA table_info(requests)').all().some(c=>c.name==='resume')){
 db.exec('ALTER TABLE requests ADD COLUMN resume BLOB')
}
if(!db.prepare('PRAGMA table_info(requests)').all().some(c=>c.name==='stage'))db.exec("ALTER TABLE requests ADD COLUMN stage TEXT NOT NULL DEFAULT 'New'")
db.exec(readFileSync(process.cwd()+'/portal.sql','utf8'))
const sessions=new Map(), limits=new Map()
setInterval(()=>{for(const map of [sessions,limits])for(const [k,v] of map)if(v.until<Date.now())map.delete(k)},60000).unref()
export default async function handler(req,res){
 const path=req.url.split('?')[0]
 res.setHeader('Content-Security-Policy',"default-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'")
 res.setHeader('X-Content-Type-Options','nosniff')
 res.setHeader('Referrer-Policy','no-referrer')
 res.setHeader('Cache-Control','no-store')
 const send=(status,data='')=>{res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(data))}
 const sid=req.headers.cookie?.match(/(?:^|; *)talino=([a-f0-9]{64})(?:;|$)/)?.[1]
 const admin=sessions.get(sid)?.until>Date.now()
 if(req.method==='GET'&&path==='/api/requests')return admin?send(200,{requests:db.prepare('SELECT id,stage,name,email,mobile,role,skills,city,experience,submitted,resume IS NOT NULL AS hasResume FROM requests ORDER BY id DESC').all(),messages:db.prepare('SELECT * FROM messages ORDER BY id DESC').all()}):send(401)
 if(req.method==='GET'&&path==='/api/resume'){
  if(!admin)return send(401)
  const id=new URL(req.url,'http://localhost').searchParams.get('id')
  if(!/^[1-9][0-9]{0,15}$/.test(id||''))return send(400)
  const file=db.prepare('SELECT resume FROM requests WHERE id=?').get(id)?.resume
  if(!file)return send(404)
  res.writeHead(200,{'Content-Type':'application/pdf','Content-Disposition':'attachment; filename="resume-'+id+'.pdf"'})
  return res.end(Buffer.from(await new Response(unpack(file)).arrayBuffer()))
 }
 const multipart=path==='/api/apply'&&req.headers['content-type']?.startsWith('multipart/form-data;')
 if(req.method!=='POST'||!['/api/portal','/api/contactForm','/api/apply','/api/login','/api/logout','/api/delete','/api/stage'].includes(path))return send(404)
 if(req.headers.origin!==(process.env.ORIGIN||'http://'+req.headers.host)||(!multipart&&req.headers['content-type']!=='application/json'))return send(403)
 const k=req.socket.remoteAddress+path
 let rate=limits.get(k)
 if(!rate||rate.until<Date.now())limits.set(k,rate={until:Date.now()+600000,count:0})
 if(++rate.count> (path==='/api/delete'||path==='/api/portal'?100:10))return send(429,'Too many attempts. Try again in 10 minutes.')
 try{
  let size=0,parts=[]
  for await(const part of req){if((size+=part.length)>(multipart?maxFile+16384:8192))return send(413,'Upload a PDF up to 5 MB.');parts.push(part)}
  const body=Buffer.concat(parts)
  let b,resume=null
  if(multipart){
   const form=await new Response(body,{headers:{'Content-Type':req.headers['content-type']}}).formData()
   b=Object.fromEntries(form)
   const f=b.resume
   if(f && (f.name||f.size)){
    if(f.size>maxFile)return send(413,'PDF must be 5 MB or smaller.')
    if(f.type!=='application/pdf'||!f.name.toLowerCase().endsWith('.pdf'))return send(400,'Please choose a PDF.')
    resume=Buffer.from(await f.arrayBuffer())
    if(!resume.subarray(0,5).equals(Buffer.from('%PDF-'))||!resume.subarray(-1024).includes('%%EOF'))return send(400,'Invalid PDF file.')
   }
  }else b=JSON.parse(body)
  if(path==='/api/portal'){
   const sql=(q,...a)=>({
    first:()=>db.prepare(q).get(...a),
    all:()=>({results:db.prepare(q).all(...a)}),
    run:()=>({meta:db.prepare(q).run(...a)})
   })
   return await portal({sql,b,admin,cookies:req.headers.cookie,env:process.env,cloud:false,send:(code,data,cookie)=>{
    if(cookie)res.setHeader('Set-Cookie',cookie)
    send(code,data)
   }})
  }
  if(path==='/api/login'){
   if(typeof b.key!=='string'||!timingSafeEqual(hash(b.key),hash(key)))return send(401,'Invalid team key.')
   const id=token()
   sessions.set(id,{until:Date.now()+1800000})
   res.setHeader('Set-Cookie','talino='+id+'; Path=/; HttpOnly; SameSite=Strict; Max-Age=1800'+(process.env.ORIGIN?.startsWith('https:')?'; Secure':''))
   return send(200)
  }
  if(path==='/api/logout'){sessions.delete(sid);return send(200)}
  if(path==='/api/stage'){
   if(!admin)return send(401)
   if(!stages.includes(b.stage))return send(400)
   const changed=db.prepare('UPDATE requests SET stage=? WHERE id=?').run(b.stage,b.id)
   return send(changed.changes?200:404)
  }
  if(path==='/api/delete'){
   if(!admin)return send(401)
   db.prepare(b.table==='messages'?'DELETE FROM messages WHERE id=?':'DELETE FROM requests WHERE id=?').run(b.id)
   return send(200)
  }
  if(path==='/api/contactForm'){
   if(b.consent!=='on'||typeof b.message!=='string'||!b.message.trim()||b.message.length>800||typeof b.email!=='string'||b.email.length>254||!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(b.email))return send(400,'Check your message and email.')
   db.prepare('INSERT INTO messages(email,message) VALUES(?,?)').run(b.email,b.message)
   return send(200)
  }
  const values=profile(b)
  if(!values)return send(400,'Check your email, mobile number and required fields.')
  const inserted=db.prepare('INSERT INTO requests(name,email,role,skills,city,experience,mobile,resume) VALUES(?,?,?,?,?,?,?,?) ON CONFLICT DO NOTHING').run(...values,resume?await pack(resume):null)
  if(!inserted.changes)return send(409,duplicate)
  const access=await issue(inserted.lastInsertRowid)
  db.prepare(enroll).run(...access.args)
  send(200,{key:access.key})
 }catch{send(400,'Unable to process request.')}
}
const hash=s=>createHash('sha256').update(s).digest()
