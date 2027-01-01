import {copyFileSync} from 'node:fs'
copyFileSync('node_modules/pdfjs-dist/build/pdf.worker.min.mjs','public/pdf.worker.min.mjs')
export default {
 ...(process.env.CF_BUILD?{output:'export'}:{}),
 distDir:process.env.CF_BUILD?'out':process.env.CHECK_PREVIEW ? '.preview' : '.next',
 env:{NEXT_PUBLIC_CLOUD:process.env.CF_BUILD?'yes':'no',NEXT_PUBLIC_VIEW_ONLY:process.env.VERCEL || process.env.CHECK_PREVIEW ? 'yes' : 'no'},
 poweredByHeader:false,
 async headers(){
 return [{source:'/:path*',headers:[
 {key:'X-Content-Type-Options',value:'nosniff'},
 {key:'Referrer-Policy',value:'no-referrer'},
 {key:'Content-Security-Policy',value:"default-src 'self'; script-src 'self'"+(process.env.NODE_ENV==='development'?" 'unsafe-eval'":"")+"; style-src 'self' 'unsafe-inline'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"}
 ]}]
 }
}
