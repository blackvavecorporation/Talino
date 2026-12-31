import Inbox from './Inbox'
import {normalizeMobile} from './profile.mjs'
import Mailbox from './Mailbox'
import {Menu,X,ArrowUpRight,ArrowRight} from 'lucide-react'
import Head from 'next/head'
import {useState,useEffect,useRef} from 'react'
async function api(route,data){
 const response=await fetch('/api/'+route,data instanceof FormData?{method:'POST',body:data}:data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{})
 const result=await response.json()
 if(!response.ok)throw Error(result||'Please log in again.')
 return result
}

export default function Site({slug='home'}){
 const [label,title,summary,sections]=pages[slug]||['Home','Talino | Get a job referral for roles that fit your skills','Share your experience and preferred role with Talino. Our team reviews your profile for matching job referrals.']
 const preview=process.env.NEXT_PUBLIC_VIEW_ONLY==='yes'
 const initial={login:'login',contact:'contactForm','get-referral':'apply'}[slug]

 const canonical='https://talino-referrals.blackvavecorporation.workers.dev'+(slug==='home'?'/':'/'+slug)
 const [fileName,setFileName]=useState('')
 const [panel,setPanel]=useState(initial),[data,setData]=useState(null)
 const [message,setMessage]=useState(''),[busy,setBusy]=useState(false)
 const receipt=useRef(null)
 useEffect(()=>{if(panel==='done')receipt.current?.focus()},[panel])
 useEffect(()=>{
  if(panel!=='inbox')return
  const timer=setTimeout(()=>{setData(null);open('login');setMessage('Your session expired. Please sign in again.')},1800000)
  return ()=>clearTimeout(timer)
 },[panel])
 const [menu,setMenu]=useState(false)

 const cloud=process.env.NEXT_PUBLIC_CLOUD==='yes'
 const [auth,setAuth]=useState(cloud?'loading':'key')
 const signIn=useRef(null)
 useEffect(()=>{
  if(!cloud||preview||panel!=='login')return
  let active=true
  setAuth('loading')
  async function configure(){
   const config=await api('auth-config')
   if(!active)return
   if(config.mode==='key'){setAuth('key');return}
   if(!window.google?.accounts?.id)await new Promise((resolve,reject)=>{
    const script=document.createElement('script')
    script.src='https://accounts.google.com/gsi/client'
    script.onload=resolve
    script.onerror=()=>reject(Error('Google sign-in could not load. Please refresh.'))
    document.head.appendChild(script)
   })
   if(!active)return
   setAuth('google')
   const googleId=window.google.accounts.id
   googleId.initialize({client_id:config.client,nonce:config.nonce,auto_select:false,
    callback:async ({credential})=>{
     if(!active)return
     try{
      await api('login',{credential})
      setData(await api('requests'))
      open('inbox')
     }catch(error){setMessage(error.message)}
    }})
   signIn.current.replaceChildren()
   googleId.renderButton(signIn.current,{theme:'outline',size:'large',text:'signin_with'})
  }
  configure().catch(error=>{if(active){setAuth('error');setMessage(error.message)}})
  return ()=>{active=false}
 },[panel,cloud,preview])
 function open(id){setMenu(false);setPanel(id);setMessage('')}
 async function submit(e){
 e.preventDefault()
 if(preview)return
 const form=e.currentTarget
 setBusy(true)
 try{
 setMessage('')
 const fields=new FormData(form)
 if(form.id==='apply'&&!normalizeMobile(fields.get('mobile'))){
  form.elements.mobile.setCustomValidity('Use 10 digits for India or include the country code starting with +.')
  form.elements.mobile.reportValidity()
  return
 }
 if(fields.get('resume')?.size>5*1024*1024)throw Error('Choose a PDF up to 5 MB.')
 await api(form.id,form.id==='apply'?fields:Object.fromEntries(fields))
 form.reset()
 if(form.id==='login'){setData(await api('requests'));open('inbox')}
 else {setPanel('done');setMessage(form.id==='apply'?'Thank you. We received your profile and will contact you if a role matches.':'Message received. Thank you.')}
 }catch(error){setMessage(error.message)}finally{setBusy(false)}
 }
 async function manage(table,id){
 try{
 if(!table){await api('logout',{});setData(null);open('login')}
 else if(confirm('Permanently delete this record?')){await api('delete',{table,id});setData(await api('requests'))}
 }catch(error){setMessage(error.message)}
 }
 async function changeStage(id,stage){
  await api('stage',{id,stage})
  setData(prev=>prev&&({...prev,requests:prev.requests.map(row=>row.id===id?{...row,stage}:row)}))
 }
 return <div id="home">
 <Head><title>{slug==='home'?title:label+' | Talino'}</title>
<link rel="icon" href="/mark.svg" type="image/svg+xml"/><link rel="apple-touch-icon" href="/touch.png"/>
<link rel="canonical" href={canonical}/><meta property="og:url" content={canonical}/>
<meta property="og:type" content="website"/><meta property="og:site_name" content="Talino"/>
<meta property="og:title" content={title}/><meta property="og:description" content={summary}/>
<meta property="og:image" content="https://talino-referrals.blackvavecorporation.workers.dev/share.png"/>
<meta property="og:image:alt" content="Talino job referrals"/><meta name="twitter:card" content="summary_large_image"/>
<meta name="theme-color" content="#123e34"/><meta name="description"  content={summary}/>{slug==='login'&&<meta name="robots" content="noindex"/>}</Head>
<a className="skip" href="#main">Skip to content</a><header onKeyDown={e=>{if(e.key==='Escape')setMenu(false)}}>
<a className="brand" href="/" onClick={()=>setMenu(false)}><img alt="" width="35" height="35" src="/mark.svg"/>Talino<span>.</span></a>
<nav id="navigation" className={menu?'expanded':''} onClick={()=>setMenu(false)}>
{['Home','About','Services','Contact','Careers'].map(item=><a key={item} aria-current={item.toLowerCase()===slug?'page':undefined} href={item==='Home'?'/':'/'+item.toLowerCase()}>{item}</a>)}
<a className="loginLink" href="/login">Team login</a></nav>
<a className="cta" href="/get-referral">Get Referral <ArrowUpRight/></a>
<button className="toggle plain" aria-label="Toggle navigation" aria-expanded={menu} aria-controls="navigation" onClick={()=>setMenu(!menu)}>{menu?<X/>:<Menu/>}</button>
</header>
<main id="main" onClick={()=>setMenu(false)}>
 {slug==='home'?<><section className="hero">
<div className="intro">
<h1>Looking for a<br/><em>job referral?</em></h1>
<p>Tell us what kind of work you’re looking for. If someone in our network can refer you, we’ll email you first.</p>
<div className="actions"><a className="cta" href="/get-referral">Get Referral <ArrowRight/></a><a href="#process">How it works</a></div>
<aside>Free to apply <span>·</span> No account needed <span>·</span> Résumé optional</aside></div>
<Mailbox/>
</section>
<section id="process" className="editorial">
<div><h2>After you apply</h2><p>We can’t promise a referral, interview or job. Keep applying directly while we look.</p></div>
<ol>{[['We read your profile','Share the role you want, where you can work and the skills you use. A résumé is optional.'],['We check for openings','Our team compares your experience with roles our contacts can refer people for.'],['You decide','If we find a fit, we’ll send you the details. We only share your profile with your approval.']].map(([title,copy],index)=><li key={title}><span>0{index+1}</span><div><h3>{title}</h3>{copy}</div></li>)}</ol>
</section>
<section className="editorial questions">
<div><h2>Before you apply</h2><a className="more" href="/contact">Ask us a question <ArrowUpRight/></a></div>
<div><details><summary>Can I apply for my first job?</summary>Yes. Choose Fresher under Experience. Include skills you’ve used in projects, coursework or internships.</details>
<details><summary>When will I hear back?</summary>We email you if we find a potential match. There’s no fixed timeline, and we may not find a suitable opening.</details>
<details><summary>Can I change my résumé?</summary>Send us a request through Contact using the same email you applied with. Submitting another profile won’t replace the first one.</details>
<details><summary>Will anyone ask me to pay?</summary>Talino doesn’t charge for referrals. If someone asks for money in our name, please let us know through Contact.</details></div>
</section></>:<section className={panel==='inbox'?'workspace':initial?'inner split':'inner'}>
<div hidden={panel==='inbox'}><small><a href="/">Home</a> / {label}</small><h1>{title}</h1><p>{summary}</p>
{initial&&<a className="more" href={slug==='login'?'/get-referral':'/privacy'}>{slug==='login'?'Get Referral':'Privacy Policy'} <ArrowUpRight/></a>}</div>
{sections?<div className="reading">{sections.map(([heading,text])=><article key={heading}><h2>{heading}</h2><p>{text}</p></article>)}
<a className="cta" href={['about','services','careers'].includes(slug)?'/get-referral':'/contact'}>{['about','services','careers'].includes(slug)?'Get Referral':'Contact us'} <ArrowRight/></a></div>:
<div className="formCard">
{panel==='done'&&<div className="receipt" tabIndex={-1} ref={receipt}><img src="/mark.svg" alt="" width="48" height="48"/><h2>{initial==='apply'?'Profile received':'Message sent'}</h2></div>}
{preview&&<p role="status">Preview only. Submissions and team login are disabled. Please don’t enter personal information.</p>}
<fieldset disabled={preview} className="min-w-0">
<form id="apply" hidden={panel!=='apply'} onSubmit={submit}><div className="part">01 <h2>Contact details</h2></div>
<label>Full name<input name="name" maxLength="80" autoComplete="name" required/></label>
<label>Email<input type="email" name="email" autoComplete="email" maxLength="254" required/></label>
<label>Mobile number<input name="mobile" onInput={e=>e.target.setCustomValidity("")} type="tel" autoComplete="tel" maxLength="25" placeholder="+91 98765 43210" required/></label>
<div>India: 10 digits. For other countries include + and the country code.</div>
<div className="part">02 <h2>Role &amp; skills</h2></div><label>Target role<input placeholder="e.g. Frontend developer" name="role" maxLength="100" required/></label>
<label>Preferred location<input placeholder="City or remote" name="city" maxLength="80" required/></label>
<label>Experience<select name="experience" required><option value="">Select experience</option><option>Fresher</option><option>Under 1 year</option><option>1–3 years</option><option>4–6 years</option><option>7+ years</option></select></label>
<label>Skills<input placeholder="e.g. React, HTML, CSS" name="skills" maxLength="300" required/></label>
<label>Upload resume (optional)<input type="file" name="resume" onChange={e=>setFileName(e.target.files[0]?.name||'')} accept=".pdf,application/pdf" aria-describedby="fileHint"/></label>
<div id="fileHint">PDF only · Maximum 5 MB</div>
{fileName&&<button className="clearFile" type="button" onClick={e=>{e.currentTarget.form.elements.resume.value='';setFileName('')}}>Remove file</button>}
<div className="notice">A referral, interview or job isn’t guaranteed. We ask before sharing your profile.</div>
<label><input type="checkbox" name="consent" required/> I agree that Talino can store my details, review them for referrals and email me. I can request deletion through Contact.</label><button disabled={busy}>{busy?'Submitting…':'Submit profile'}</button></form>
<form id="contactForm" hidden={panel!=='contactForm'} onSubmit={submit}><h2>Contact us</h2><label>Email<input type="email" name="email" autoComplete="email" maxLength="254" required/></label><label>Message<textarea name="message" maxLength="800" required></textarea></label><label><input type="checkbox" name="consent" required/> I agree to storage of my message and email for a response.</label><button disabled={busy}>Send message</button></form>
{panel==='login'&&auth!=='key'&&<div><h2>Admin access</h2>{auth==='loading'&&<p>Loading sign-in…</p>}<div ref={signIn}/></div>}
{auth==='key'&&<form id="login" hidden={panel!=='login'} onSubmit={submit}><h2>Reviewer access</h2><label>Team access key<input type="password" name="key" autoComplete="current-password" required/></label><button disabled={busy}>Login</button></form>}

 {panel==='inbox'&&data&&<Inbox data={data} manage={manage} changeStage={changeStage}/>}
 </fieldset><output role="status">{message}</output>
{panel==='done'&&<a className="more" href="/">Back to home <ArrowRight/></a>}</div>}</section>}</main>
<footer><div className="footgrid">
<div><a className="brand" href="/"><img alt="" width="35" height="35" src="/mark.svg"/>Talino<span>.</span></a><p>Job referrals for your next career move.</p></div>
<div><b>Explore</b><a href="/about">About</a><a href="/services">Services</a><a href="/careers">Careers</a></div>
<div><b>Support</b><a href="/contact">Contact</a><a href="/get-referral">Get Referral</a><a href="/login">Team login</a></div>
<div><b>Policies</b><a href="/terms">Terms &amp; Conditions</a><a href="/privacy">Privacy Policy</a><a href="/refund">Refund Policy</a></div>
</div><div className="copyright">© {new Date().getFullYear()} Talino. All rights reserved.</div></footer></div>
}

