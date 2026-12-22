const $=s=>document.querySelector(s),dlg=$('dialog'),pages=['Portfolio','Sales','Inventory','Expenses','Market'],paths=['M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z','M3 7h18v14H3z M8 9V6a4 4 0 0 1 8 0v3','M3 7l9-5 9 5v10l-9 5-9-5z M3 7l9 5 9-5 M12 12v10 M7 5l9 5','M5 3h14v18l-4-2-3 2-3-2-4 2z M9 8h6 M9 12h6','M12 5v14 M5 12h14','M6 9l6 6 6-6','M12 2v20 M17 6H10a3 3 0 0 0 0 6h4a3 3 0 0 1 0 6H6','M4 18l7-7 4 4 6-8 M15 7h6v6']
const icon=i=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"><path d="'+paths[i]+'"/></svg>'
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;'),money=v=>(v/100).toLocaleString('en-US',{style:'currency',currency:'USD'}),date=i=>{let d=new Date;d.setDate(d.getDate()-i);return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')},fmt=d=>new Date(d+'T12:00').toLocaleDateString('en-US',{month:'short',day:'numeric'}),sum=(a,f)=>a.reduce((s,r)=>s+f(r),0),net=r=>r.amount-r.cost-r.fees-r.shipping,colors=['#9d1127','#262626','#751326','#363636','#a90e29']
function demo(){
let names=['Cade Cunningham','Jahmyr Gibbs','Shohei Ohtani','LeBron James','Joe Burrow','Stephen Curry','Jalen Duren','Luka Dončić'],types=['Prizm Silver RC','Optic Rated Rookie','Topps Chrome','Select Courtside','Mosaic Silver','Prizm Blue','Donruss RC','Optic Holo'],rows=[]
for(let i=0;i<52;i++){let j=i%8,amount=5000+(i*4453+9950)%19000;rows.push({type:i>=38?2:1,name:names[j],note:types[j]+' · '+(i>=38?'Box A':'eBay'),date:date(i<4?i:Math.floor(i*.77)),status:i>=38?'Listed':i<2?'To ship':'Shipped',amount,cost:Math.round(amount*(.22+(i%5)*.085)),fees:Math.round(amount*.132),shipping:465,num:['2','26','17','23','9','30','0','77'][j]})}
;[2,6,9,13,19,23,26].forEach((d,i)=>rows.push({type:3,name:i%2?'Packing supplies':'Card show table',date:date(d),note:'',status:'Paid',amount:[8500,15480,7500,4240,6200,7250,9800][i],cost:0,fees:0,shipping:0}));return rows}
let pendingOnly=false;let page=0,days=30,personal=localStorage.modeHQ!=='demo',data=personal?JSON.parse(localStorage.personalHQ||'[]'):JSON.parse(localStorage.demoHQ||'null')||demo()
const ledgerKey=personal?'personalHQ':'demoHQ'
let savedLedger=localStorage[ledgerKey]
function save(rows){
 if(localStorage[ledgerKey]!==savedLedger){alert('Inventory changed in another tab. Reload before editing to keep the newer records.');return}
 if(page!==1)pendingOnly=false;try{localStorage.setItem(ledgerKey,JSON.stringify(rows));savedLedger=localStorage[ledgerKey]}catch{alert('Storage unavailable. Export a backup before continuing.');return}data=rows;dlg.close();render();return true}
