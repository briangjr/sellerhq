import assert from 'node:assert/strict'
import handler from './netlify/functions/ebay.mjs'
const origin='https://app.example',base=origin+'/.netlify/functions/ebay'
const code='test-access-code-000000000000000000'
Object.assign(process.env,{EBAY_CLIENT_ID:'test',EBAY_CLIENT_SECRET:'example',EBAY_COOKIE_KEY:'1'.repeat(64),EBAY_ENV:'sandbox',SELLERHQ_PASSCODE:code,EBAY_RUNAME:'test-runame'})
function call(action,cookie='',extra={}){
 return handler(new Request(base+'?'+action,{method:['action=start','action=orders','action=disconnect'].includes(action)?'POST':'GET',headers:{origin,'X-SellerHQ':'1','X-Review-Code':code,cookie,...extra}}))
}
const jar=(r,key)=>r.headers.getSetCookie().find(c=>c.startsWith(key+'=')).split(';')[0]
let calls=0
global.fetch=async(u,options)=>{
 calls++
 if(u.includes('oauth2/token')){
 assert.equal(new URL(u).hostname,'api.sandbox.ebay.com')
 assert.equal(options.body.get('code')||options.body.get('refresh_token'),'example+token')
 return Response.json({refresh_token:'example+token',access_token:'access'})
 }
 assert(u.includes('/sell/fulfillment/v1/order?'))
 assert.equal(options.headers.Authorization,'Bearer access')
 return Response.json({total:1,orders:[{orderId:'test-1',buyer:{email:'private'},lineItems:[{title:'Test card'}]}]})
}
assert.equal((await call('action=start','',{'X-Review-Code':'wrong'})).status,401)
assert.equal((await call('action=start','',{origin:'https://bad.example'})).status,403)
const start=await call('action=start'),dest=new URL((await start.json()).authorize)
assert.equal(dest.hostname,'auth.sandbox.ebay.com')
assert(dest.searchParams.get('scope').endsWith('sell.fulfillment.readonly'))
const flow=jar(start,'__Host-seller-flow')
assert.equal((await call('code=bad&state=wrong',flow)).headers.get('location'),'/?ebay=expired')
assert.equal(calls,0)
const callback=await call('code=example%2Btoken&state='+dest.searchParams.get('state'),flow)
assert.equal(callback.headers.get('location'),'/?ebay=linked')
const session=jar(callback,'__Host-seller-ebay')
assert(!session.includes('example'))
assert((await (await call('action=status',session)).json()).linked)
const results=await (await call('action=orders',session)).json()
assert.equal(results.orders[0].title,'Test card')
assert(!JSON.stringify(results).includes('private'))
assert.equal(jar(await call('action=disconnect',session),'__Host-seller-ebay'),'__Host-seller-ebay=')
assert.equal((await call('action=orders')).status,401)
console.log('Mock OAuth, state checks, refresh, read-only orders and disconnect passed.')
