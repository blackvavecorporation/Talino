export const statuses=['Saved','Applied','Interview','Offer','Closed']
export function compare(skills,required){
 const list=[...new Set(required.split(/[,;\n]/).map(x=>x.trim()).filter(Boolean))]
 const words=skills.toLowerCase().split(/[^a-z0-9+#.]+/)
 const missing=list.filter(x=>!(' '+words.join(' ')+' ').includes(' '+x.toLowerCase()+' '))
 return {missing,score:list.length?Math.round(100*(1-missing.length/list.length)):0}
}
