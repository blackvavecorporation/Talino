import {chromium} from 'playwright-core'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const origin='https://talino-referrals.blackvavecorporation.workers.dev'
const browser=await chromium.launch({channel:'msedge'})
const page=await browser.newPage({viewport:{width:375,height:812}})
page.setDefaultTimeout(7000)
const email='qa-'+Date.now()+'@example.org'
const phone='+120255501'+String(Math.floor(Math.random()*100)).padStart(2,'0')
const request=page.request
const api=(route,data)=>request.post(origin+'/api/'+route,{data,headers:{origin}})
let row
try{
 for(const path of ['','about','services','contact','careers','privacy','terms','refund','login','get-referral']){
  assert.equal((await page.goto(origin+'/'+path)).status(),200,path)
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 }
 console.log('10 routes OK')
 assert.equal((await request.get(origin+'/api/requests')).status(),401)
 const fields={name:'TalinoRef QA',email,mobile:phone,role:'QA',skills:'Testing',city:'Remote'}
 for(const [key,value] of Object.entries(fields))await page.fill('#apply [name='+key+']',value)
 await page.selectOption('select','Fresher')
 const original=await page.pdf()
 const pdf=Buffer.concat([original.subarray(0,-6),Buffer.alloc(5242880-original.length,32),original.subarray(-6)])
 const tooBig=new FormData()
 for(const [k,v] of Object.entries({...fields,consent:'on',experience:'Fresher'}))tooBig.set(k,v)
 tooBig.set('resume',new Blob([pdf,' '],{type:'application/pdf'}),'big.pdf')
 const reject=await fetch(origin+'/api/apply',{method:'POST',headers:{origin},body:tooBig})
 console.log('Oversized upload',reject.status)
 assert.equal(reject.status,413)
 await page.setInputFiles('[name=resume]',{name:'qa.pdf',mimeType:'application/pdf',buffer:pdf})
 await page.check('#apply [name=consent]')
 const submit=page.waitForResponse(r=>r.url().endsWith('/api/apply'))
 await page.click('#apply button:not(.clearFile)')
 const result=await submit
 console.log('Submit',result.status(),await result.text())
 assert.equal(result.status(),200)
 await page.goto(origin+'/login')
 await page.fill('[name=key]',readFileSync('data/cloud-admin-key.txt','utf8').trim())
 const login=page.waitForResponse(r=>r.url().endsWith('/api/login'))
 await page.click('#login button')
 console.log('Login',(await login).status())
 await page.waitForSelector('#rows')
 row=(await (await request.get(origin+'/api/requests')).json()).requests.find(x=>x.email===email)
 assert.equal(row.mobile,phone)
 await page.fill('input[type=search]',email)
 await page.locator('#rows article').filter({hasText:email}).locator('select').selectOption('Shortlisted')
 await page.getByText('Status saved.').waitFor()
 assert.equal((await (await request.get(origin+'/api/requests')).json()).requests.find(x=>x.id===row.id).stage,'Shortlisted')
 assert((await page.innerText('#rows')).includes(phone))
 for(const body of [{...fields,email:email.toUpperCase(),mobile:'+12025550199'},{...fields,email:'other-'+email}]){
  assert.equal((await api('apply',{...body,consent:'on',experience:'Fresher'})).status(),409)
 }
 const file=await request.get(origin+'/api/resume?id='+row.id)
 assert.equal(file.status(),200)
 assert((await file.body()).equals(pdf))
 console.log('Admin search, duplicate checks and PDF byte comparison passed')
}finally{
 if(row){
  assert.equal((await api('delete',{id:row.id,table:'requests'})).status(),200)
  assert.equal((await request.get(origin+'/api/resume?id='+row.id)).status(),404)
  await api('logout',{})
  console.log('QA profile removed')
 }
 await browser.close()
}