function go(i,pending=false){inventoryFilter='All';pendingOnly=pending;page=i;render();window.scrollTo(0,0)}
function render(){
$('nav').innerHTML=[0,2,-1,4,1].map(i=>i===-1?'<button class="scanNav" onclick="scanStart()">'+cam+'Scan</button>':'<button class="'+(page===i?'active':'')+'" onclick="go('+i+')">'+icon(i===4?7:i)+pages[i]+'</button>').join('')
if(!page){portfolio();return}
if(page===4){marketPage();return}
let start=date(days-1),period=data.filter(r=>r.date>=start&&r.date<=date(0)),sales=period.filter(r=>r.type===1),stock=data.filter(r=>r.type===2),total=sum(sales,r=>r.amount),expenses=sum(period,r=>r.type===1?r.cost+r.fees+r.shipping:r.type===3?r.amount:0),profit=total-expenses
let metric=(i,t,v)=>'<div class="metric"><div class="tile">'+icon(i)+'</div><div><span>'+t+'</span><b>'+v+'</b></div></div>'
$('main').innerHTML='<div class="row title"><h1>'+pages[page]+'</h1><div class="group"><button class="ebAccount" onclick="ebayPanel()">eBay</button><button class="mode" onclick="settings()">'+(personal?'Personal':'Demo data')+icon(5)+'</button><button class="primary" onclick="newEntry()">'+icon(4)+'New entry</button></div></div>'+
(page===1?'<div class="grid"><section class="hero"><div class="row">Net profit<div class="group period">'+[7,30,90].map(n=>'<button class="'+(days===n?'active':'')+'" onclick="days='+n+';render()">'+n+'D</button>').join('')+'</div></div><div class="big">'+money(profit)+'</div><div class="caption"><b class="'+(profit<0?'bad':'mint')+'">'+(total?(100*profit/total).toFixed(1)+'% margin':'No sales')+'</b> &nbsp;·&nbsp; '+sales.length+' sales in the last '+days+' days</div><div id="plot"></div></section><section class="panel summary"><div class="row"><h2>Financial summary</h2><small>USD</small></div>'+metric(6,'Revenue',money(total))+metric(3,'Total costs',money(expenses))+metric(2,stock.some(r=>r.unknown)?'Known costs':'Inventory at cost',money(sum(stock,r=>r.cost)))+'</section></div>':'<div class="sub"></div>')+
'<section class="panel"><div class="head row"><h2>'+['Recent sales','Sales ledger','Cards on hand','Expense ledger'][page]+'</h2>'+(page?'<input type="search" placeholder="Search records" oninput="list(this.value)" aria-label="Search records">':'<button class="link" onclick="go(1)">View all sales</button>')+'</div><div id="list"></div></section><footer class="row">Ledger saved in this browser<button onclick="settings()">Workspace & backups</button></footer>'
if(page===2||!page)scanButton();if(page===2)inventoryTools(stock);if(page===1)$('.head').insertAdjacentHTML('afterend','<div class="filters" style="flex-wrap:wrap"><button id="checkSales" onclick="reconcileOrders()">Check eBay sales</button><button onclick="go(3)">Expenses</button><button class="'+(!pendingOnly?'selected':'')+'" onclick="go(1)">All sales</button><button class="'+(pendingOnly?'selected':'')+'" onclick="shipQueue()">To ship</button></div>');list();if(page!==1)return;checkLinkedSales()
let running=0,values=Array.from({length:days},(_,i)=>running+=sum(period.filter(r=>r.date===date(days-1-i)),r=>r.type===1?net(r):r.type===3?-r.amount:0)),lo=Math.min(0,...values),hi=Math.max(1,...values),xy=values.map((v,i)=>[i*700/(days-1),146-137*(v-lo)/(hi-lo)]),line='M'+xy.join(' L'),plot=$('#plot')
plot.innerHTML='<svg viewBox="0 0 700 154" preserveAspectRatio="none"><defs><linearGradient id="fill" x2="0" y2="1"><stop stop-color="#b8102e" stop-opacity=".35"/><stop offset="1" stop-color="#b8102e" stop-opacity="0"/></linearGradient></defs>'+[10,55,100,145].map(y=>'<path d="M0 '+y+'h700" stroke="#ffffff25" stroke-dasharray="4 5"/>').join('')+'<path d="'+line+'L700 154H0Z" fill="url(#fill)"/><path d="'+line+'" fill="none" stroke="#e5344c" stroke-width="3" vector-effect="non-scaling-stroke" stroke-linejoin="round"/></svg><div class="axis">'+[0,.25,.5,.75,1].map(f=>'<span>'+fmt(date(Math.round((days-1)*(1-f))))+'</span>').join('')+'</div><div class="tip" hidden></div>'
plot.onpointermove=e=>{let t=$('.tip'),f=Math.min(1,Math.max(0,(e.clientX-plot.getBoundingClientRect().left)/plot.clientWidth)),i=Math.round(f*(days-1));t.hidden=false;t.style.left=Math.max(23,Math.min(77,100*f))+'%';t.textContent=fmt(date(days-1-i))+' · '+money(values[i])};plot.onpointerleave=()=>$('.tip').hidden=true
}
function shipQueue(){go(1,true)}
function list(q=''){
let a=data.map((r,i)=>({...r,i})).filter(r=>r.type===(page||1)&&(page!==2||inGroup(r,inventoryFilter))&&(!pendingOnly||page!==1||r.status==='To ship')&&(r.name+' '+r.note+' '+r.status+' '+(r.ebayId||'')).toLowerCase().includes(q.toLowerCase())).sort((a,b)=>b.date.localeCompare(a.date))
if(!page)a=a.slice(0,5)
$('#list').innerHTML='<div class="labels"><span>'+(page===3?'Expense':'Card')+'</span><span>Date</span><span>Status</span><span>'+(page===2?'Asking price':page===3?'':'Sale price')+'</span><span>'+(page===2?'Cost':page===3?'Amount':'Profit')+'</span></div>'+(a.map(r=>'<button class="entry" onclick="openItem('+r.i+')"><span class="line"><span class="jersey" style="--c:'+colors[r.i%5]+'">'+esc(r.num||r.name.slice(0,2).toUpperCase())+'</span><span data-status="'+(r.status==='To ship'?'To ship':'')+'"><strong>'+esc(r.name)+'</strong>'+(r.aiReview?'<small style="color:var(--active);font-weight:700">'+esc(gradeBadge(r.aiReview))+'</small>':'')+'<small>'+esc(r.note)+(page===2?' · Market '+cash(tracked(r,r.i).value):'')+(page===2&&listingNumber(r.ebayId)?' · eBay ↗':'')+'</small></span></span><span>'+fmt(r.date)+'</span><span class="badge '+(r.status==='To ship'?'wait':'')+'">'+esc(r.status)+'</span><span>'+(page===3?'':money(r.amount))+'</span><strong class="'+(page>1?'':net(r)<0?'bad':'good')+'">'+(r.unknown?'Add cost':money(page===2?r.cost:page===3?r.amount:net(r)))+'</strong></button>').join('')||'<p class="empty">'+(q?'No matches.':pendingOnly&&page===1?'All caught up. No sales awaiting shipment.':'No records yet. Use New entry to get started.')+'</p>');document.querySelectorAll('.entry .jersey').forEach((el,j)=>{if(a[j].photo)showPhoto(el,a[j])})
}
function modal(title,html){dlg.innerHTML='<div class="row"><h2>'+title+'</h2><button class="bare" aria-label="Close" onclick="dlg.close()">✕</button></div>'+html;dlg.showModal();dlg.scrollTop=0}
function edit(i,type=0){
let r=data[i]||{},t=type||r.type||page||1,sale=t===1,stock=t===2,convert=r.type===2&&sale
let field=(k,label,v=r[k],kind='number')=>'<label>'+label+'<input required name="'+k+'" type="'+kind+'" '+(kind==='number'?'min="0" max="99999999" step=".01"':kind==='date'?'max="'+date(0)+'"':'maxlength="160"')+' value="'+esc(kind==='number'?v==null?'':v/100:v||'')+'"></label>'
modal(convert?'Record sale':i<0?'New entry':'Edit record','<form>'+(i<0?'<label>Entry type<select onchange="edit(-1,+this.value)">'+['Sale','Inventory','Expense'].map((v,j)=>'<option value="'+(j+1)+'" '+(t===j+1?'selected':'')+'>'+v+'</option>').join('')+'</select></label>':'')+(sale&&i<0&&data.some(x=>x.type===2)?'<label>From inventory<select onchange="if(this.value)edit(+this.value,1)"><option value="">Untracked card</option>'+data.map((x,j)=>x.type===2?'<option value="'+j+'">'+esc(x.name+' · '+x.note)+'</option>':'').join('')+'</select></label>':'')+field('name',t===3?'Expense name':'Card name',r.name,'text')+'<label>Details or reference<input name="note" maxlength="160" value="'+esc(r.note||'')+'"></label>'+field('date','Date',convert||r.type===4?date(0):r.date||date(0),'date')+'<div class="row">'+field('amount',sale?'Sale + shipping ($)':stock?'Asking price ($)':'Amount ($)')+(t!==3?field('cost','Purchase cost ($)',r.unknown?null:r.cost):'')+'</div>'+(sale?'<div class="row">'+field('fees','Selling fees ($)',r.fees||0)+field('shipping','Shipping + supplies ($)',r.shipping||0)+'</div>':'')+(t!==3?'<label>Status<select name="status">'+(stock?['Unlisted','Listed']:['To ship','Shipped','Delivered']).map(x=>'<option '+(r.status===x?'selected':'')+'>'+x+'</option>').join('')+'</select></label>':'')+'<button class="primary">'+(convert?'Confirm sale':'Save entry')+'</button></form>'+(stock&&i>=0?'<button onclick="edit('+i+',1)">Mark as sold</button>':'')+(i>=0&&!convert?'<button class="bad bare" id="del">Delete record</button>':''))
if(stock){$('form input[name=amount]').required=false;$('form input[name=cost]').required=false;$('form input[name=cost]').placeholder='Unknown';$('form input[name=amount]').placeholder='Optional'}
if(stock&&r.photo){let note=$('form input[name="note"]');note.parentElement.hidden=true;note.parentElement.style.display='none';note.parentElement.insertAdjacentHTML('afterend','<div class="pair">'+[['year','Year'],['set','Brand / set'],['no','Card number'],['parallel','Color / parallel']].map(([k,l])=>'<label>'+l+'<input name="'+k+'" maxlength="90" value="'+esc(r[k]||'')+'"></label>').join('')+'</div>');let cost=$('form input[name="cost"]');cost.required=false;cost.placeholder='Unknown'}
$('form').onsubmit=e=>{e.preventDefault();let v=Object.fromEntries(new FormData(e.target));if(stock){$('form input[name=amount]').required=false;$('form input[name=cost]').required=false;$('form input[name=cost]').placeholder='Unknown';$('form input[name=amount]').placeholder='Optional'}
if(stock&&r.photo)v.note=[v.year,v.set,v.no?'#'+v.no:'',v.parallel].filter(Boolean).join(' · ');let missingCost=stock&&v.cost==='';if(!v.name.trim())return alert('Enter a name');for(let k of ['amount','cost','fees','shipping'])v[k]=Math.round(Number(v[k]||0)*100);let rows=data.slice(),item={...r,...v,unknown:missingCost,type:t,status:v.status||'Paid'};if(convert&&!e.target.dataset.saleKey)delete item.saleKey;if(convert&&e.target.dataset.saleKey)item.saleKey=e.target.dataset.saleKey;if(stock){inventoryFilter='All';if(v.status==='Unlisted')delete item.ebayId}if(i<0)rows.unshift(item);else rows[i]=item;save(rows)}
if($('#del'))$('#del').onclick=()=>{if(confirm('Delete this record?'))save(data.filter((_,j)=>j!==i))}
}
function settings(){
modal('Workspace & backups','<button onclick="ebayPanel()">eBay account</button><button onclick="toggleTheme();settings()">Switch to '+(document.documentElement.dataset.theme==='dark'?'light':'dark')+' mode</button><p>'+(personal?'Personal ledger':'Demo ledger with sample records')+' · '+data.length+' entries. Each workspace stays separate. Clearing browser data removes local entries.</p><button class="primary" id="switch">Switch to '+(personal?'demo data':'personal ledger')+'</button><button id="export">Download backup</button><button onclick="document.querySelector(\'#file\').click()">Restore backup</button><input type="file" accept=".json" id="file" hidden><p>Profit includes sales less purchase costs, fees, shipping and expenses. Enter inventory purchases once. Inventory at cost covers all unsold cards.</p>')
if(personal)$('#export').insertAdjacentHTML('beforebegin','<button onclick="vaultPanel()">Cloud backup & sync</button>')
$('#switch').onclick=()=>{localStorage.modeHQ=personal?'demo':'personal';location.reload()}
$('#export').onclick=async()=>{let snapshot=data;let photos={};for(let r of snapshot)if(r.photo)photos[r.photo]=await getPhoto(r.photo);let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({version:1,data:snapshot,photos})],{type:'application/json'}));a.download='SellerHQ-'+(personal?'personal':'demo')+'-'+date(0)+'.json';a.click()}
$('#file').onchange=async e=>{try{let {version,data:rows,photos={}}=JSON.parse(await e.target.files[0].text());if(version!==1||!Array.isArray(rows)||!rows.every(x=>[1,2,3,4].includes(x.type)&&['name','note','date','status'].every(k=>typeof x[k]==='string')&&/^\d{4}-\d\d-\d\d$/.test(x.date)&&['cost','amount','fees','shipping'].every(k=>Number.isSafeInteger(x[k])&&x[k]>=0)))throw Error();if(confirm('Replace the current ledger with '+rows.length+' records?')){for(let x of rows)if(x.photo){let img=photos[x.photo];if(typeof img!=='string'||!img.startsWith('data:image/jpeg;base64,'))throw Error();x.photo=await putPhoto(img)} save(rows)}}catch{alert('Choose a valid SellerHQ JSON backup.')}}
}
let inventoryFilter='All'
const createLink='<a class="eb" href="https://www.ebay.com/sl/sell" target="_blank" rel="noopener noreferrer">Create listing on eBay ↗</a>'
function listingNumber(value){
 const s=String(value||'').trim()
 if(/^\d{9,15}$/.test(s))return s
 try{
  const u=new URL(s)
  if(u.protocol==='https:'&&/(^|\.)ebay\.com$/i.test(u.hostname))return u.pathname.match(/^\/itm\/(?:[^/]+\/)?(\d{9,15})\/?$/)?.[1]||''
 }catch{}
 return ''
}
function inventoryTools(stock){
 if(!personal)$('.head').insertAdjacentHTML('beforebegin','<button class="eb" style="width:100%" onclick="settings()">Demo inventory · Switch to personal ledger</button>')
 const count=f=>stock.filter(x=>inGroup(x,f)).length
 $('.head').insertAdjacentHTML('afterend','<div style="padding:0 18px 14px"><div class="pair"><button class="primary" onclick="edit(-1,2)">+ Add card</button><button onclick="pickListing()">eBay listings ↗</button></div>'+createLink+
 '<div class="filters" style="padding:6px 0;flex-wrap:wrap;gap:6px">'+['All','Unlisted','Listed','Linked'].map(f=>'<button style="padding:8px 11px" aria-pressed="'+(f===inventoryFilter)+'" class="'+(f===inventoryFilter?'selected':'')+'" onclick="inventoryFilter=this.dataset.group;render()" data-group="'+f+'">'+f+' '+count(f)+'</button>').join('')+'</div><small>'+money(sum(stock,r=>r.cost))+' known cost · '+money(sum(stock,r=>r.amount))+' asking total · '+(personal?'Saved in this browser':'Demo workspace')+'</small></div>')
}
function inGroup(r,f){return f==='All'||(f==='Linked'?!!listingNumber(r.ebayId):r.status===f)}
function cardLinks(i){
 const id=listingNumber(data[i].ebayId)
 const report=data[i].aiReview
 return (report?'<button class="wide" onclick="showSavedGrade('+i+')">'+esc(gradeBadge(report))+' · View review</button>':'')+'<button class="primary wide" onclick="priceCard('+i+')">Price tracker · '+cash(tracked(data[i],i).value)+'</button>'+(id?'<a class="eb" href="https://www.ebay.com/itm/'+id+'" target="_blank" rel="noopener noreferrer">View linked listing ↗</a><button onclick="setLink('+i+',null)">Unlink from card</button>':createLink+'<button onclick="pickListing('+i+')">Link existing eBay listing</button>')+'<small style="display:block;margin:12px 0">Inventory changes stay here. Manage live listings on eBay.</small>'
}
function setLink(i,value){
 const id=listingNumber(value)
 if(value!==null&&!id)return alert('Paste the item number or full ebay.com/itm link.')
 if(id&&data.some((r,j)=>j!==i&&r.type===2&&listingNumber(r.ebayId)===id)&&!confirm('This listing is already linked to another card. Link both copies?'))return
 const rows=data.slice()
 rows[i]={...rows[i],ebayId:id,status:id?'Listed':'Unlisted'}
 inventoryFilter='All'
 if(save(rows))openItem(i)
}
function pickListing(i=-1){
 const card=data[i],linking=i>=0
 modal(linking?'Link listing':'eBay listings','<p>'+(linking?esc(card.name)+' · Confirm the parallel and serial number before linking.':'Active listings stay separate from your inventory. Open a card to link one.')+'</p>'+
 (linking?'<form id="manualLink"><label>eBay item number or full item URL<input required id="itemNumber" maxlength="2048" placeholder="Item number or https://www.ebay.com/itm/…"></label><button class="primary">Link to card</button></form>':'')+
 '<a class="eb" target="_blank" rel="noopener noreferrer" href="https://www.ebay.com/sh/lst/active">Open Seller Hub ↗</a><button id="loadLive">Find active listings</button><div id="liveResults" aria-live="polite"></div>'+(linking?'<button id="backCard">Back to card</button>':''))
 if(linking){
  $('#manualLink').onsubmit=e=>{e.preventDefault();setLink(i,$('#itemNumber').value)}
  $('#backCard').onclick=()=>openItem(i)
 }
 const box=$('#liveResults'),load=$('#loadLive')
 let items=[]
 async function fetchPage(n){
  load.disabled=true;box.textContent='Checking eBay…'
  try{
   const info=await ebayCall('status')
   if(!box.isConnected)return
   if(!info.ready||info.environment!=='production')throw Error('Set up production access in the eBay panel, or use an item number.')
   const res=info.linked?await ebayCall('listings&page='+n):{needsConsent:true}
   if(!box.isConnected)return
   if(res.needsConsent){
    box.innerHTML='<p>Finding listings needs additional eBay authorization for the Trading API. Review the permissions on eBay. SellerHQ only reads listings and orders. You can also paste a number without reconnecting.</p><form><label>SellerHQ passcode<input type="password" autocomplete="off" required></label><button class="primary">Connect for listings</button><p role="alert"></p></form>'
    box.querySelector('form').onsubmit=async e=>{
     e.preventDefault()
     const f=e.target,b=f.querySelector('button');b.disabled=true
     try{const r=await ebayCall('startListings',f.querySelector('input').value);if(f.isConnected)location.assign(r.authorize)}
     catch(err){f.querySelector('p').textContent=err.message;b.disabled=false}
    }
    return
   }
   const words=s=>String(s).toLowerCase().match(/[a-z0-9]+/g)||[]
   const tokens=new Set(words(card?card.name+' '+card.note:''))
   const score=x=>words(x.title).filter(w=>tokens.has(w)).length
   items=(n===1?[]:items).concat(res.items).sort((a,b)=>score(b)-score(a))
   box.innerHTML='<label>Search '+items.length+' loaded listings<input type="search" placeholder="Title or item number"></label><div class="matchesLive"></div>'+(res.more?'<button>Load more</button>':'')
   const input=box.querySelector('input'),results=box.querySelector('.matchesLive')
   if(res.more)box.querySelector('button').onclick=()=>fetchPage(n+1)
   input.oninput=()=>{
    results.replaceChildren()
    items.filter(x=>words(input.value).every(w=>(x.title+' '+x.id).toLowerCase().includes(w))).forEach(x=>{
     const row=document.createElement('article')
     row.style.cssText='padding:14px 0;border-top:1px solid var(--rule);overflow-wrap:anywhere'
     row.innerHTML='<strong>'+esc(x.title)+'</strong><br><small>#'+esc(x.id)+'</small><div class="pair"><a class="eb" target="_blank" rel="noopener noreferrer" href="https://www.ebay.com/itm/'+listingNumber(x.id)+'">View ↗</a>'+(linking?'<button>Link card</button>':'')+'</div>'
     if(linking)row.querySelector('button').onclick=()=>setLink(i,x.id)
     results.append(row)
    })
    if(!results.childElementCount)results.textContent=items.length?'No matching titles.':'No active listings found.'
   }
   input.oninput()
  }catch(e){box.textContent=e.message}finally{load.disabled=false}
 }
 load.onclick=()=>fetchPage(1)
}

if(typeof window.addEventListener==='function')window.addEventListener('storage',e=>{
 if(e.key===ledgerKey&&!dlg.open){savedLedger=localStorage[ledgerKey];data=JSON.parse(savedLedger||'[]');render()}
})
render()
