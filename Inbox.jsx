import {Operations} from './Dashboard'
import {useState} from 'react'
import {stages} from './stages.mjs'
import {Download,LogOut,Trash2} from 'lucide-react'

export default function Inbox({data,manage,changeStage}){
 const [search,setSearch]=useState('')
 const [stage,setStage]=useState('')
 const [view,setView]=useState('all')
 const [saving,setSaving]=useState(null)
 const [feedback,setFeedback]=useState('')
 const query=search.trim().toLowerCase()
 async function save(row,next){
  setFeedback('')
  setSaving(row.id)
  try{await changeStage(row.id,next);setFeedback('Status saved.')}
  catch(error){setFeedback(error.message)}
  finally{setSaving(null)}
 }
 return <div className="desk">
 <div className="deskTitle"><h2>Team inbox</h2><button onClick={()=>manage()}><LogOut/>Log out</button></div>
 <div className="metrics">{[['Profiles',data.requests.length],['New',data.requests.filter(x=>x.stage==='New').length],['Referred',data.requests.filter(x=>x.stage==='Referred').length],['Messages',data.messages.length]].map(([title,n])=><div key={title}>{title}<strong>{n}</strong></div>)}</div>
 <Operations people={data.requests}/><div className="filters">
 <label>Search<input type="search" placeholder="Name, phone, email, skills or role" value={search} onChange={e=>setSearch(e.target.value)}/></label>
 <label>Show<select value={view} onChange={e=>setView(e.target.value)}><option value="all">All records</option><option value="requests">Profiles</option><option value="messages">Messages</option></select></label>
 <label>Profile status<select disabled={view==='messages'} value={stage} onChange={e=>setStage(e.target.value)}><option value="">All statuses</option>{stages.map(x=><option key={x}>{x}</option>)}</select></label>
 </div>
 <div role="status">{feedback}</div>
 <div id="rows">{Object.entries(data).map(([table,list])=>{
 if(view!=='all'&&view!==table)return null
 const profiles=table==='requests'
 const filtered=list.filter(row=>(!profiles||!stage||row.stage===stage)&&Object.values(row).join(' ').toLowerCase().includes(query))
 return <div key={table}><h3>{profiles?'Profiles':'Messages'} ({filtered.length})</h3>
 {!filtered.length&&<p>{list.length?'No matches. Try a different search or filter.':'Nothing here yet.'}</p>}
 {filtered.map(row=><article key={row.id}>
 <div className="applicant"><strong>{profiles?row.name:row.email}</strong><time>{row.submitted} UTC</time></div>
 {profiles?<><div className="jobline">{row.role} · {row.city} · {row.experience}</div>
 <div className="contacts"><a href={'mailto:'+encodeURIComponent(row.email)}>{row.email}</a>{row.mobile&&<a href={'tel:'+row.mobile}>{row.mobile}</a>}</div>
 <div><b>Skills</b> {row.skills}</div></>:<p>{row.message}</p>}
 <div className="tools">
 {profiles&&<label>Review status<select disabled={saving!==null} value={row.stage} onChange={e=>save(row,e.target.value)}>{stages.map(x=><option key={x}>{x}</option>)}</select></label>}
 {!!row.hasResume&&<a className="more" href={'/api/resume?id='+row.id} download><Download/>Resume (PDF)</a>}
 <button className="remove" onClick={()=>manage(table,row.id)}><Trash2/>Delete</button>
 </div></article>)}</div>
 })}</div></div>
}
