import {useState} from 'react'
import {compare} from './matching.mjs'

const checks=[
 [/[^\s@]+@[^\s@]+\.[^\s@]+/,'Add a professional contact email near your name.'],
 [/experience|projects?|internships?/i,'Add an Experience or Projects section. Include one example of a problem you solved.'],
 [/education|degree|university|college/i,'List your education or relevant training under a clear heading.'],
 [/skills|technologies/i,'Group your strongest tools under Skills. Include only those you can discuss.'],
 [/\d+\s*(%|users|hours|clients|days|customers|requests|records)/i,'Describe the scale of one result with a real number, such as hours saved or customers helped.']
]
export default function Checker({upgrade=true}){
 const [text,write]=useState(''),[skills,change]=useState(''),[busy,wait]=useState(false),[warning,warn]=useState('')
 async function read(e){
  const file=e.target.files[0]
  if(!file)return
  e.target.value=''
  write('');warn('');wait(true)
  let task
  try{
   if(file.size>5242880)return warn('Choose a PDF smaller than 5 MB.')
   const pdf=await import('pdfjs-dist/build/pdf.mjs')
   pdf.GlobalWorkerOptions.workerSrc='/pdf.worker.min.mjs'
   task=pdf.getDocument({data:await file.arrayBuffer(),useWorkerFetch:false,isEvalSupported:false})
   const doc=await task.promise
   if(doc.numPages>10)return warn('Choose a résumé with up to 10 pages.')
   const pages=[]
   for(let i=1;i<=doc.numPages;i++){
    const page=await doc.getPage(i)
    pages.push((await page.getTextContent()).items.map(item=>item.str).join(' '))
   }
   const result=pages.join('\n').trim()
   if(!result)return warn('No text found. Paste the text from your résumé below.')
   write(result)
  }catch{warn('Could not read this PDF. Try an unlocked text PDF or paste the text below.')}
  finally{wait(false);task?.destroy()}
 }
 const missing=checks.filter(([re])=>!re.test(text))
 const match=compare(text,skills)
 return <div className="checker">
 <p>Your résumé stays in this browser. This five-point checklist looks for common words and patterns. Employers may use different criteria.</p>
 <label>Choose a PDF (up to 5 MB)<input type="file" accept="application/pdf" disabled={busy} onChange={read}/></label>
 <div role="status">{busy?'Reading PDF…':warning}</div>
 <label>Or paste your résumé<textarea disabled={busy} value={text} onChange={e=>{write(e.target.value);warn('')}}/></label>
 <label>Target skills (optional)<input placeholder="Excel, SQL, Power BI" value={skills} onChange={e=>change(e.target.value)}/></label>
 {text.trim()&&<div className="score"><h2>Checklist · {100-20*missing.length}/100</h2>
 {missing.length?<ul>{missing.map(([,tip])=><li key={tip}>{tip}</li>)}</ul>:<p>All five signals found. Check that your strongest example relates directly to the target role.</p>}
 {skills.trim()&&<p>Keyword coverage {match.score}% · {match.missing.length?'Not found: '+match.missing.join(', '):'All listed skills found'}</p>}
 {upgrade&&<><p>Want help rewriting your résumé for a specific opening?</p><a className="cta" href="/premium">Explore Premium · ₹999/year</a></>}
 <button className="plain" onClick={()=>{write('');change('')}}>Clear results</button></div>}
 </div>
}
