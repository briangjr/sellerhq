import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'
import handler,{filterMarket} from './netlify/functions/grade.mjs'
let calc=vm.runInNewContext(readFileSync('public/grade.js','utf8')+';gradeMath')
const scenario=(prices,band='9',cost=20)=>calc(prices,cost,10,25,10,5,band)
let x=scenario([100,120,150,250])
assert.equal(x.items[2].profit,75)
assert.equal(x.items[2].delta,10)
assert.equal(x.items[1].delta,-17)
assert.equal(x.threshold,138.89)
assert.equal(x.verdict,'Grade-sensitive')
assert.equal(scenario([100,110,120,300]).verdict,'Hold off on grading')
assert.equal(scenario([100,160,170,300],'uncertain').verdict,'Inspect again')
assert.equal(scenario([100,160,170,300],'below8').verdict,'Hold off on grading')
assert.equal(scenario([100,160,170,300],'9',null).verdict,'Check purchase cost')
assert.equal(scenario([100,160,170,300]).verdict,'Consider grading')
assert.equal(scenario([null,160,170,300]).verdict,'Review needed')
const url='https://example.com/card',row={date:new Date().toISOString().slice(0,10),title:'Sample PSA 9',grade:'9',kind:'sold',usd:75,url,match:'confirmed'},out=[{action:{sources:[{url}]}}]
assert.equal(filterMarket([row,row,{...row,url:'https://example.net/'}],out).length,1)
for(let bad of [{date:'2000-02-02'},{title:'Test PSA 9.5'},{title:'Sample PSA 10'},{usd:0}])assert.equal(filterMarket([{...row,...bad}],out).length,0)
const pass='a'.repeat(30)
function call(body,code=pass){return handler(new Request('http://localhost/test',{method:'POST',headers:{'X-Review-Code':code},body:JSON.stringify({card:'sample',...body})}))}
delete process.env.OPENAI_API_KEY
assert.equal((await call({})).status,503)
process.env.SELLERHQ_PASSCODE=pass;process.env.OPENAI_API_KEY='test'
assert.equal((await call({},'wrong')).status,401)
assert.equal((await call({mode:'inspect',photos:[]})).status,400)
let payload
global.fetch=async(_,opt)=>{payload=JSON.parse(opt.body);return Response.json({status:'completed',output:[...out,{content:[{type:'output_text',text:JSON.stringify(payload.tools?{matches:[row]}:{band:'9'})}]}]})}
assert.equal((await (await call({mode:'market',notes:'private'})).json()).matches.length,1)
assert(!JSON.stringify(payload.input).includes('private'))
assert.equal((await (await call({mode:'inspect',notes:'nick',photos:Array(2).fill('data:image/jpeg;base64,AAAA')})).json()).band,'9')
assert(JSON.stringify(payload.input).includes('nick'))
assert.equal(payload.input[0].content.filter(x=>x.type==='input_image').length,2)
console.log('Profit scenarios, evidence filters and simulated AI requests passed.')
const fs=readFileSync
const elements=new Map(),stub=selector=>{
 if(!elements.has(selector))elements.set(selector,{value:'',innerHTML:'',addEventListener(){},insertAdjacentHTML(){},checkValidity(){return true}})
 return elements.get(selector)
}
const sandbox={document:{querySelector:stub,querySelectorAll:()=>[]},localStorage:{},console,crypto:globalThis.crypto,window:{scrollTo(){}},Date}
stub('dialog').showModal=()=>{}
vm.createContext(sandbox)
for(let f of ['scan','app','grade'])vm.runInContext(fs('public/'+f+'.js','utf8'),sandbox)
sandbox.gradeOpen()
assert(stub('dialog').innerHTML.includes('Analyze front and back'))
for(const [k,v] of Object.entries({fee:10,basis:20,grading:25,roundtrip:10,selling:5,price0:100,price1:120,price2:150,price3:250}))stub('#'+k).value=String(v)
stub('#confirmed').checked=true
vm.runInContext("activeReview.inspection={band:'9'};gradeUpdate()",sandbox)
assert(stub('#decision').innerHTML.includes('Grade-sensitive'))
assert(stub('#outcomes').innerHTML.includes('$75.00'))
console.log('Dashboard startup, review form and scenario rendering passed in DOM stub.')
