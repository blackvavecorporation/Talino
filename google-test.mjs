import {SignJWT,generateKeyPair} from 'jose'
import assert from 'node:assert/strict'
import {verifyAdmin} from './google-admin.mjs'
import worker from './worker.mjs'
const {publicKey,privateKey}=await generateKeyPair('RS256')
const client='test.apps.googleusercontent.com'
const claims={email:'blackvavecorporation@gmail.com',email_verified:true,nonce:'test',sub:'123',iss:'https://accounts.google.com',aud:client}
for(const change of [{},{email:'other@gmail.com'},{email_verified:false},{nonce:'wrong'},{aud:'other'},{iss:'other'},{azp:'other'}]){
 const jwt=await new SignJWT({...claims,...change}).setProtectedHeader({alg:'RS256'}).setIssuedAt().setExpirationTime('5m').sign(privateKey)
 assert.equal(await verifyAdmin(jwt,client,'test',publicKey),!Object.keys(change).length)
}
const origin='https://talino.test'
const res=await worker.fetch(new Request(origin+'/api/login',{method:'POST',headers:{origin,'content-type':'application/json','content-length':'12'},body:'{"key":"123"}'}),{GOOGLE_CLIENT_ID:client,LIMIT:{limit:async()=>({success:true})}})
assert.equal(res.status,401)
console.log('Google token checks and old key rejection passed')
