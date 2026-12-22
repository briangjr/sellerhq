const cam='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 9V4h5m8 0h5v5m0 6v5h-5m-8 0H3v-5"/><circle cx="12" cy="12" r="5"/></svg>'
let batch=[],at=0,source,worker,session=0,reviewing=false
function scanButton(){
$(page===0?'.grid':'.title').insertAdjacentHTML('afterend','<div class="scanbar"><button onclick="scanStart()">'+cam+' Scan cards</button><button class="gradeBtn" onclick="gradeOpen()"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M5 3h14v18H5zM9 11l2 2 5-5M9 17h6"/></svg>Grade review</button><button onclick="shipQueue()"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M2 6h12v11H8M4 17H2V6M14 9h5l3 4v4h-2M16 17h-2"/><circle cx="6" cy="17" r="2"/><circle cx="18" cy="17" r="2"/></svg>To ship ('+data.filter(r=>r.type===1&&r.status==='To ship').length+')</button></div>')
}
function newEntry(){modal('Add to SellerHQ','<button class="primary" onclick="scanStart()">'+cam+' Scan cards</button><button onclick="edit(-1,2)">Add a card manually</button><button onclick="edit(-1,1)">Record a sale</button><button onclick="edit(-1,3)">Record an expense</button>')}
function dbPhoto(fn){return new Promise((resolve,reject)=>{let req=indexedDB.open('sellerImages',1);req.onupgradeneeded=()=>req.result.createObjectStore('photos');req.onerror=()=>reject(req.error);req.onsuccess=()=>{let db=req.result,tx=db.transaction('photos','readwrite'),op=fn(tx.objectStore('photos'));tx.oncomplete=()=>{db.close();resolve(op.result)};tx.onabort=()=>reject(tx.error)}})}
async function putPhoto(url){let id=crypto.randomUUID();await dbPhoto(s=>s.put(url,id));return id}
async function getPhoto(id){return dbPhoto(s=>s.get(id))}
async function showPhoto(el,r){try{let img=await getPhoto(r.photo);if(img){let pic=new Image;pic.src=img;pic.className='cardpic';pic.alt=r.name;el.replaceChildren(pic)}}catch{}}
function scanStart(){
if(batch.length)return review()
modal('Scan cards','<p>Place 1–9 upright cards in even rows on a plain surface. Fill the photo with the cards and avoid glare.</p><label class="capture">'+cam+' Take a photo<input hidden type="file" accept="image/*" capture="environment" onchange="loadImage(this)"></label><label class="capture">Choose a photo<input hidden type="file" accept="image/*" onchange="loadImage(this)"></label><small>Photos and text recognition stay on this device. You can adjust the grid and skip empty spaces.</small><p id="error"></p>')
}
async function loadImage(el){
if(!el.files.length)return
try{let file=el.files[0],img=new Image;img.src=URL.createObjectURL(file);await img.decode();URL.revokeObjectURL(img.src);source=img
let choose=(id,name)=>'<label>'+name+'<select id="'+id+'" onchange="grid()">'+[1,2,3].map(n=>'<option>'+n+'</option>').join('')+'</select></label>'
modal('Frame the cards','<div class="pair">'+choose('rows','Rows')+choose('cols','Columns')+'</div><div class="sheet"></div><small>Tap a space to skip it. Keep one card inside each outline.</small><label>Zoom<input type="range" min="100" max="200" value="100" id="zoom" oninput="grid()"></label><div class="pair"><label>Left / right<input id="xx" type="range" oninput="grid()"></label><label>Up / down<input id="yy" type="range" oninput="grid()"></label></div><button class="primary" id="read" onclick="readCards()"></button><button onclick="scanStart()">Retake</button>');grid()
}catch{$('#error')&&($('#error').textContent='Could not read this image. Try a JPEG or PNG.')}
}
function draw(img,x,y,w,h,limit){
let c=document.createElement('canvas'),s=Math.min(limit/Math.max(w,h),1);c.width=Math.max(1,Math.round(w*s));c.height=Math.max(1,Math.round(h*s));c.getContext('2d').drawImage(img,x,y,w,h,0,0,c.width,c.height);return c
}
let cells=[]
function grid(){
let r=+$('#rows').value,c=+$('#cols').value,z=+$('#zoom').value/100,w=source.width/z,h=source.height/z,x=(source.width-w)*$('#xx').value/100,y=(source.height-h)*$('#yy').value/100,s=$('.sheet')
s.style.cssText='grid-template-columns:repeat('+c+',1fr);width:min(100%,'+Math.floor(innerHeight*.35*w/h)+'px);aspect-ratio:'+w+'/'+h
s.innerHTML='<img alt="Crop preview" src="'+draw(source,x,y,w,h,750).toDataURL('image/jpeg')+'">'
cells=Array.from({length:r*c},(_,i)=>[x+i%c*w/c,y+Math.floor(i/c)*h/r,w/c,h/r])
cells.forEach((_,i)=>s.insertAdjacentHTML('beforeend','<button onclick="this.classList.toggle(\'skip\');countCells()">'+(i+1)+'</button>'));countCells()
}
function countCells(){let n=document.querySelectorAll('.sheet button:not(.skip)').length;$('#read').textContent='Scan '+n+' card'+(n===1?'':'s');$('#read').disabled=!n}
function features(c){
let tmp=draw(c,0,0,c.width,c.height,48),a=tmp.getContext('2d').getImageData(0,0,tmp.width,tmp.height).data,hist=Array(16).fill(0),lum=Array(16).fill(0),count=lum.slice()
for(let i=0;i<a.length;i+=4){let [r,g,b]=a.subarray(i,i+3),mx=Math.max(r,g,b),d=mx-Math.min(r,g,b),h=mx===r?(g-b)/d:mx===g?(b-r)/d+2:(r-g)/d+4,k=d<30?12+Math.floor(mx/64):Math.round((h+6)*2)%12;hist[k]++;let j=Math.floor(i/4%tmp.width*4/tmp.width)+4*Math.floor(Math.floor(i/4/tmp.width)*4/tmp.height);lum[j]+=(r+g+b)/765;count[j]++}
let colors=hist.slice(0,12),top=Math.max(...colors)
return {tone:top>a.length*.018?'Red Orange Gold Lime Green Teal Cyan Blue Blue Purple Violet Pink'.split(' ')[colors.indexOf(top)]:'',sig:hist.map(n=>4*n/a.length).concat(lum.map((n,j)=>n/(count[j]||1)))}
}
async function readCards(){
if(batch.length)return;let token=++session
batch=cells.flatMap((bounds,i)=>{if(document.querySelectorAll('.sheet button')[i].classList.contains('skip'))return []
let c=draw(source,...bounds,1400);return [{...features(c),url:c.toDataURL('image/jpeg',.91),name:'',year:'',set:'',parallel:'',no:'',price:'',cost:'',status:'Reading text…',raw:'',include:true}]})
source=null;at=0;review()
try{
let base=new URL('ocr/',location.href).href
worker??=Tesseract.createWorker('eng',1,{workerPath:base+'worker.min.js',corePath:base+'tesseract-core-lstm.js',langPath:base,gzip:false,workerBlobURL:false,errorHandler:()=>{}})
let w=await Promise.race([worker,new Promise((_,fail)=>setTimeout(fail,30000))]);await w.setParameters({tessedit_pageseg_mode:'11'})
for(let x of batch){
if(token!==session)return
let res=await w.recognize(x.url);if(token!==session)return
let text=res.data.text.trim(),lines=text.split(/\n+/).map(l=>l.trim()).filter(l=>/^[A-Za-z.'-]{2,}( [A-Za-z.'-]{1,}){1,3}$/.test(l)&&!/prizm|topps|panini|league|football|basketball|rookie|chrome|baseball|copyright|highlight reel/i.test(l))
x.raw=text;x.name ||=lines.pop()||'';x.year ||=text.match(/\b(?:19|20)\d{2}(?:-\d{2})?\b/)?.[0]||'';x.set ||=text.match(/Topps Chrome|Topps|Donruss Optic|Donruss|Prizm|Bowman Chrome|Bowman|Mosaic|Select|Fleer|Upper Deck|Panini/i)?.[0]||'';x.no ||=text.match(/(?:#|No\.\s*)([A-Z0-9-]{1,10})/i)?.[1]||'';x.parallel ||=text.match(/\b(?:silver|gold|red|blue|green|orange|purple|pink|black|white|refractor|holo|wave)\b/i)?.[0]||''
x.status=text?'Text read · Verify every field':'No readable text · Enter details';refreshRead(x)
}
}catch{worker=null;if(token===session)batch.forEach(x=>{if(x.status.includes('Reading')){x.status='Text unavailable · Enter details';refreshRead(x)}})}
}
function refreshRead(x){if(x!==batch[at]||!$('#ocrStatus'))return;$('#ocrStatus').textContent=x.status;$('#raw').textContent=x.raw;for(let f of document.querySelectorAll('[data-field]'))if(document.activeElement!==f)f.value=x[f.dataset.field];matches()}
function titleOf(x){return [x.year,x.name,x.set,x.no?'#'+x.no:'',x.parallel].filter(Boolean).join(' ').trim()}
function sold(q){return 'https://www.ebay.com/sch/i.html?_nkw='+encodeURIComponent(q)+'&LH_Complete=1&LH_Sold=1&_sop=13'}
function matchHTML(x,ignore){
let q=titleOf(x),broad=[x.name,x.year,x.set].filter(Boolean).join(' '),parts=s=>new Set(s.toLowerCase().split(/[^a-z0-9]+/).filter(t=>t.length>1)),tokens=parts(q),hits=[]
for(let r of data){
if(r===ignore||r.type===3||r.type===4)continue
let words=parts(r.name+' '+r.note),common=[...tokens].filter(w=>words.has(w)),score=common.length/Math.max(tokens.size,1),visual=0
if(x.sig&&Array.isArray(r.sig)&&x.sig.length===r.sig.length)visual=Math.max(0,1-x.sig.reduce((s,v,j)=>s+Math.abs(v-r.sig[j])*(j<16?.4:.045),0))
if(common.length||visual>.52)hits.push({r,score:score+.6*visual,visual,common})
}
let sorted=hits.sort((a,b)=>b.score-a.score).slice(0,5)
queueMicrotask(()=>document.querySelectorAll('[data-img]').forEach(el=>showPhoto(el,data[el.dataset.img])))
return (q?'<a class="scanlink" target="_blank" rel="noreferrer" href="'+sold(q)+'">Recent eBay sales · '+esc(q)+'</a>'+(broad&&broad!==q?'<a class="scanlink" target="_blank" rel="noreferrer" href="'+sold(broad)+'">Broader sold search</a>':''):'<p>Enter a player or set to search eBay.</p>')+'<small>Opens sold results on eBay. Verify grade, color and numbering.</small><h3>'+(personal?'Your closest matches':'Demo matches')+'</h3>'+(sorted.map(({r,visual,common})=>'<div class="comp">'+(r.photo?'<span style="max-width:36px;height:49px" data-img="'+data.indexOf(r)+'"></span>':'')+'<span>'+esc(r.name)+'<br><small>'+esc(r.note)+'</small>'+'<br><small>'+esc(common.join(' · '))+(visual>.52?' · similar colors/layout':'')+'<br>'+(r.type===1?'Sold '+r.date:'In collection')+'</small></span><b>'+(r.type===1?money(r.amount):'')+'</b></div>').join('')||'<small>No similar cards or sales saved here yet.</small>')
}
function matches(){if($('#matches'))$('#matches').innerHTML=matchHTML(batch[at])}
function review(n=at){
at=n;let x=batch[n],field=(k,t,num=false)=>'<label>'+t+'<input data-field="'+k+'" '+(num?'type="number" min="0" max="99999999" step=".01"':'maxlength="90"')+' value="'+esc(x[k])+'" oninput="batch[at][this.dataset.field]=this.value;matches()"></label>'
modal('Review '+(n+1)+' of '+batch.length,'<div class="thumbs">'+batch.map((v,i)=>'<button class="'+(i===n?'selected':'')+'" onclick="review('+i+')"><img alt="Card '+(i+1)+'" src="'+v.url+'"></button>').join('')+'</div><div class="statusline" id="ocrStatus">'+x.status+'</div><div class="scanned"><img onclick="zoomCard()" src="'+x.url+'" alt="Enlarge card"><div>'+field('name','Player / card name')+'<small>Image color · '+(x.tone||'Mixed')+'</small></div></div><details><summary>Read text</summary><p id="raw">'+esc(x.raw)+'</p></details><div class="pair">'+field('year','Year')+field('set','Brand / set')+field('no','Card number')+field('parallel','Color / parallel')+field('cost','Cost ($) · optional',true)+field('price','Asking price ($)',true)+'</div><label class="line"><input type="checkbox" '+(x.include?'checked':'')+' onchange="batch[at].include=this.checked"> Include this card</label><div class="stack" id="matches"></div><button class="bad bare" onclick="discard()">Discard batch</button><div class="scanfoot">'+(n?'<button onclick="review(at-1)">Back</button>':'')+(n<batch.length-1?'<button class="primary" onclick="review(at+1)">Next card</button>':'<button class="primary" onclick="commitBatch(this)">Save to '+(personal?'collection':'demo')+'</button>')+'</div>')
$('.thumbs .selected').scrollIntoView({block:'nearest',inline:'center'});matches()
}
function zoomCard(){modal('Card photo','<img style="width:100%" src="'+batch[at].url+'"><button onclick="review()">Back to review</button>')}
function discard(){if(confirm('Discard all pending scans?')){session++;batch=[];dlg.close()}}
async function commitBatch(btn){
let selected=batch.filter(x=>x.include);if(!selected.length)return alert('Include at least one card.')
for(let x of selected)if(!x.name.trim()||[x.cost,x.price].some(v=>!Number.isFinite(+v)||+v<0||+v>99999999)){review(batch.indexOf(x));return alert('Check the card name and prices.')}
if(!confirm('Save '+selected.length+' card(s) to '+(personal?'your personal collection':'the demo only')+'? Check that all details are correct.'))return
btn.disabled=true;session++
try{let rows=[];for(let x of selected){let {url,raw,status,include,cost,price,...meta}=x;rows.push({...meta,photo:await putPhoto(url),name:x.name.trim(),note:[x.year,x.set,x.no?'#'+x.no:'',x.parallel].filter(Boolean).join(' · '),type:2,date:date(0),cost:Math.round(+cost*100),unknown:cost==='',amount:Math.round(+price*100),shipping:0,fees:0,status:'Unlisted'})}
page=2;if(save([...rows,...data])){batch=[];window.scrollTo(0,0)}}catch{alert('Could not store the photos. Check device storage and try again.')}finally{btn.disabled=false}
}
async function openItem(i){
let r=data[i];if(r.type!==2)return edit(i)
let pic=r.photo?await getPhoto(r.photo):null
modal('Inventory','<div class="scanned">'+(pic?'<img alt="Card" src="'+pic+'">':'')+'<div><h2>'+esc(r.name)+'</h2><p>'+esc(r.note)+'</p><small>'+esc(r.status)+' · '+(r.unknown?'Cost unknown':money(r.cost)+' cost')+'</small></div></div>'+cardLinks(i)+'<button class="primary" onclick="listing('+i+')">Prepare title &amp; photos</button><button onclick="gradeOpen('+i+')">Grade review</button><div class="pair" style="margin-top:10px"><button onclick="edit('+i+')">Edit details</button><button onclick="edit('+i+',1)">Mark as sold</button></div><div class="stack">'+matchHTML({...r,set:r.set||(!r.photo?r.note.split(' · ')[0]:'')},r)+'</div>')
}
function downloadFile(file,url){let a=document.createElement('a');a.href=url;a.download=file;a.click()}
async function listing(i){
let r=data[i],title=(r.photo?titleOf(r):r.name+' '+r.note.split(' · ')[0]).trim().slice(0,80).trimEnd(),img=r.photo?await getPhoto(r.photo):null
modal('eBay draft','<p class="muted">US sports trading card single · Review before listing. Nothing posts automatically.</p><label>Title<input id="listingTitle" maxlength="80" value="'+esc(title)+'"></label><label>Price ($)<input id="asking" type="number" min=".01" step=".01" value="'+(r.amount?r.amount/100:'')+'"></label><label>Description<textarea id="desc" rows="3">'+esc(title)+'\nPlease review the photos for condition.</textarea></label><div class="pair"><button onclick="copyText(this,\'listingTitle\')">Copy title</button><button onclick="copyText(this,\'desc\')">Copy description</button></div>'+(img?'<a class="eb" download="SellerHQ-card.jpg" href="'+img+'">Save card photo</a>':'')+'<a class="eb" target="_blank" rel="noreferrer" href="https://www.ebay.com/sl/sell">Start listing on eBay</a><details><summary>Seller Hub draft upload</summary><p class="muted">Download the draft CSV, upload it under Listings in Seller Hub Reports, then attach photos and check condition, price and shipping on eBay.</p><button id="draft">Download draft CSV</button><a class="eb" target="_blank" rel="noreferrer" href="https://www.ebay.com/sh/reports/uploads">Open Seller Hub uploads</a></details><button onclick="openItem('+i+')">Back to collection</button>')
$('#draft').onclick=()=>{
let t=$('#listingTitle').value.trim(),price=$('#asking');if(!t||!price.checkValidity())return alert('Check title and price.')
let csv=['Action(SiteID=US|Country=US|Currency=USD|Version=1193)','Custom label (SKU)','Category ID','Title','Start price','Quantity','Item photo URL','Description','Format'].join(',')+'\r\n'+['Draft','','261328',t,price.value,'1','',$('#desc').value,'FixedPrice'].map(v=>'"'+v.replace(/^\s*[=+@-]/,"'$&").replaceAll('"','""')+'"').join(',')
downloadFile('SellerHQ-draft.csv',URL.createObjectURL(new Blob([csv],{type:'text/csv'})))
}
}
async function copyText(btn,id){try{await navigator.clipboard.writeText($('#'+id).value);btn.textContent='Copied'}catch{$('#'+id).select();btn.textContent='Select Copy'}}
