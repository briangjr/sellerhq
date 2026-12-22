import {getStore} from '@netlify/blobs'
import {randomBytes,createCipheriv,createDecipheriv,timingSafeEqual,hkdfSync} from 'node:crypto'
export default async function vault(req){
 const send=(obj,status=200)=>Response.json(obj,{status,headers:{'Cache-Control':'private, no-store'}})
 const url=new URL(req.url),pass=process.env.SELLERHQ_PASSCODE,hex=process.env.EBAY_COOKIE_KEY
 if(req.method!=='POST'||req.headers.get('origin')!==url.origin||process.env.CONTEXT&&process.env.CONTEXT!=='production')return send({error:'Use the production app.'},403)
 if(!pass||pass.length<24||!/^[a-f0-9]{64}$/i.test(hex||''))return send({error:'Configure the SellerHQ passcode and cookie key first.'},503)
 const a=Buffer.from(req.headers.get('x-review-code')||''),b=Buffer.from(pass)
 if(a.length!==b.length||!timingSafeEqual(a,b))return send({error:'Check your passcode.'},401)
 try{
  const store=getStore({name:'sellerhq-private',consistency:'strong'})
  const key=hkdfSync('sha256',Buffer.from(hex,'hex'),Buffer.alloc(0),'sellerhq-portfolio-v1',32)
  const action=url.searchParams.get('action')
  if(action==='read'){
   const row=await store.getWithMetadata('ledger',{type:'arrayBuffer'})
   if(!row)return send({empty:true})
   const x=Buffer.from(row.data),dec=createDecipheriv('aes-256-gcm',key,x.subarray(0,12))
   dec.setAuthTag(x.subarray(12,28))
   const snapshot=JSON.parse(Buffer.concat([dec.update(x.subarray(28)),dec.final()]).toString())
   return send({snapshot,etag:row.etag})
  }
  if(action!=='write')return send({error:'Unknown request.'},400)
  const raw=await req.text()
  if(Buffer.byteLength(raw)>3900000)return send({error:'Backup too large. Download a local backup instead.'},413)
  const {snapshot,etag}=JSON.parse(raw)
  if(!Array.isArray(snapshot?.rows)||snapshot.version!==1)return send({error:'Invalid backup.'},400)
  const iv=randomBytes(12),enc=createCipheriv('aes-256-gcm',key,iv)
  const cipher=Buffer.concat([enc.update(JSON.stringify(snapshot)),enc.final()])
  const out=await store.set('ledger',Buffer.concat([iv,enc.getAuthTag(),cipher]),etag?{onlyIfMatch:etag}:{onlyIfNew:true})
  if(!out.modified)return send({error:'Cloud version changed. Read the latest copy first.'},409)
  return send({etag:out.etag})
 }catch{return send({error:'Cloud unavailable. Check Netlify Blobs and the original cookie key.'},503)}
}
