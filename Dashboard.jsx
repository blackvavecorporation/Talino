import {useState,useEffect} from 'react'
import {statuses,compare} from './matching.mjs'
const date=n=>new Date(n).toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'})
function usePortal(team=false){
 const [data,set]=useState(null),[error,warn]=useState(''),[busy,wait]=useState(false)
 async function call(action,fields={}){
  wait(true);warn('')
  try{
   const res=await fetch('/api/portal',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...fields,team,action})})
   const result=await res.json()
   if(!res.ok){
    if(res.status===401)set(null)
    if(action==='load'&&res.status===401)return
    throw Error(result||'Please try again.')
   }
   if(action==='issue'||action==='coach')return result
   if(action==='signin')return await call('load')
   set(action==='exit'?null:result)
   return true
  }catch(e){warn(e.message)}finally{wait(false)}
 }
 const submit=(action,extra={})=>async e=>{
  e.preventDefault()
  const form=e.currentTarget
  if(await call(action,{...Object.fromEntries(new FormData(form)),...extra}))form.reset()
 }
 return {data,call,submit,busy,notice:<div role="status">{busy?'Updating…':error}</div>}
}
function Review(){
 const [text,write]=useState(''),[skills,change]=useState('')
 const checks=[['Contact email',/@/],['Experience or projects',/experience|projects/i],['Education',/education|degree/i],['Skills',/skills/i],['Measurable result',/\d+\s*(%|users|hours|clients|days)/i]]
 const missing=checks.filter(([,re])=>!re.test(text))
 const match=compare(text,skills)
 return <details><summary>Résumé check</summary>
 <p>Check structure and keywords locally. This checklist is not an employer’s ATS score.</p>
 <label>Paste résumé text<textarea value={text} onChange={e=>write(e.target.value)}/></label>
 <label>Required skills, comma separated<input value={skills} onChange={e=>change(e.target.value)}/></label>
 {text&&<><b>Checklist · {100-20*missing.length}/100</b><p>{missing.length?'Review: '+missing.map(x=>x[0]).join(', '):'All five checks passed.'}</p>
 {skills&&<p>Keyword coverage {match.score}% · {match.missing.join(', ')||'All listed skills found'}</p>}</>}
 </details>
}
export default function Dashboard(){
 const {call,submit,data,busy,notice}=usePortal()
 const [advice,display]=useState('')
 const [invite,setInvite]=useState('')
 useEffect(()=>{
  if(/^#invite=[a-f0-9-]{36}$/.test(location.hash))setInvite(location.hash.slice(8))
  call('load')
 },[])
 if(!data)return <><div className="inviteNote"><b>Refer & earn ₹100</b><p>Annual members can sign in to share their invite link. A friend must apply the code before their first verified ₹999 payment.</p></div><form className="portal tile" onSubmit={submit('signin')}>
 <label>Email<input name="email" type="email" autoComplete="username" required/></label>
 <label>Private key<input name="key" type="password" autoComplete="current-password" required/></label>
 <button disabled={busy}>Sign in</button>{notice}
 <a href="/get-referral">Create a free profile →</a><a href="/contact">Need a key? Ask us to verify your profile.</a></form></>
 const {person:p,until,matches,tickets,checkout}=data
 const paid=until>Date.now()
 return <div className="portal">{notice}
 <div className="tile wide rewardBox">
 <h2>Refer a friend & earn ₹100</h2>
 <p>Annual members earn ₹100 for each friend who applies their code before buying their first ₹999 plan. TalinoRef verifies the payment and pays rewards manually.</p>
 {paid?<Share code={data.code}/>:<a href="/services">Explore annual support →</a>}
  {data.invited?<p>Invitation recorded.</p>:!until&&<form onSubmit={submit('invite')}><label>Have an invite code?<input name="code" defaultValue={invite} required/></label><button disabled={busy}>Apply code</button></form>}
 <p>Pending ₹{100*data.rewards.filter(r=>!r.settled).length} · Paid ₹{100*data.rewards.filter(r=>r.settled).length}</p>
 <a href="/terms">Reward terms →</a></div>
 <div className="tile"><div className="bar"><h2>{p.name}</h2><button onClick={()=>call('exit')}>Sign out</button></div>
 <p>{p.role} · {p.city} · {p.experience}</p><p>{p.skills}</p>
 <b>Referral · {p.stage}</b><p>{p.pdf?'Profile 100% complete':'Profile 90% complete · Optional résumé missing'}</p>
 <progress max="100" value={p.pdf?100:90}/>
 <a href="/contact">Request a profile update →</a></div>
 <div className="tile"><h2>{paid?'Personal support':'Free matching'}</h2>
 {until&&<p>{paid?'Valid until ':'Expired '}{date(until)}</p>}
 {paid?<><form onSubmit={submit('support')}><label>Ask for résumé edits, LinkedIn advice, a job search plan or mock interview<textarea name="question" required maxLength={800}/></label><button disabled={busy}>Request help</button></form></>:<>
 <p>Get personal application help for ₹999 a year, about ₹2.74 a day.</p>
 <a href="/services">Review services and terms →</a>
 <a className="cta" href={checkout||'/contact?plan=annual'}>{checkout?'Pay ₹999 · Razorpay':'Request annual support'}</a>
 {checkout&&<p>Use your profile email. Activation follows team verification.</p>}</>}
 {tickets.map(t=><article key={t.id}><b>{date(t.created)} · {t.question}</b><p>{t.answer||'Awaiting team reply'}</p></article>)}</div>
 <div className="tile wide"><h2>Jobs & applications</h2><p>Ranked by listed skills found in your profile. Check location and eligibility before applying. Tracking a role does not submit an application.</p>
 {!matches.length&&<p>No openings posted yet. We’ll email you if we find a fit.</p>}
 {matches.map(j=><article key={j.id}><div className="bar"><a href={j.link} target="_blank" rel="noreferrer">{j.title} ↗</a><b>{j.score}% skill overlap</b></div>
 <p>{j.company} · {j.city} · {j.skills}</p>
 {j.missing.length>0&&<p>Not listed on your profile: {j.missing.join(', ')}</p>}
 <label>My progress<select disabled={busy} value={j.status||''} onChange={e=>call('track',{id:j.id,status:e.target.value})}><option value="" disabled>Track this job</option>{statuses.map(x=><option key={x}>{x}</option>)}</select></label></article>)}</div>
 <div className="tile wide"><Review/>
 {paid&&data.whatsapp&&<a href={'https://wa.me/'+data.whatsapp}>Open WhatsApp support ↗</a>}
 {paid&&data.coach&&<details><summary>AI career coach</summary><form onSubmit={async e=>{e.preventDefault();display((await call('coach',{text:e.target.elements.prompt.value}))?.advice||'')}}>
 <label>Résumé excerpt, target role or interview answer<textarea name="prompt" required maxLength={4000}/></label>
 <label><input type="checkbox" required/> I agree to send this text to the AI provider. I removed personal information.</label><button disabled={busy}>Get suggestions</button></form><p style={{whiteSpace:'pre-wrap'}}>{advice}</p></details>}
</div></div>
}
export function Operations({people}){
 const {data,call,submit,busy,notice}=usePortal(true)
 const [key,show]=useState('')
 const [owner,select]=useState('')
 const now=Date.now()
 return <details className="portalOps" onToggle={e=>{if(e.currentTarget.open)call('load');else show('')}}><summary>Jobs, memberships & support</summary>{notice}
 {data&&<div className="portal">
 <div className="tile"><h3>Memberships</h3>
 <b>₹{data.payments.length*999} recorded · {data.payments.filter(x=>x.untilDate>now).length} active</b>
 <label>Candidate<select value={owner} onChange={e=>{select(e.target.value);show('')}}><option value="">Select a profile</option>{people.map(p=><option key={p.id} value={p.id}>{p.email}</option>)}</select></label>
 {owner&&<><button disabled={busy} onClick={async()=>{if(confirm('Identity verified? This replaces the previous key and ends the candidate session.'))show((await call('issue',{owner}))?.key||'')}}>Replace sign-in key</button>
 {key&&<code>{key}</code>}
 <form key={owner} onSubmit={e=>{e.preventDefault();if(confirm('Verified receipt of ₹999 from this candidate?'))submit('paid',{owner})(e)}}><label>Verified payment reference<input name="ref" required maxLength={120}/></label><button disabled={busy}>Activate 365 days</button></form></>}
 {data.payments.map(p=><p key={p.ref}>{people.find(x=>String(x.id)===p.owner)?.email} · {p.ref} · ends {date(p.untilDate)} {p.untilDate>now&&p.untilDate-now<30*86400000?'· Renewal due':''}</p>)}</div>
 <div className="tile"><h3>Publish an opening</h3><form onSubmit={submit('post')}>
 {['title','company','city','skills','link'].map(x=><label key={x}>{x==='skills'?'Skills (comma separated)':x==='link'?'HTTPS application link':x}<input name={x} required maxLength={350} type={x==='link'?'url':'text'}/></label>)}
 <button disabled={busy}>Publish job</button></form>
 {data.jobs.map(j=><article key={j.id}>{j.title} · {j.company}<Draft job={j} people={people}/><button onClick={()=>confirm('Remove job and its tracking records?')&&call('close',{id:j.id})}>Remove</button></article>)}</div>
 <div className="tile wide"><h3>Verified referrals</h3>
 {data.rewards.map(r=><article key={r.invitee}>₹100 to {people.find(p=>String(p.id)===r.sponsor)?.email} · Candidate {r.invitee}
 {r.settled?' · Paid '+date(r.settled):<button onClick={()=>confirm('Already paid ₹100 to this member?')&&call('settle',{owner:r.invitee})}>Record payout</button>}</article>)}</div>
 <div className="tile wide"><h3>Support · {data.tickets.filter(t=>!t.answer).length} pending</h3>
 {data.tickets.map(t=><article key={t.id}><b>{t.email} · {date(t.created)}</b><p>{t.question}</p>{t.answer||<form onSubmit={submit('reply',{id:t.id})}><label>Reply<textarea name="answer" required maxLength={1000}/></label><button disabled={busy}>Post reply</button></form>}</article>)}</div>
 </div>}</details>
}

function Draft({job,people}){
 const matches=people.filter(p=>compare(p.skills,job.skills).score>0)
 const body=encodeURIComponent(job.title+' at '+job.company+' · '+job.city+'\n'+job.skills+'\n'+job.link)
 return <details><summary>{matches.length} profiles with overlapping skills</summary>
 {matches.map(p=><p key={p.id}>{p.email} · {p.city} · {compare(p.skills,job.skills).score}%</p>)}
 {!!matches.length&&<a href={'mailto:?bcc='+matches.slice(0,25).map(p=>encodeURIComponent(p.email)).join(',')+'&subject=TalinoRef%20opening&body='+body}>Review email draft (up to 25)</a>}</details>
}

function Share({code}){
 const [status,set]=useState('')
 const link=location.origin+'/get-referral#invite='+code
 const text='Join TalinoRef for free job matching. If you choose annual support, open your dashboard after signup and apply my code before paying ₹999. I earn ₹100 after your first verified payment. '+link
 async function copy(){
  try{await navigator.clipboard.writeText(link);set('Invite link copied.')}
  catch{set('Select and copy the link below.')}
 }
 return <><div className="shareActions"><button type="button" onClick={copy}>Copy invite link</button>
 <a className="cta" href={'https://wa.me/?text='+encodeURIComponent(text)} target="_blank" rel="noreferrer">Share on WhatsApp ↗</a></div>
 <span role="status">{status}</span>
 <label>Invite link<input readOnly onFocus={e=>e.target.select()} value={link}/></label>
 <span>Invite code</span><code>{code}</code></>
}
