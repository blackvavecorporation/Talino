import {createRemoteJWKSet,jwtVerify} from 'jose'
const keys=createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'))
const admin='blackvavecorporation@gmail.com'
export async function verifyAdmin(credential,clientId,nonce,verificationKeys=keys){
 if(!clientId||!nonce||typeof credential!=='string'||credential.length>7000)return false
 try{
  const {payload}=await jwtVerify(credential,verificationKeys,{
   algorithms:['RS256'],issuer:['accounts.google.com','https://accounts.google.com'],
   audience:clientId,requiredClaims:['exp','iat','sub','nonce'],maxTokenAge:'5m',clockTolerance:10
  })
  return payload.email_verified===true&&payload.email===admin&&payload.nonce===nonce&&
   (!payload.azp||payload.azp===clientId)
 }catch{return false}
}
