export const maxFile=5*1024*1024
export const duplicate='A profile already uses this email or mobile number. To update it, use Contact.'
export function profile(b){
 const fields=['name','email','role','skills','city','experience','mobile']
 const values=fields.map(k=>typeof b[k]==='string'?b[k].trim():'')
 if(b.consent!=='on'||values.some((v,i)=>!v||v.length>[80,254,100,300,80,30,25][i]||/[\x00-\x1f]/.test(v)))return
 values[1]=values[1].toLowerCase()
 if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(values[1]))return
 if(!['Fresher','Under 1 year','1–3 years','4–6 years','7+ years'].includes(values[5]))return
 values[6]=normalizeMobile(values[6])
 if(values[6])return values
}
export function normalizeMobile(value){
 let phone=value.replace(/[\s()-]/g,'')
 if(/^(?:0|91)?[6-9]\d{9}$/.test(phone))phone='+91'+phone.slice(-10)
 if(!/^\+[1-9]\d{7,14}$/.test(phone)||phone.startsWith('+91')&&!/^\+91[6-9]\d{9}$/.test(phone))return
 return phone
}
export async function pack(bytes){
 const stream=new Blob([bytes]).stream().pipeThrough(new CompressionStream('gzip'))
 const zipped=new Uint8Array(await new Response(stream).arrayBuffer())
 return zipped.length<bytes.length?zipped:bytes
}
export function unpack(bytes){
 const stream=new Blob([bytes]).stream()
 return bytes[0]===31?stream.pipeThrough(new DecompressionStream('gzip')):stream
}
export function isPdf(bytes){
 const decode=new TextDecoder()
 return decode.decode(bytes.slice(0,5))==='%PDF-'&&decode.decode(bytes.slice(-1024)).includes('%%EOF')
}
