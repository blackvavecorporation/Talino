import Checker from './Checker'
import Dashboard from './Dashboard'
import Inbox from './Inbox'
import {normalizeMobile} from './profile.mjs'
import Mailbox from './Mailbox'
import {Gift,Menu,X,ArrowUpRight,ArrowRight} from 'lucide-react'
import Head from 'next/head'
import {useState,useEffect,useRef} from 'react'
async function api(route,data){
 const response=await fetch('/api/'+route,data instanceof FormData?{method:'POST',body:data}:data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{})
 const result=await response.json()
 if(!response.ok)throw Error(result||'Please log in again.')
 return result
}

export default function Site({slug='home'}){
 const [label,title,summary,sections]=pages[slug]||['Home','TalinoRef | Personal job search support for ₹999 a year','Get 365 days of résumé help, job matching and interview practice for ₹999. Try free matching or check your résumé without signing in.']
 useEffect(()=>{
  if(slug==='contact'&&new URLSearchParams(location.search).get('topic')==='name'){
   const box=document.getElementById('supportMessage')
   if(box&&!box.value)box.value='Name concern: TalinoRef\nName or mark involved: \nMy connection to it: \nReason for concern and supporting public links: '
  }
  if(slug==='contact' && new URLSearchParams(location.search).get('plan')==='annual'){
   const box=document.getElementById('supportMessage')
   if(box&&!box.value)box.value='I’m interested in the ₹999 annual support plan. Please send the scope, charges and enrolment details.'
  }
 },[slug])
 const [invite,setInvite]=useState('')
 useEffect(()=>{
  if(slug==='get-referral'&&/^#invite=[a-f0-9-]{36}$/.test(location.hash))setInvite(location.hash)
 },[slug])
 const [access,setAccess]=useState('')
 const preview=process.env.NEXT_PUBLIC_VIEW_ONLY==='yes'
 const initial={premium:'contactForm',login:'login',contact:'contactForm','get-referral':'apply'}[slug]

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
 if(slug==='premium')fields.set('message','Premium ₹999 · 365 days | '+fields.get('message').trim())
 if(form.id==='apply'&&!normalizeMobile(fields.get('mobile'))){
  form.elements.mobile.setCustomValidity('Use 10 digits for India or include the country code starting with +.')
  form.elements.mobile.reportValidity()
  return
 }
 if(fields.get('resume')?.size>5*1024*1024)throw Error('Choose a PDF up to 5 MB.')
 const response=await api(form.id,form.id==='apply'?fields:Object.fromEntries(fields))
 if(form.id==='apply')setAccess(response.key)
 form.reset()
 if(form.id==='login'){setData(await api('requests'));open('inbox')}
 else {setPanel('done');setMessage(form.id==='apply'?'Thank you. We received your profile and will contact you if a role matches.':slug==='premium'?'Premium request received. Watch your inbox for the proposed scope and payment instructions.':'Message received. Thank you.')}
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
 <Head><title>{slug==='home'?title:label+' | TalinoRef'}</title>
<link rel="icon" href="/mark.svg" type="image/svg+xml"/><link rel="apple-touch-icon" href="/touch.png"/>
<link rel="canonical" href={canonical}/><meta property="og:url" content={canonical}/>
<meta property="og:type" content="website"/><meta property="og:site_name" content="TalinoRef"/>
<meta property="og:title" content={title}/><meta property="og:description" content={summary}/>
<meta property="og:image" content="https://talino-referrals.blackvavecorporation.workers.dev/share.png?v=talinoRef"/>
<meta property="og:image:alt" content="TalinoRef job referrals"/><meta name="twitter:card" content="summary_large_image"/>
<meta name="theme-color" content="#123e34"/><meta name="description"  content={summary}/>{slug==='login'&&<meta name="robots" content="noindex"/>}</Head>
<a className="skip" href="#main">Skip to content</a><header onKeyDown={e=>{if(e.key==='Escape')setMenu(false)}}>
<a className="brand" href="/" onClick={()=>setMenu(false)}><img alt="" width="35" height="35" src="/mark.svg"/>TalinoRef<span>.</span></a>
<nav id="navigation" className={menu?'expanded':''} onClick={()=>setMenu(false)}>
{['Home','About','Services','Contact','Careers'].map(item=><a key={item} aria-current={item.toLowerCase()===slug?'page':undefined} href={item==='Home'?'/':'/'+item.toLowerCase()}>{item}</a>)}
<a className="loginLink" href="/dashboard">My dashboard</a></nav>
<a className="cta" href="/premium">Go Premium <ArrowUpRight/></a>
<button className="toggle plain" aria-label="Toggle navigation" aria-expanded={menu} aria-controls="navigation" onClick={()=>setMenu(!menu)}>{menu?<X/>:<Menu/>}</button>
</header>
<main id="main" onClick={()=>setMenu(false)}>
{['home','services'].includes(slug)&&<a className="rewardStrip" href="/dashboard"><Gift aria-hidden="true"/><span><strong>Invite friends. Earn ₹100.</strong> <span>Annual members earn ₹100 per friend’s first verified ₹999 payment.</span></span><span className="referLink">Start referring</span><ArrowRight aria-hidden="true"/></a>}
 {slug==='home'?<><section className="hero">
<div className="intro">
<h1>Your personal<br/><em>job search team</em></h1>
<p>Get help building your résumé, finding relevant roles and practising interviews for 365 days.</p>
<div className="annual"><strong>₹999 / year</strong> About ₹2.74 a day</div>
<div className="actions"><a className="cta" href="/premium">Get Premium <ArrowRight/></a><a href="/get-referral">Start free</a></div>
<div className="heroLinks"><a href="/free-resume-checker">Check my résumé free</a><a href="/how-it-works">How it works</a></div></div>
<Mailbox/>
</section>
<section className="offer"><h2>Choose your level of support</h2><Plans/></section>
<section className="editorial questions">
<div><h2>Before you apply</h2><a className="more" href="/contact">Ask us a question <ArrowUpRight/></a></div>
<div><details><summary>Can I apply for my first job?</summary>Yes. Choose Fresher under Experience. Include skills you’ve used in projects, coursework or internships.</details>
<details><summary>When will I hear back?</summary>We email you if we find a potential match. There’s no fixed timeline, and we may not find a suitable opening.</details>
<details><summary>Can I change my résumé?</summary>Send us a request through Contact using the same email you applied with. Submitting another profile won’t replace the first one.</details>
<details><summary>Will anyone ask me to pay?</summary>Matching is free. The optional ₹999 annual plan pays for personal job search support. Never pay for a referral, interview or offer.</details></div>
</section></>:<section className={panel==='inbox'?'workspace':initial?'inner split':'inner'}>
<div hidden={panel==='inbox'}><small><a href="/">Home</a> / {label}</small><h1>{title}</h1><p>{summary}</p>
{slug==='premium'&&<div className="scope"><h2>What we work on together</h2>
<ul><li>A job search plan based on your target role</li><li>Résumé edits and a LinkedIn profile review</li><li>Application feedback and mock interviews</li></ul>
<p>We agree on the number of reviews, interview sessions and response times in writing before payment. Hiring decisions stay with employers.</p>
<a href="/terms">Terms & conditions →</a><a href="/refund">Refund policy →</a><a href="/get-referral">Choose free matching instead →</a></div>}
{initial&&<a className="more" href={slug==='login'?'/get-referral':'/privacy'}>{slug==='login'?'Get a Referral':'Privacy Policy'} <ArrowUpRight/></a>}</div>
{slug==="free-resume-checker"?<Checker/>:slug==="dashboard"?<Dashboard/>:slug==="services"?<Plans/>:sections?<div className="reading">{sections.map(([heading,text])=><article id={heading==="Name & trademark concerns"?"name-concerns":undefined} key={heading}><h2>{heading}</h2><p>{text}</p></article>)}
<a className="cta" href={['about','services','careers'].includes(slug)?'/get-referral':'/contact'}>{['about','services','careers'].includes(slug)?'Get a Referral':'Contact us'} <ArrowRight/></a></div>:
<div className="formCard">
{panel==='done'&&<div className="receipt" tabIndex={-1} ref={receipt}><img src="/mark.svg" alt="" width="48" height="48"/><h2>{initial==='apply'?'Profile received':'Message sent'}</h2>{slug==='premium'&&<><p>New here? Create a free profile using the same email so we can activate support after verification.</p><a href="/get-referral">Create my profile →</a><a href="/dashboard">Sign in to my dashboard →</a></>}{access&&<><p>Save your private sign-in key now. It is shown only once. Keep it secret.</p><code>{access}</code><a href={'/dashboard'+invite}>Open dashboard →</a></>}</div>}
{preview&&<p role="status">Preview only. Submissions and team login are disabled. Please don’t enter personal information.</p>}
<fieldset disabled={preview} className="min-w-0">
{invite&&panel==="apply"&&<p className="inviteNote">You’ve been invited! Save your private key after signup, then open your dashboard to apply the invite before paying.</p>}<form id="apply" hidden={panel!=='apply'} onSubmit={submit}><div className="part">01 <h2>Contact details</h2></div>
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
<label><input type="checkbox" name="consent" required/> I agree that TalinoRef can store my details, review them for referrals and email me. I can request deletion through Contact.</label><button disabled={busy}>{busy?'Submitting…':'Submit profile'}</button></form>
<form id="contactForm" hidden={panel!=='contactForm'} onSubmit={submit}><h2>{slug==='premium'?'Request Premium':'Contact us'}</h2>
{slug==='premium'&&<><p>Already registered? Use your profile email. We’ll email your support plan and payment instructions. This request is free.</p><a href="/dashboard">Open my dashboard →</a></>}<label>Email<input type="email" name="email" autoComplete="email" maxLength="254" required/></label><label>{slug==='premium'?'What role are you targeting and where do you need help?':'Message'}<textarea id="supportMessage" name="message" maxLength={slug==="premium"?740:800} required></textarea></label><label><input type="checkbox" name="consent" required/> I agree to storage of my message and email for a response.</label><button disabled={busy}>{slug==='premium'?'Request my plan':'Send message'}</button></form>
{panel==='login'&&auth!=='key'&&<div><h2>Admin access</h2>{auth==='loading'&&<p>Loading sign-in…</p>}<div ref={signIn}/></div>}
{auth==='key'&&<form id="login" hidden={panel!=='login'} onSubmit={submit}><h2>Reviewer access</h2><label>Team access key<input type="password" name="key" autoComplete="current-password" required/></label><button disabled={busy}>Login</button></form>}

 {panel==='inbox'&&data&&<Inbox data={data} manage={manage} changeStage={changeStage}/>}
 </fieldset><output role="status">{message}</output>
{panel==='done'&&<a className="more" href="/">Back to home <ArrowRight/></a>}</div>}</section>}</main>
<footer><div className="footgrid">
<div><a className="brand" href="/"><img alt="" width="35" height="35" src="/mark.svg"/>TalinoRef<span>.</span></a><p>Job referrals for your next career move.</p></div>
<div><b>Explore</b><a href="/premium">Premium</a><a href="/free-resume-checker">Free résumé checker</a><a href="/dashboard">My dashboard</a><a href="/about">About</a><a href="/how-it-works">How it works</a><a href="/services">Services</a><a href="/careers">Careers</a></div>
<div><b>Support</b><a href="/contact">Contact</a><a href="/get-referral">Get a Referral</a><a href="/login">Team login</a></div>
<div><b>Policies</b><a href="/terms">Terms &amp; Conditions</a><a href="/privacy">Privacy Policy</a><a href="/refund">Refund Policy</a><a href="/terms#name-concerns">Name &amp; trademark concerns</a></div>
</div><div className="copyright">© {new Date().getFullYear()} TalinoRef. All rights reserved.</div></footer></div>
}

export const pages={
 about:['About TalinoRef','A better way to ask for a referral','A job title rarely tells the whole story. We look at what you’ve done and where you want to go before suggesting an opening.',[
 ['Who we help','Starting out? Tell us about a project you built and the tools you used. Changing careers? Tell us which parts of your previous work you want to bring into your next role.'],
 ['What a match looks like','If you’re looking for remote analyst work, we check the work arrangement and experience requirements alongside skills like SQL. A matching keyword alone isn’t enough.'],
 ['You control the introduction',<>We send you the role details first. You can ask questions or pass. We ask before sharing your profile with a referral partner. <a href="/how-it-works">See how it works →</a></>]]],
 'how-it-works':['How it works','From profile to introduction','Start with one profile. Choose free matching or add a year of personal help with your applications.',[
 ['01 · Set your target','Send your preferred role, location, experience and skills. A résumé is optional. Use Contact to update your details later.'],
 ['02 · Prepare your application',<>Free matching uses the profile you submit. With annual support, we agree on target roles, build or revise your résumé and help you describe your strongest projects. <a href="/services">Compare plans →</a></>],
 ['03 · Review openings','We compare your profile with openings in our network. When one fits, we email the role details. With paid support we also help tailor your application to the requirements.'],
 ['04 · Decide whether to proceed','Reply to approve an introduction or decline it. The employer decides whom to interview. Keep applying directly while you wait.'],
 ['05 · Prepare for the next conversation','Annual members can send interview invitations or feedback through Contact for practice questions, follow-up drafts and help adjusting their search throughout the year.']]],
 premium:['Premium','Personal support for ₹999 a year','One payment covers 365 days from activation, about ₹2.74 a day. After payment verification, sign in to your dashboard to send your first request.'],
 'free-resume-checker':['Free résumé checker','Check your résumé','Find missing sections and compare your skills with a job description. No sign-in needed.'],
 services:['Services','Job search support','Get matching job profiles by email for free. For help writing your résumé, applying and preparing for interviews, choose annual support.',[]],
 careers:['Careers','Work at TalinoRef','This page lists roles on the TalinoRef team. For opportunities at other companies, request a referral.',[
 ['No open positions','We have no internal roles listed right now. Check this page again for future openings.']]],
 dashboard:['My dashboard','My job search','Use your profile email and the private key issued by TalinoRef.'],
 contact:['Contact','Talk to our team','Ask a question or request a profile update or deletion. For profile requests, use the email you applied with.'],
 login:['Team access','Team login','Only TalinoRef reviewers need to sign in. Job seekers can request a referral without an account.'],
 'get-referral':['Get a Referral','Request a referral','One profile per email and mobile number. We’ll email you if a role matches your experience.'],
 terms:['Terms & Conditions','Terms & Conditions','These terms describe how to use the TalinoRef referral service.',[
 ['Name & trademark concerns',<>We use TalinoRef as the name of this service. We do not claim a trademark registration or a licence from another brand. If you believe the name conflicts with your rights, <a href="/contact?topic=name">report a name concern</a>. Please identify the name or mark, explain your connection to it and include any relevant public records. We’ll review your concern and, if a change is legally required, rename the service in accordance with applicable law.</>],
 ['Using TalinoRef','Submit accurate information about yourself. Do not impersonate others, send spam or submit someone else’s personal information.'],
 ['Annual support',<>₹999 covers 365 days from the start date confirmed in writing. Before paying, review the scope, any deductions and our <a href="/refund">refund policy</a>. Respond to requests for information and approve applications yourself. Delays in receiving your materials may delay our work.</>],
 ['Invite rewards','Annual members can earn ₹100 for each new member who enters their code before their first verified annual payment. One reward per new member. Self-referrals, duplicate accounts and fraudulent transactions are excluded. Contact the team to resolve payout questions.'],
 ['Support scope','Agree on the number of reviews, interviews and turnaround times before paying. Support is scheduled with the team. Never share a password, OTP or dashboard key.'],
 ['Referral decisions','We review profiles against available openings. We cannot promise a match, referral, interview, job offer or response by a specific date. Employers make hiring decisions.'],
 ['Your choices','You can decline an introduction or request removal of your profile through Contact. Review the Privacy Policy before submitting personal details.']]],
 refund:['Refund Policy','Refunds for annual support','Free matching has no fees. This policy covers the optional ₹999 support plan.',[
 ['When we deliver support','Once we deliver the agreed service, the fee is non-refundable for a change of mind or because you did not receive a referral, interview or offer.'],
 ['If we cannot deliver','If TalinoRef cannot provide the agreed support, we refund your payment after the 365-day term, less only applicable charges disclosed and agreed before payment and permitted by law. We provide an itemised calculation.'],
 ['Report a problem','Contact us at any time with your registered email, payment reference and the service you missed. Never send card details or codes. Your legal rights, including earlier remedies for deficient service, remain unaffected.']]],
 privacy:['Privacy Policy','Privacy Policy','Here is what happens to the information you submit to TalinoRef.',[
 ['Information we collect','Referral profiles include your name, email, mobile number, target role, preferred location, experience, skills and any resume you upload. Contact requests include your email and message. We record submission times.'],
 ['Use and sharing','Our team uses the stored details to review matches, contact you and respond to requests. We ask for your approval before sharing your profile with a referral partner.'],
 ['Storage and access','Profiles and messages are stored in our database until removed by the team. Candidate sign-in uses a one-hour session cookie. We store hashed access keys, job tracking choices, payment references, invite relationships, reward records and support conversations to operate your dashboard. Team access uses a session cookie that expires after 30 minutes. We use connection addresses to limit repeated submissions. When Redis is enabled, it stores a hashed request key and count for up to one minute. Team sign-in may also use a five-minute verification cookie. We do not use advertising cookies.'],
 ['Updates and deletion','Use Contact with your original email to request access, correction or deletion. We may need to verify your identity. Do not submit identity documents, passwords or payment details.']]]
}

function Plans(){
 return <div className="plans">
 <article><h3>Premium support</h3><strong>₹999 / year</strong>
 <b>About ₹2.74 a day · ₹999 ÷ 365</b>
 <ul><li>Everything in Free, plus a personal job search plan</li><li>Résumé building, edits and LinkedIn review</li><li>Help tailoring applications and follow-up messages</li><li>Mock interviews and feedback for 365 days</li></ul>
 <a className="cta" href="/premium">Get Premium · ₹999 <ArrowRight/></a></article>
 <article><h3>Free matching</h3><strong>₹0</strong><p>For people who manage their own applications.</p>
 <ul><li>Matching job profiles by email when available</li><li>Job tracker, skill comparison and résumé checklist</li><li>You handle your résumé, applications and interview preparation</li></ul>
 <a className="cta" href="/get-referral">Start free <ArrowRight/></a></article>
 <p>One annual payment. We confirm the scope and charges before you pay. Neither plan guarantees a referral, interview or job. <a href="/terms">Terms</a> · <a href="/refund">Refund policy</a></p>
 </div>
}
