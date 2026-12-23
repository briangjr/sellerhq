// Prices are integral cents. Only user-confirmed sales of the same grade qualify.
var horizon=30,marketView='All',marketQuery='',marketSort='Value',allocation='Sport'
function gradeOf(r){return ['7','8','9','10'].includes(r.trackGrade)?r.trackGrade:'raw'}
function gradeLabel(g){return g==='raw'?'Raw':'PSA '+g}
function historyOf(r){
 return (Array.isArray(r.comps)?r.comps:[]).filter(x=>x&&x.grade===gradeOf(r)&&Number.isSafeInteger(x.cents)&&x.cents>0&&/^\d{4}-\d\d-\d\d$/.test(x.day)&&x.day<=date(0)&&Number.isFinite(Date.parse(x.day))).sort((a,b)=>b.day.localeCompare(a.day))
}
function distance(a,b){return Math.round((Date.parse(a)-Date.parse(b))/86400000)}
function mid(values){const v=values.slice().sort((a,b)=>a-b),i=v.length>>1;return !v.length?null:v.length%2?v[i]:Math.round((v[i-1]+v[i])/2)}
function quote(hist,d){
 const past=hist.filter(x=>x.day<=d)
 if(!past.length)return null
 const recent=past.filter(x=>distance(past[0].day,x.day)<=90).slice(0,5)
 return mid(recent.map(x=>x.cents))
}
function valuation(r,h,d){
 const estimate=quote(h,d)
 if(estimate!=null)return estimate
 return r.added&&r.added<=d&&r.entryGrade===gradeOf(r)&&Number.isSafeInteger(r.entryValue)?r.entryValue:null
}
function tracked(r,i){
 const h=historyOf(r),value=valuation(r,h,date(0)),prior=valuation(r,h,date(horizon||36500))??(!horizon&&h.length?quote(h,h.at(-1).day):null)
 const change=prior&&value!==null?100*(value/prior-1):null
 const n=h.filter(x=>x.day>=date(90)).length
 const signal=value===null?'Unpriced':!h.length?'Entry only':!n?'Stale':n>=5?'High':n>=3?'Medium':'Low'
 const hit=h.length>0&&signal!=='Stale'&&value!==null&&r.target>0&&(r.direction==='below'?value<=r.target:value>=r.target)
 return {r,i,h,value,change,signal,hit}
}
function cash(v){return v==null?'—':money(v)}
function signed(v,pct=false){
 if(v==null)return '—'
 return '<span class="'+(v<0?'loss':'gain')+'">'+(v>0?'+':'')+(pct?v.toFixed(1)+'%':money(v))+'</span>'
}
function metricBox(label,value){return '<div><small>'+label+'</small><strong>'+value+'</strong></div>'}
function plotPrices(points){
 if(!points.length)return '<div class="noPrice">Add a confirmed sale to start the price history.</div>'
 const values=points.map(p=>p.v),lo=Math.min(...values),hi=Math.max(...values)
 const first=points[0].d,last=points.at(-1).d,span=distance(last,first)
 const nodes=points.map(({d,v})=>[span?8+584*distance(d,first)/span:300,hi===lo?73:135-120*(v-lo)/(hi-lo)])
 const path=nodes.map(([x,y],j)=>j?'H'+x+'V'+y:'M'+x+' '+y).join(' ')
 const [x,y]=nodes.at(-1)
 return '<div class="pricechart"><div class="row"><small>'+first+'</small><b>'+cash(values.at(-1))+' · '+last+'</b></div><svg viewBox="0 0 600 150" preserveAspectRatio="none" aria-label="History of recorded values"><defs><linearGradient id="mpFade" x2="0" y2="1"><stop stop-color="#d11135" stop-opacity=".3"/><stop offset="1" stop-color="#d11135" stop-opacity="0"/></linearGradient></defs><path d="M0 15H600 M0 75H600 M0 135H600" stroke="var(--rule)" stroke-dasharray="4 5"/><path fill="url(#mpFade)" d="'+path+' V150 H'+nodes[0][0]+'Z"/><path fill="none" stroke="#e42b4b" stroke-width="3" d="'+path+'"/><circle cx="'+x+'" cy="'+y+'" r="6" fill="#ed294c"/></svg>'+(points.length>1?'<input aria-label="Explore history" type="range" min="0" max="'+(points.length-1)+'" value="'+(points.length-1)+'">':'<small>One observation · '+last+'</small>')+'</div>'
}
function scrub(root,points){
 const input=root.querySelector('.pricechart input')
 if(input)input.oninput=()=>{const p=points[+input.value];root.querySelector('.pricechart b').textContent=cash(p.v)+' · '+p.d}
}
function rangeBar(fn){return '<div class="range">'+[[1,'1D'],[7,'1W'],[30,'1M'],[90,'3M'],[365,'1Y'],[0,'All']].map(([n,label])=>'<button class="'+(horizon===n?'chosen':'')+'" onclick="horizon='+n+';'+fn+'">'+label+'</button>').join('')+'</div>'}
function curve(rows,portfolio){
 const ds=new Set(),start=horizon?date(horizon):'0000-01-01'
 if(horizon)ds.add(start)
 for(const {r,h} of rows){
  if(portfolio&&r.date>=start)ds.add(r.date)
  if(r.added&&r.added>=start)ds.add(r.added)
  for(const e of h)if(e.day>=start)ds.add(e.day)
 }
 if(rows.some(t=>t.value!=null))ds.add(date(0))
 return [...ds].sort().flatMap(d=>{
  const vals=rows.filter(t=>!portfolio||t.r.date<=d).map(t=>valuation(t.r,t.h,d)).filter(v=>v!=null)
  return vals.length?[{d,v:vals.reduce((a,b)=>a+b,0)}]:[]
 })
}
function marketRows(){return data.map((r,i)=>[2,4].includes(r.type)?tracked(r,i):null).filter(Boolean)}
function priceRows(rows){
 return rows.map(({r,i,value,change,signal,hit})=>'<button class="ticker" onclick="priceCard('+i+')"><span class="symbol">'+esc(r.name.slice(0,2).toUpperCase())+'</span><span><b>'+esc(r.name)+'</b><small>'+esc([gradeLabel(gradeOf(r)),r.type===4?'Watch':r.note,hit?'Target met':signal].filter(Boolean).join(' · '))+'</small></span><span><b>'+cash(value)+'</b><small>'+signed(change,true)+'</small></span></button>').join('')||'<p class="empty">No matching cards yet.</p>'
}
function portfolio(){
 const all=marketRows(),stock=all.filter(t=>t.r.type===2),priced=stock.filter(t=>t.value!==null),basis=priced.filter(t=>!t.r.unknown)
 const total=sum(priced,t=>t.value),cost=sum(basis,t=>t.r.cost),delta=sum(basis,t=>t.value)-cost
 const history=curve(priced,true),alerts=all.filter(t=>t.hit)
 const groups=new Map()
 for(const t of priced){
  const k=String((allocation==='Player'?t.r.player:allocation==='Sport'?t.r.sport:allocation==='Team'?t.r.team:t.r.brand||t.r.set)||'Other')
  groups.set(k,(groups.get(k)||0)+t.value)
 }
 const movers=stock.filter(t=>t.change!=null&&t.change!==0).sort((a,b)=>b.change-a.change)
 const main=$('main')
 main.innerHTML='<div class="row title"><h1>Portfolio</h1><div class="group"><button onclick="ebayPanel()">eBay</button>'+(personal?'':'<button onclick="settings()">Demo</button>')+'<button class="primary" onclick="newEntry()">+ Add</button></div></div>'+
 '<div class="grid"><section class="panel quote"><small>Estimated market value · '+priced.length+' of '+stock.length+' priced</small><div class="big">'+(priced.length?cash(total):'—')+'</div>'+ (basis.length?signed(delta)+' &nbsp; '+signed(cost?100*delta/cost:null,true)+' <small> vs. cost</small>':'<small>Track sales for cards in inventory</small>')+plotPrices(history)+rangeBar('render()')+'<small>Last recorded estimates · Unpriced cards excluded.</small></section>'+
 '<section class="panel quote"><div class="row"><h2>Inventory</h2><button class="link" onclick="go(2)">View all →</button></div><div class="stats">'+metricBox('Cards',stock.length)+metricBox('Listed',stock.filter(t=>t.r.status==='Listed').length)+metricBox('Known cost',cash(sum(stock.filter(t=>!t.r.unknown),t=>t.r.cost)))+metricBox('Unrealized',signed(basis.length?delta:null))+'</div><button class="primary wide" onclick="go(2)">Manage inventory</button></section></div>'+
 (alerts.length?'<section class="panel quote"><h2>Price alerts</h2>'+priceRows(alerts)+'</section>':'')+
 '<details class="panel quote"><summary>Movers &amp; allocation</summary><div class="grid"><section class="panel quote"><div class="row"><h2>Movers</h2><small>'+(horizon?horizon+' days':'All history')+'</small></div>'+(movers.length?priceRows([...movers.filter(x=>x.change>0).slice(0,3),...movers.filter(x=>x.change<0).reverse().slice(0,3)]):'<p>Two price dates spanning the selected period are needed.</p>')+'</section>'+
 '<section class="panel quote"><div class="row"><h2>Allocation</h2><select aria-label="Group by" onchange="allocation=this.value;render()">'+['Sport','Player','Team','Brand'].map(s=>'<option '+(s===allocation?'selected':'')+'>'+s+'</option>').join('')+'</select></div>'+([...groups].sort((a,b)=>b[1]-a[1]).map(([k,v])=>'<div class="allocation"><div class="row"><b>'+esc(k)+'</b><small>'+Math.round(100*v/total)+'%</small></div><div style="width:'+100*v/total+'%"></div></div>').join('')||'<p>Priced inventory will appear here.</p>')+'</section></div></details>'
 scrub(main,history)
}
function marketPage(){
 $('main').innerHTML='<div class="row title"><h1>Market</h1><button class="primary" onclick="watchNew()">+ Watch card</button></div><section class="panel quote" style="margin-top:18px"><input type="search" aria-label="Search market" placeholder="Search player, set or parallel" value="'+esc(marketQuery)+'" oninput="marketQuery=this.value;paintMarket()"><div class="range">'+['All','Inventory','Watchlist','Alerts'].map(v=>'<button class="'+(marketView===v?'chosen':'')+'" onclick="marketView=this.textContent;marketPage()">'+v+'</button>').join('')+'</div><div class="row"><small id="matchCount"></small><select aria-label="Sort" onchange="marketSort=this.value;paintMarket()">'+['Value','Gainers','Losers','Unpriced'].map(v=>'<option '+(v===marketSort?'selected':'')+'>'+v+'</option>').join('')+'</select></div><div id="quotes"></div></section>'
 paintMarket()
}
function paintMarket(){
 let a=marketRows().filter(t=>(marketView==='All'||(marketView==='Alerts'?t.hit:t.r.type===(marketView==='Inventory'?2:4)))&&(t.r.name+' '+t.r.note).toLowerCase().includes(marketQuery.toLowerCase()))
 if(marketSort==='Unpriced')a=a.filter(t=>!t.value)
 else if(marketSort==='Value')a.sort((a,b)=>b.value-a.value)
 else a=a.filter(t=>t.change!=null).sort((a,b)=>(marketSort==='Gainers'?-1:1)*(a.change-b.change))
 $('#matchCount').textContent=a.length+' cards · '+(horizon?horizon+'D':'All')+' change'
 $('#quotes').innerHTML=priceRows(a)
}
function watchNew(){
 modal('Watch card','<form id="watchForm"><label>Player and card<input required maxlength="100" name="name"></label><label>Year, set, parallel and number<input maxlength="160" name="note"></label><button class="primary">Track without buying</button></form>')
 $('#watchForm').onsubmit=e=>{e.preventDefault();let v=Object.fromEntries(new FormData(e.target));if(!v.name.trim())return
 if(save([{...v,type:4,date:date(0),amount:0,cost:0,fees:0,shipping:0,status:'Watching',unknown:true},...data]))priceCard(0)}
}
function safeSource(url){try{const u=new URL(url);return u.protocol==='https:'?u.href:''}catch{return ''}}
function updateTrack(i,patch){
 const rows=data.slice();rows[i]={...rows[i],...patch}
 const r=rows[i]
 if(patch.comps&&r.type===2&&r.entryValue==null&&r.added===date(0)&&r.entryGrade===gradeOf(r))r.entryValue=quote(historyOf(r),r.added)
 if(save(rows))priceCard(i)
}
function addSales(i,entries){
 const r=data[i],comps=Array.isArray(r.comps)?r.comps.slice():[]
 for(const x of entries){
  if(!x.cents||!x.day||x.day>date(0))continue
  if(!comps.some(c=>c.grade===x.grade&&(x.url&&c.url===x.url||x.day===c.day&&x.cents===c.cents&&(!x.url||!c.url))))comps.unshift(x)
 }
 if(comps.length===(r.comps||[]).length)return alert('No new sales. Check for duplicates.')
 updateTrack(i,{comps})
}
function priceCard(i){
 const r=data[i],t=tracked(r,i),{h,value,change,signal}=t,g=gradeOf(r),recent=h.filter(x=>x.day>=date(29)).map(x=>x.cents),pts=curve([t],false)
 const identity=[r.name,r.note].join(' ').trim()
 const num=(id,label,v='')=>'<label>'+label+'<input name="'+id+'" type="number" step=".01" min="0" max="99999999" value="'+esc(v)+'"></label>'
 const action='priceCard('+i+')'
 modal('Price tracker','<section class="tracker"><h2>'+esc(r.name)+'</h2><small>'+esc(r.note)+'</small><div class="range">'+['raw','7','8','9','10'].map(x=>'<button class="'+(x===g?'chosen':'')+'" data-tier="'+x+'">'+gradeLabel(x)+'</button>').join('')+'</div><small>Selected grade sets the tracked value · '+signal+' evidence</small><div class="big">'+cash(value)+'</div>'+signed(change,true)+' <small>period change '+(t.hit?' · Target reached':'')+'</small>'+plotPrices(pts)+rangeBar(action)+
 '<details><summary>Price details &amp; grades</summary>'+
 '<div class="stats">'+metricBox('Last sale',cash(h[0]?.cents))+metricBox('Sold date',h[0]?.day||'—')+metricBox('30D low / high',recent.length?cash(Math.min(...recent))+' / '+cash(Math.max(...recent)):'—')+metricBox('30D sales logged',recent.length)+metricBox('Gain vs cost',signed(value&&!r.unknown?value-r.cost:null))+metricBox('Return',signed(value&&r.cost&&!r.unknown?100*(value/r.cost-1):null,true))+'</div>'+
 '<small>Median of up to five confirmed sales within 90 days of the latest sale. Evidence counts in the last 90 days: high 5+, medium 3–4, low 1–2. Older estimates are stale.</small>'+
 '<div class="stats">'+['raw','7','8','9','10'].map(x=>metricBox(gradeLabel(x),cash(quote(historyOf({...r,trackGrade:x}),date(0))))).join('')+'</div>'+
 '</details>'+
 '<a class="eb" target="_blank" rel="noreferrer" href="'+esc(sold(identity+(g==='raw'?' -PSA -BGS -SGC':' PSA '+g)))+'">Check eBay sold items ↗</a>'+
 '<details id="aiMarket"><summary>Find sales with AI</summary><form id="discover"><label>Exact identity sent to OpenAI<input name="identity" maxlength="300" required value="'+esc(identity)+'"></label><label>SellerHQ passcode<input type="password" name="pass" required autocomplete="off"></label><small>Uses paid API web search. Verify each match before saving.</small><button class="primary">Search all grades</button></form><div id="foundSales" role="status"></div></details>'+
 '<details><summary>Log a confirmed sale</summary><form id="recordComp"><div class="pair"><label>Sold on<input type="date" required max="'+date(0)+'" value="'+date(0)+'" name="day"></label>'+num('usd',gradeLabel(g)+' price ($)')+'</div><label>Source link (optional)<input type="url" name="url" placeholder="https://" maxlength="1000"></label><button class="primary">Add sale to history</button></form></details>'+
 '<details><summary>Target, costs & allocation</summary><form id="trackEdit"><div class="pair">'+num('target','Price alert ($)',r.target?r.target/100:'')+'<label>Notify in app<select name="direction"><option value="above">At or above</option><option value="below" '+(r.direction==='below'?'selected':'')+'>At or below</option></select></label>'+num('rate','Fees (%)',r.rate??0)+num('shipEst','Shipping ($)',r.shipEst??0)+'</div><p id="netEstimate"></p><div class="pair">'+['sport','team','player','brand'].map(k=>'<label>'+k[0].toUpperCase()+k.slice(1)+'<input name="'+k+'" maxlength="60" value="'+esc(r[k]||'')+'"></label>').join('')+'</div><button class="primary">Save settings</button></form></details>'+
 '<details><summary>Sales history · '+h.length+'</summary>'+h.map((x,j)=>'<div class="row history"><span>'+esc(x.day)+' · '+cash(x.cents)+(safeSource(x.url)?' <a target="_blank" rel="noreferrer" href="'+esc(safeSource(x.url))+'">Source ↗</a>':'')+'</span><button data-remove="'+j+'">Remove</button></div>').join('')+'</details>'+
 (r.type===4?'<button class="wide" id="bought">Move to inventory</button><button class="wide" id="unwatch">Remove from watchlist</button>':'<button class="wide" onclick="openItem('+i+')">Inventory details</button><button class="wide" onclick="gradeOpen('+i+')">AI grade review</button>')+'</section>')
 scrub(dlg,pts)
 dlg.querySelectorAll('[data-tier]').forEach(b=>b.onclick=()=>{if(g!==b.dataset.tier)updateTrack(i,{trackGrade:b.dataset.tier})})
 dlg.querySelectorAll('[data-remove]').forEach(b=>b.onclick=()=>{if(confirm('Remove this observation?'))updateTrack(i,{comps:r.comps.filter(x=>x!==h[+b.dataset.remove])})})
 if(r.type===4){
  $('#unwatch').onclick=()=>{if(confirm('Remove this card and its price history?'))save(data.filter(x=>x!==r))}
  $('#bought').onclick=()=>edit(i,2)
 }
 $('#recordComp').onsubmit=e=>{
  e.preventDefault();const v=Object.fromEntries(new FormData(e.target))
  if(!(+v.usd>0)||v.url&&!safeSource(v.url))return alert('Enter a positive price and use HTTPS for links.')
  addSales(i,[{grade:g,cents:Math.round(+v.usd*100),day:v.day,url:safeSource(v.url)}])
 }
 const form=$('#trackEdit')
 form.elements.rate.max='100'
 form.oninput=()=>{$('#netEstimate').textContent='Estimated net proceeds · '+cash(value?Math.round(value*(1-form.elements.rate.value/100)-form.elements.shipEst.value*100):null)}
 form.oninput()
 form.onsubmit=e=>{e.preventDefault();const v=Object.fromEntries(new FormData(form));v.target=Math.round(v.target*100);updateTrack(i,v)}
 $('#discover').onsubmit=async e=>{
  e.preventDefault()
  const f=e.target,box=$('#foundSales'),button=f.querySelector('button')
  button.disabled=true;box.textContent='Researching exact sales…'
  try{
   const res=await fetch('/.netlify/functions/grade',{method:'POST',headers:{'Content-Type':'application/json','X-Review-Code':f.elements.pass.value},body:JSON.stringify({mode:'market',card:f.elements.identity.value})})
   const json=await res.json()
   if(!res.ok)throw Error(json.error)
   if(!box.isConnected)return
   const hits=json.matches.filter(x=>safeSource(x.url))
   box.innerHTML=hits.map((x,j)=>'<article class="history"><b>'+gradeLabel(x.grade)+' · '+money(Math.round(x.usd*100))+' · '+(x.kind==='sold'?'Reported sale':'Ask only')+'</b><p><a href="'+esc(x.url)+'" target="_blank" rel="noreferrer">'+esc(x.title)+'</a></p><small>'+esc(x.date)+' · '+esc(x.match)+'</small>'+(x.kind==='sold'?'<label class="line"><input style="width:auto" type="checkbox" value="'+j+'"> Confirm sale</label>':'')+'</article>').join('')||'No exact evidence found. Check eBay directly.'
   if(hits.some(x=>x.kind==='sold')){
    const btn=document.createElement('button');btn.textContent='Save confirmed sales';box.append(btn)
    btn.onclick=()=>addSales(i,[...box.querySelectorAll('input:checked')].map(el=>hits[+el.value]).map(x=>({day:x.date,grade:x.grade,cents:Math.round(x.usd*100),url:x.url})))
   }
  }catch(err){box.textContent=err.message||'Search unavailable. Use manual entry.'}finally{button.disabled=false;f.elements.pass.value=''}
 }
}
function vaultPanel(){
 modal('Cloud backup','<p>One shared personal workspace on this Netlify site. Anyone with your SellerHQ passcode can access it. Use only for your own cards. Keep buyer information out of notes.</p><small>Manual sync · Encrypted with your existing cookie key. Changing the key makes the cloud copy unreadable. Keep local backups. Limit 3.9 MB including photos.</small><label>SellerHQ passcode<input type="password" id="vaultPass" autocomplete="off"></label><button class="primary" id="pushCloud">Save this device to cloud</button><button id="pullCloud">Load from cloud</button><p id="cloudMsg" role="status"></p>')
 const msg=$('#cloudMsg'),input=$('#vaultPass'),buttons=[$('#pushCloud'),$('#pullCloud')]
 buttons.forEach((b,j)=>b.onclick=async()=>{
  const rows=data,pass=input.value
  const api=async(action,body)=>{
   const resp=await fetch('/.netlify/functions/vault?action='+action,{method:'POST',headers:{'X-Review-Code':pass,'Content-Type':'application/json'},body:JSON.stringify(body||{})})
   const value=await resp.json()
   if(!resp.ok)throw Error(value.error)
   return value
  }
  buttons.forEach(x=>x.disabled=true);msg.textContent='Checking cloud…'
  try{
   const existing=await api('read')
   if(!msg.isConnected||!dlg.open||rows!==data)return
   if(j){
    if(existing.empty)throw Error('No cloud copy yet.')
    const {snapshot,etag}=existing
    if(!confirm('Replace local inventory and ledger with '+snapshot.rows.length+' records saved '+new Date(snapshot.time).toLocaleString()+'? Download a local backup first if needed.'))return
    for(const r of snapshot.rows)if(r.photo)r.photo=await putPhoto(snapshot.photos[r.photo])
    if(rows===data&&save(snapshot.rows))localStorage.vaultVersion=etag
   }else{
    if(!existing.empty&&existing.etag!==localStorage.vaultVersion)throw Error('Another device has a different cloud copy. Export your local backup first, then load the cloud copy.')
    if(!confirm('Save '+rows.length+' personal entries and photos to your private cloud slot? This replaces the previous snapshot.'))return
    const snapshot={version:1,rows,time:Date.now(),photos:{}}
    for(const r of rows)if(r.photo){const pic=await getPhoto(r.photo);if(!pic)throw Error('Missing photo. Check your backup.');snapshot.photos[r.photo]=pic}
    if(new Blob([JSON.stringify(snapshot)]).size>3899000)throw Error('Over 3.9 MB. Use Download backup instead.')
    const out=await api('write',{snapshot,etag:existing.etag})
    localStorage.vaultVersion=out.etag;msg.textContent='Saved to cloud.'
   }
  }catch(e){msg.textContent=e.message}finally{buttons.forEach(x=>x.disabled=false);input.value=''}
 })
}
async function reconcileOrders(){
 modal('Check linked sales','<p id="salesCheck">Looking up recent eBay orders…</p><div id="orderMatches"></div>')
 const box=$('#orderMatches'),msg=$('#salesCheck')
 try{
  const {orders}=await ebayCall('orders')
  if(!box.isConnected)return
  const matches=matchedOrders(orders)
  msg.textContent=matches.length?'Review each match. Enter shipping and fees before confirming. Multi-copy listings need manual review.':'No new single-card matches among the last 50 orders in 30 days. Check multi-copy listings manually.'
  for(const {o,line,i} of matches){
   const b=document.createElement('button');b.className='wide';b.textContent=data[i].name+' · '+o.date+' · Review sale'
   b.onclick=()=>{
    edit(i,1)
    const form=dlg.querySelector('form')
    form.elements.date.value=o.date
    form.elements.amount.value=Number(line.usd)>0?line.usd:''
    form.elements.status.value=o.shipping==='FULFILLED'?'Shipped':'To ship'
    form.insertAdjacentHTML('afterbegin','<small>Item subtotal only. Add buyer-paid shipping and verify actual fees. This records a local sale only.</small>')
    form.dataset.saleKey=line.key
   }
   box.append(b)
  }
 }catch(e){msg.textContent=e.message}
}
function matchedOrders(orders){
  const matches=[]
  for(const o of orders){
   if(o.payment!=='PAID'||o.cancel&&o.cancel!=='NONE_REQUESTED'||o.currency!=='USD')continue
   for(const line of o.lines||[]){
    if(!listingNumber(line.item)||!line.key||data.some(r=>r.saleKey===line.key))continue
    const ids=data.map((r,i)=>r.type===2&&listingNumber(r.ebayId)===line.item?i:-1).filter(i=>i>=0)
    if(ids.length===1&&line.qty===1)matches.push({o,line,i:ids[0]})
   }
  }
  return matches
}
let recentOrders=null
async function checkLinkedSales(){
 const button=$('#checkSales')
 if(!personal||!button||!data.some(r=>r.type===2&&listingNumber(r.ebayId)))return
 try{
  if(!recentOrders||Date.now()-recentOrders.at>120000){
   const status=await ebayCall('status')
   if(!status.linked)return
   recentOrders={at:Date.now(),orders:(await ebayCall('orders')).orders}
  }
  if(button.isConnected){
   const n=matchedOrders(recentOrders.orders).length
   if(n)button.textContent='Review eBay sales ('+n+')'
  }
 }catch{}
}