export const pages={
 about:['About Talino','How we make introductions','Talino helps job seekers reach people who can refer them for relevant openings.',[
 ['Why Talino exists','A referral often starts with knowing someone at a company. Talino gives you a place to ask for an introduction, even if you don’t have a contact there.'],
 ['Who we help','Students, freshers and experienced professionals can request a referral. Tell us what you want to do next, even if you are changing careers.'],
 ['How we work','Our team reviews profiles manually. When we see a potential fit, we ask for permission by email before sharing your details with a referral partner.'],
 ['What we ask for','Your skills and preferred role matter more than a polished résumé. You can leave the file out. We never ask you to pay for an introduction.'],
 ['Who makes the decision?','The hiring company decides whom to interview and hire. Continue applying directly while you wait.']]],
 services:['Services','How referrals work','One profile lets us consider you for matching opportunities in our network.',[
 ['01  ·  Build your profile','Choose a target role and include your strongest skills, experience and preferred city. Enter Remote if location is flexible.'],
 ['02  ·  We look for a match','Our team compares your profile with available referral roles. We may have no suitable opening, and there is no fixed timeline.'],
 ['03  ·  Decide whether to proceed','If we find a match, we contact you by email. You can accept or decline the introduction. A referral does not guarantee an interview or job.']]],
 careers:['Careers','Work at Talino','This page lists roles on the Talino team. For opportunities at other companies, request a referral.',[
 ['No open positions','We have no internal roles listed right now. Check this page again for future openings.']]],
 contact:['Contact','Talk to our team','Ask a question or request a profile update or deletion. For profile requests, use the email you applied with.'],
 login:['Team access','Team login','Only Talino reviewers need to sign in. Job seekers can request a referral without an account.'],
 'get-referral':['Get Referral','Request a referral','One profile per email and mobile number. We’ll email you if a role matches your experience.'],
 terms:['Terms & Conditions','Terms & Conditions','These terms describe how to use the Talino referral service.',[
 ['Using Talino','Submit accurate information about yourself. Do not impersonate others, send spam or submit someone else’s personal information.'],
 ['Referral decisions','We review profiles against available openings. We cannot promise a match, referral, interview, job offer or response by a specific date. Employers make hiring decisions.'],
 ['Your choices','You can decline an introduction or request removal of your profile through Contact. Review the Privacy Policy before submitting personal details.']]],
 refund:['Refund Policy','Refund Policy','Talino currently accepts referral requests free of charge.',[
 ['No payment required','There is no checkout, subscription or application fee on this website. We have no referral payments to refund.'],
 ['Unexpected charges','If someone requests payment in our name, do not send money. Contact our team with the date and a description. Do not include card details, passwords or verification codes.']]],
 privacy:['Privacy Policy','Privacy Policy','Here is what happens to the information you submit to Talino.',[
 ['Information we collect','Referral profiles include your name, email, mobile number, target role, preferred location, experience, skills and any resume you upload. Contact requests include your email and message. We record submission times.'],
 ['Use and sharing','Our team uses the stored details to review matches, contact you and respond to requests. We ask for your approval before sharing your profile with a referral partner.'],
 ['Storage and access','Profiles and messages are stored in our database until removed by the team. Team access uses a session cookie that expires after 30 minutes. We temporarily use connection addresses to limit repeated submissions.'],
 ['Updates and deletion','Use Contact with your original email to request access, correction or deletion. We may need to verify your identity. Do not submit identity documents, passwords or payment details.']]]
}
