export const config = { api: {bodyParser:false} }
export default async function api(req,res){
 if(process.env.VERCEL || process.env.NEXT_PUBLIC_VIEW_ONLY==='yes')return res.status(503).json('Preview only. No data saved.')
 const {default:handler}=await import('../../backend.mjs')
 return handler(req,res)
}
