import {createHmac,randomBytes,createCipheriv,createDecipheriv,timingSafeEqual} from 'node:crypto'
const scope='https://api.ebay.com/oauth/api_scope/sell.fulfillment.readonly'
const withListings='https://api.ebay.com/oauth/api_scope '+scope
const pending='__Host-seller-flow',session='__Host-seller-ebay'
const cookie=(key,val,ttl)=>key+'='+val+'; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age='+ttl
function equal(a,b){const x=Buffer.from(a||''),y=Buffer.from(b||'');return x.length===y.length&&timingSafeEqual(x,y)}
export default async function ebay(req){
 const {EBAY_CLIENT_ID:id,EBAY_CLIENT_SECRET:secret,EBAY_RUNAME:runame,EBAY_COOKIE_KEY:hex,SELLERHQ_PASSCODE:pass,EBAY_ENV:env}=process.env
 const url=new URL(req.url),q=url.searchParams,action=q.get('action')
 const issues=[]
 for(const [name,value] of Object.entries({EBAY_CLIENT_ID:id,EBAY_CLIENT_SECRET:secret,EBAY_RUNAME:runame,EBAY_ENV:env,EBAY_COOKIE_KEY:hex,SELLERHQ_PASSCODE:pass})){
  if(!value?.trim())issues.push(name+' is missing or empty')
  else if(name==='EBAY_ENV'&&!['production','sandbox'].includes(env))issues.push('EBAY_ENV must be production for live orders or sandbox for testing (lowercase, no spaces)')
  else if(name==='EBAY_COOKIE_KEY'&&!/^[a-f0-9]{64}$/i.test(hex))issues.push('EBAY_COOKIE_KEY needs exactly 64 hexadecimal characters (0–9, A–F), no spaces')
  else if(name==='SELLERHQ_PASSCODE'&&pass.length<24)issues.push('SELLERHQ_PASSCODE needs at least 24 characters')
 }
 const ready=issues.length===0
 const headers=new Headers({'Cache-Control':'no-store, private','Referrer-Policy':'no-referrer'})
 const send=(obj,status=200)=>Response.json(obj,{status,headers})
 const redirect=msg=>{headers.set('Location','/?ebay='+msg);headers.append('Set-Cookie',cookie(pending,'',0));return new Response(null,{status:303,headers})}
 const callback=req.method==='GET'&&!action
 const api=env==='production'?'https://api.ebay.com':'https://api.sandbox.ebay.com'
 const jar=Object.fromEntries((req.headers.get('cookie')||'').split(/;\s*/).map(v=>v.split('=')))
 const clear=()=>headers.append('Set-Cookie',cookie(session,'',0))
 const enc=b=>b.toString('base64url')
 function seal(name,fields,seconds){
 const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',Buffer.from(hex,'hex'),iv)
 cipher.setAAD(Buffer.from([url.origin,id,env,name].join('|')))
 const val=Buffer.concat([cipher.update(JSON.stringify({...fields,exp:Date.now()+seconds*1000})),cipher.final()])
 const token=[iv,val,cipher.getAuthTag()].map(enc).join('.')
 if(token.length>3900)throw Error()
 headers.append('Set-Cookie',cookie(name,token,seconds))
 }
 function read(name){
 try{
 const [iv,val,tag]=jar[name].split('.').map(x=>Buffer.from(x,'base64url')),dec=createDecipheriv('aes-256-gcm',Buffer.from(hex,'hex'),iv)
 dec.setAAD(Buffer.from([url.origin,id,env,name].join('|')));dec.setAuthTag(tag)
 const obj=JSON.parse(Buffer.concat([dec.update(val),dec.final()]).toString())
 return obj.exp>Date.now()?obj:null
 }catch{return null}
 }
 async function token(params){
 const res=await fetch(api+'/identity/v1/oauth2/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded',Authorization:'Basic '+Buffer.from(id+':'+secret).toString('base64')},body:new URLSearchParams(params),signal:AbortSignal.timeout(15000)})
 const body=await res.json()
 if(!res.ok&&body.error==='invalid_grant')return null
 if(!res.ok||!body.access_token)throw Error()
 return body
 }
 const sess=ready&&read(session)
 if(action==='status'&&req.method==='GET'&&!ready&&req.headers.get('X-SellerHQ')==='1'){
  return send({ready:false,linked:false,environment:null,error:'Check sellerheadquarters in Netlify. '+issues.join('. ')+'. Set these for Production and Functions, then redeploy.'},409)
 }
 if(action==='status'&&req.method==='GET')return send({ready,linked:!!sess,environment:ready?env:null})
 if(!callback&&(req.method!=='POST'||req.headers.get('origin')!==url.origin||req.headers.get('x-sellerhq')!=='1'))return send({error:'Use the SellerHQ app.'},403)
 if(action==='disconnect'){clear();headers.append('Set-Cookie',cookie(pending,'',0));return send({linked:false})}
 if(!ready)return callback?redirect('setup'):send({error:'Complete the eBay setup on Netlify.'},503)
 try{
 if(action==='start'||action==='startListings'){
 const listings=action==='startListings'
 if(!equal(req.headers.get('x-review-code'),pass))return send({error:'Check your private access code.'},401)
 const state=enc(randomBytes(32))
 seal(pending,{state,listings},600)
 const dest=new URL(env==='production'?'https://auth.ebay.com/oauth2/authorize':'https://auth.sandbox.ebay.com/oauth2/authorize')
 dest.search=new URLSearchParams({client_id:id,redirect_uri:runame,response_type:'code',scope:listings?withListings:scope,state})
 return send({authorize:dest.href})
 }
 if(callback){
 const flow=read(pending)
 if(!flow||!equal(flow.state,q.get('state')))return redirect('expired')
 if(q.has('error')||!q.get('code'))return redirect('declined')
 const result=await token({grant_type:'authorization_code',code:q.get('code'),redirect_uri:runame})
 if(!result?.refresh_token)return redirect('failed')
 seal(session,{refresh:result.refresh_token,listings:!!flow.listings},Math.min(result.refresh_token_expires_in||2592000,2592000))
 return redirect('linked')
 }
 if(action!=='orders'&&action!=='listings')return send({error:'Unknown action.'},400)
 if(!sess)return send({error:'Connect eBay again.'},401)
 if(action==='listings'&&(!sess.listings||env!=='production'))return send({needsConsent:true,environment:env})
 const result=await token({grant_type:'refresh_token',refresh_token:sess.refresh,scope:action==='listings'?withListings:scope})
 if(!result){clear();return send({error:'Authorization expired. Reconnect eBay.'},401)}
 if(action==='listings')return await activeListings(api,result.access_token,Number(q.get('page')||1),send)
 const end=new Date(),start=new Date(end-30*86400000)
 const query=new URLSearchParams({limit:'50',filter:'creationdate:['+start.toISOString()+'..'+end.toISOString()+']'})
 const res=await fetch(api+'/sell/fulfillment/v1/order?'+query,{headers:{Authorization:'Bearer '+result.access_token},signal:AbortSignal.timeout(20000)})
 if(!res.ok)throw Error()
 const json=await res.json()
 return send({total:json.total,orders:(json.orders||[]).map(o=>({id:o.orderId,lines:(o.lineItems||[]).map(l=>({item:l.legacyItemId,qty:l.quantity,usd:l.lineItemCost?.value,key:l.lineItemId?createHmac('sha256',Buffer.from(hex,'hex')).update('sellerhq-line:'+l.lineItemId).digest('hex'):null})),date:o.creationDate?.slice(0,10),title:o.lineItems?.map(l=>l.title).join(' • '),payment:o.orderPaymentStatus,shipping:o.orderFulfillmentStatus,cancel:o.cancelStatus?.cancelState,total:o.pricingSummary?.total?.value,currency:o.pricingSummary?.total?.currency}))})
 }catch{return callback?redirect('failed'):send({error:'eBay could not complete this request. Check your setup or retry.'},502)}
}
async function activeListings(api,access,page,send){
 if(!Number.isInteger(page)||page<1||page>9999)return send({error:'Invalid page.'},400)
 const response=await fetch(api+'/ws/api.dll',{method:'POST',headers:{
  'Content-Type':'text/xml','X-EBAY-API-IAF-TOKEN':access,
  'X-EBAY-API-SITEID':'0','X-EBAY-API-COMPATIBILITY-LEVEL':'1455',
  'X-EBAY-API-CALL-NAME':'GetMyeBaySelling'
 },body:'<?xml version="1.0" encoding="utf-8"?><GetMyeBaySellingRequest xmlns="urn:ebay:apis:eBLBaseComponents"><ActiveList><Include>true</Include><Pagination><EntriesPerPage>100</EntriesPerPage><PageNumber>'+page+'</PageNumber></Pagination></ActiveList><HideVariations>true</HideVariations></GetMyeBaySellingRequest>',signal:AbortSignal.timeout(20000)})
 const xml=await response.text()
 const tag=(s,k)=>s.split('<'+k+'>')[1]?.split('</'+k+'>')[0]||''
 if(!response.ok||!['Success','Warning'].includes(tag(xml,'Ack')))return send({error:'eBay could not return active listings. Reconnect for listing access or paste the item number.'},502)
 const active=tag(xml,'ActiveList'),items=[]
 for(const part of active.split('<Item>').slice(1)){
  const item=part.split('</Item>')[0],id=tag(item,'ItemID')
  if(!/^\d{9,15}$/.test(id))continue
  const title=tag(item,'Title').replace(/^<!\[CDATA\[|\]\]>$/g,'').replaceAll('&quot;','"').replaceAll('&apos;',"'").replaceAll('&lt;','<').replaceAll('&gt;','>').replaceAll('&amp;','&')
  const image=tag(item,'GalleryURL').replaceAll('&amp;','&')
  const price=item.match(/<CurrentPrice[^>]*currencyID=["']USD["'][^>]*>([0-9.]+)</)
  const auction=/^Chinese|^Dutch/.test(tag(item,'ListingType'))
  items.push({id,title,...(image?{image}:{}),...(price&&!auction?{askCents:Math.round(Number(price[1])*100)}:{})})
 }
 return send({items,more:Number(tag(active,'TotalNumberOfPages'))>page})
}
