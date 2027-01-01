import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {mkdtempSync,readFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {spawn} from 'node:child_process'
const dir=mkdtempSync(join(tmpdir(),'talino-ui-'))
const base='http://127.0.0.1:3101'
const server=spawn(process.execPath,['node_modules/next/dist/bin/next','start','-H','127.0.0.1','-p','3101'],{env:{...process.env,DATA_DIR:dir,ORIGIN:base},stdio:'inherit'})
let browser
try{
 browser=await chromium.launch({channel:'msedge',headless:true})
 const page=await browser.newPage()
 page.setDefaultTimeout(5000)
 const errors=[]
 page.on('console',msg=>{if(msg.type()==='error')console.log(msg.text().slice(0,400))})
 page.on('pageerror',e=>errors.push(e.message))
 for(let i=0;i<40;i++){if(await fetch(base).catch(()=>false))break;await new Promise(r=>setTimeout(r,200))}
 const routes=['/','/dashboard','/premium','/free-resume-checker','/about','/how-it-works','/services','/contact','/careers','/login','/get-referral','/terms','/privacy','/refund']
 for(const path of routes){
  assert.equal((await page.goto(base+path)).status(),200)
  await page.waitForSelector('h1',{state:'attached',timeout:2000}).catch(async()=>console.log(errors, (await page.innerText('body')).slice(0,180)))
  assert.equal(await page.locator('h1').count(),1)
  await page.evaluate(()=>document.fonts.ready)
  const links=await page.locator('header a,footer a').evaluateAll(els=>els.map(a=>a.pathname))
  assert(routes.every(route=>links.includes(route)))
  for(const width of [320,375,430,740,768,820,941,1024,1440,1920]){
   await page.setViewportSize({width,height:width===740?360:800})
   if(path==='/'||path==='/services')assert(await page.evaluate(()=>document.querySelector('.rewardStrip').offsetWidth===document.documentElement.clientWidth))
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),path+' overflow '+width)
  }
  if(path==='/'){
   for(const [width,height] of [[1280,586],[1366,768],[1920,880]]){
    await page.setViewportSize({width,height})
    assert(await page.evaluate(()=>document.querySelector('.hero').getBoundingClientRect().bottom<=innerHeight),'hero clipped '+width)
   }
   await page.setViewportSize({width:1080,height:770});await page.screenshot({path:'node_modules/preview.png'})}
  console.log(path,'passed')
 }
 await page.goto(base+'/')
 await page.click('footer a[href$="#name-concerns"]')
 await page.click('#name-concerns a')
 await page.waitForFunction(()=>document.querySelector('#supportMessage')?.value.startsWith('Name concern: TalinoRef'))
 await page.goto(base+'/free-resume-checker')
 await page.locator('.checker input[type=file]').setInputFiles({name:'test.pdf',mimeType:'application/pdf',buffer:await page.pdf()})
 await page.waitForSelector('.score',{timeout:10000}).catch(async e=>{console.log(await page.innerText('.checker'),errors);throw e})
 await page.click('.score a')
 await page.waitForURL(base+'/premium')
 await page.goto(base+'/refund')
 await page.setViewportSize({width:360,height:640})
 await page.locator('.toggle').click()
 await page.locator('nav a[href="/services"]').click()
 await page.waitForURL(base+'/services')
 await page.locator('header .cta').click()
 await page.waitForURL(base+'/premium')
 await page.click('.scope a[href="/get-referral"]')
 await page.waitForURL(base+'/get-referral')
 const fill=(name,value)=>page.locator('form:visible [name='+name+']').fill(value)
 for(const [k,v] of Object.entries({name:'Sample User',mobile:'9876543210',city:'Remote',email:'test@example.org',role:'Developer',skills:'React'}))await fill(k,v)
 await page.selectOption('select','Fresher')
 const pdf=await page.pdf()
 const upload=buffer=>page.setInputFiles('[name=resume]',{name:'sample.pdf',mimeType:'application/pdf',buffer})
 await upload(Buffer.from('invalid'))
 const submit=async()=>{
 await page.locator('form:visible [name=consent]').check()
 await page.locator('form:visible button:not(.clearFile)').click()
 await page.locator('output').waitFor()
 }
 await submit()
 await page.getByText('Invalid PDF file.').waitFor()
 await upload(pdf)
 await submit()
 await page.getByText(/Thank you/).waitFor()
 assert.match(await page.innerText('output'),/Thank you/)
 const key=await page.innerText('.receipt code')
 await page.click('.receipt a')
 await fill('email','test@example.org')
 await fill('key',key)
 await page.click('form.portal button')
 await page.getByText('Sign out').waitFor()
 assert.equal((await page.request.post(base+'/api/portal',{headers:{origin:base},data:{team:true,action:'load'}})).status(),403)
 await page.getByText('Sign out').click()
 await page.waitForSelector('form.portal')
 await page.locator('footer a[href="/contact"]').click()
 await fill('email','test@example.org')
 await fill('message','Test message')
 await submit()
 assert.match(await page.innerText('output'),/received/)
 assert.equal((await page.request.get(base+'/api/resume?id=1')).status(),401)
 await page.locator('footer a[href="/login"]').click()
 await fill('key',readFileSync(join(dir,'admin-key.txt'),'utf8').trim())
 await page.click('#login button')
 await page.waitForSelector('#rows')
 assert.equal(await page.locator('#rows article').count(),2)
 assert.match(await page.innerText('#rows'),/9876543210/)
 await page.locator('#rows select').selectOption('Shortlisted')
 await page.getByText('Status saved.').waitFor()
 await page.locator('.filters select').last().selectOption('New')
 assert.equal(await page.locator('#rows article').count(),1)
 await page.locator('.filters select').last().selectOption('Shortlisted')
 assert.equal(await page.locator('#rows article').count(),2)
 await page.screenshot({path:'node_modules/dashboard.png',fullPage:true})
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 const link=await page.locator('a[download]').getAttribute('href')
 const result=await page.request.get(base+link)
 assert.deepEqual(await result.body(),pdf)
 page.on('dialog',d=>d.accept())
 await page.locator('#rows button').first().click()
 await page.waitForFunction(()=>document.querySelectorAll('#rows article').length===1)
 assert.equal((await page.request.get(base+link)).status(),404)
 await page.getByText('Log out').click()
 await page.waitForSelector('#login')
 assert.equal((await page.request.get(base+'/api/requests')).status(),401)
 assert.equal((await page.goto(base+'/missing')).status(),404)
 await page.goto(base+'/premium')
 await fill('email','premium@example.org')
 await fill('message','I need help preparing for an analyst interview.')
 await submit()
 await page.getByText(/Premium request received/).waitFor()
 await page.click('.receipt a[href="/get-referral"]')
 await page.waitForURL(base+'/get-referral')
 assert.deepEqual(errors,[])
 console.log('Forms, team inbox, deletion, logout and 404 passed')
}finally{await browser?.close();server.kill()}




