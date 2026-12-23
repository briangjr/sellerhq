const tiers=['raw','7','8','9','10'],labels=['Raw','PSA 7','PSA 8','PSA 9','PSA 10']
function gradeMath(p,buy,fee,grading,ship,sell,band){
 const rate=1-fee/100, all=grading+ship,round=v=>Math.round(v*100)/100
 const raw=p[0]>0?round(p[0]*rate-sell):null
 const items=p.map((v,i)=>{
 const proceeds=v>0?round(v*rate-sell-(i?all:0)):null
 return {proceeds,profit:proceeds===null||buy===null?null:round(proceeds-buy),delta:proceeds===null||raw===null?null:round(proceeds-raw)}
 })
 const threshold=raw===null?null:Math.ceil((raw+sell+all)*100/rate)/100
 const lower=tiers.indexOf(band)
 let verdict='Review needed',reason='Complete the photo assessment and enter supported raw and graded prices.'
 if(band==='below7'||band==='below8'){verdict='Hold off on grading';reason='Condition may fall below the modeled grades. Check lower-grade sales first.'}
 else if(band==='uncertain'){verdict='Inspect again';reason='There is not enough visual evidence for a dependable downside scenario.'}
 else if(lower>0&&items[Math.min(lower,3)]?.delta!=null){
 const conservative=items[Math.min(lower,3)]
 if(conservative.delta<=0||conservative.profit!==null&&conservative.profit<=0){
 verdict='Hold off on grading';reason='At '+labels[Math.min(lower,3)]+', grading would not beat selling raw or would leave a loss on your investment.'
 }else if(buy===null){verdict='Check purchase cost';reason='Grading may beat selling raw, but actual profit needs your purchase cost.'}
 else if(items.slice(1).some(x=>x.delta!=null&&(x.delta<=0||x.profit<=0))){verdict='Grade-sensitive';reason='A lower grade could erase the upside. Review the downside before submitting.'}
 else if(items.some(x=>x.delta==null)){verdict='Limited sales data';reason='The downside scenario looks profitable, but some grade prices are missing.'}
 else {verdict='Consider grading';reason='All four modeled grades show a profit and beat selling raw. A lower grade, upcharge or missed defect could still change this.'}
 }
 return {items,threshold,verdict,reason}
}
let activeReview
function gradeOpen(i=-1){
 const r=data[i],id=r?(r.photo?titleOf(r):[r.name,r.note].join(' ')):''
 const state=activeReview={card:r,pics:[],inspection:null,found:[],busy:false}
 const cash=(id,name,value='',ph='0.00')=>'<label>'+name+'<input type="number" min="0" max="99999999" step=".01" inputmode="decimal" id="'+id+'" value="'+value+'" placeholder="'+ph+'"></label>'
 modal('Grade review','<div id="grade"><div class="progress">SellerHQ &nbsp; / &nbsp; Pre-submission analysis</div>'+
 '<section><h3>Card identity</h3><label>Year, player, set, #, parallel and print run<textarea id="identity" maxlength="300" placeholder="2021 Panini Prizm Cade Cunningham #282 Silver">'+esc(id)+'</textarea></label><small>Check the exact variation before searching. Review one card at a time.</small><label class="line"><input style="width:auto" id="confirmed" type="checkbox"> I verified the card number and variation</label></section>'+
 '<section><h3>Condition review</h3><p>Use straight-on photos with all four edges visible. Add a low-angle view to reveal scratches or a close-up of a questionable corner.</p><div class="pair">'+['Front','Back','Detail A · optional','Detail B · optional'].map((l,j)=>'<label class="photo"><span id="img'+j+'"><em>+</em></span>'+l+'<input type="file" accept="image/*" onchange="gradePhoto(this,'+j+')"></label>').join('')+'</div><label>Your observations<textarea id="remarks" maxlength="1500" rows="3" placeholder="I see a hairline scratch near the bottom right under angled light. The white mark is on the sleeve."></textarea></label><small>Save the result to keep your notes and review. New cards keep the front photo only.</small>'+
 '<details open><summary>Private AI access</summary><input type="password" id="reviewPass" autocomplete="off" placeholder="Your review code, never an API key"><small>AI requires the configured Netlify function. Inspection sends photos, identity and notes to OpenAI. Market search sends only the identity to OpenAI for web search. API usage is billed.</small></details>'+
 '<button class="primary full" id="inspectBtn">Analyze front and back</button><p role="status" id="inspectMsg"></p><div id="report"></div><small>Independent photo screen using <a target="_blank" rel="noreferrer" href="https://www.psacard.com/gradingstandards">PSA grading standards</a>. No official grade or authentication.</small></section>'+
 '<section><h3>Market evidence</h3><label>Search grade<select id="searchGrade"><option value="raw">Raw · quick search</option><option value="7">PSA 7</option><option value="8">PSA 8</option><option value="9">PSA 9</option><option value="10">PSA 10</option><option value="all" selected>All grades</option></select></label><button class="primary full" id="marketBtn">Find recent sales & listings</button><p role="status" id="marketMsg"></p><div id="priceGuide" aria-live="polite"></div><div id="evidence"></div><details><summary>Check eBay directly</summary><div id="ebLinks"></div></details><p>Median of checked sales takes priority. Enter your own sold prices for missing grades. Asking prices are for reference only.</p><div class="prices">'+labels.map((l,j)=>cash('price'+j,l,'','USD')).join('')+'</div><small id="used"></small></section>'+
 '<details><summary>Costs &amp; grading profit</summary><section><h3>Costs per card</h3><div class="pair">'+cash('basis','Purchase cost ($)',r&&!r.unknown?r.cost/100:'','Unknown')+cash('grading','PSA fee ($)','','Required')+cash('roundtrip','PSA shipping & insurance ($)','','Required')+cash('fee','Selling fee (%)','','Required')+cash('selling','Sale postage + fixed fees ($)','','Required')+'</div><small>Use 0 where applicable. Check <a target="_blank" rel="noreferrer" href="https://www.psacard.com/services/grading-pricing">PSA service prices</a> for the insured value. Use your actual selling fee and shipping allocation.</small></section>'+
 '<section class="result" aria-live="polite" id="decision"></section><section><h3>Sale outcomes</h3><div id="outcomes"></div><small>Net is after selling costs and, for graded cards, PSA and shipping. Profit also subtracts purchase cost. Extra vs raw compares the two selling options. Same sale costs assumed across grades. Before tax, no grade probabilities.</small></section><button class="full" id="downloadReview">Download review</button></details></div>')
 if(r&&typeof historyOf==='function'){
 const prices=tiers.map(g=>quote(historyOf({...r,trackGrade:g}).filter(x=>x.day>=date(90)),date(0)))
 prices.forEach((v,j)=>{if(v)$('#price'+j).value=v/100})
 if(prices.some(Boolean))$('#marketBtn').insertAdjacentHTML('beforebegin','<p>Loaded recent confirmed sales from this card’s tracker. Verify before using.</p>')
 $('#evidence').insertAdjacentHTML('afterend','<button type="button" class="wide" id="toTracker">Save checked sales to tracker</button>')
 $('#toTracker').onclick=()=>{
  if(!$('#confirmed').checked||!checkedComps().length)return alert('Confirm the identity and select sold evidence first.')
  if(confirm('Save these sales and close the review? Download the review first if needed.'))addSales(i,checkedComps().map(x=>({grade:x.grade,cents:Math.round(x.usd*100),url:x.url,day:x.date})))
 }
 }
 if(r?.photo)getPhoto(r.photo).then(url=>{if(activeReview===state&&$('#img0')&&!state.pics[0]&&url)setReviewPhoto(0,url)}).catch(()=>{})
 $('#inspectBtn').onclick=()=>askGrade('inspect')
 $('#marketBtn').onclick=()=>askGrade('market')
 $('#identity').oninput=()=>{clearInspection();clearMarket();$('#confirmed').checked=false;updateLinks()}
 $('#confirmed').onchange=()=>{if(!$('#confirmed').checked)clearMarket();gradeUpdate()}
 $('#remarks').oninput=clearInspection
 $('#grade').oninput=gradeUpdate
 $('#downloadReview').onclick=()=>{
 let summary={card:$('#identity').value,notes:$('#remarks').value,inspection:state.inspection,market:state.found,used:checkedComps(),inputs:Object.fromEntries([...document.querySelectorAll('#grade input[type=number]')].map(e=>[e.id,e.value])),decision:$('#decision').innerText,outcomes:$('#outcomes').innerText,asOf:date(0)}
 downloadFile('Grade-review-'+date(0)+'.json',URL.createObjectURL(new Blob([JSON.stringify(summary,null,2)],{type:'application/json'})))}
 dlg.addEventListener('close',()=>{if(activeReview===state){activeReview=null;if(!dlg.open)dlg.replaceChildren()}},{once:true})
 updateLinks();gradeUpdate()
}
function clearInspection(){activeReview.inspection=null;$('#report').innerHTML='';$('#inspectMsg').textContent='';gradeUpdate()}
function clearMarket(){$('#priceGuide').innerHTML='';activeReview.searched=false;activeReview.found=[];$('#evidence').innerHTML='';$('#marketMsg').textContent='';tiers.forEach((_,j)=>$('#price'+j).value='');gradeUpdate()}
function setReviewPhoto(j,url){activeReview.pics[j]=url;let img=new Image;img.src=url;img.alt='Review image';$('#img'+j).replaceChildren(img);clearInspection()}
async function gradePhoto(input,j){
 let file=input.files[0],s=activeReview;if(!file)return;clearInspection();delete s.pics[j];$('#img'+j).textContent='Loading…';s.loading=(s.loading||0)+1
 let url=URL.createObjectURL(file)
 try{let img=new Image;img.src=url;await img.decode();if(activeReview!==s)return
 let pic;for(let size of [2100,1750,1400,1100,850]){pic=draw(img,0,0,img.width,img.height,size).toDataURL('image/jpeg',.9);if(pic.length<970000)break}
 if(!pic.startsWith('data:image/jpeg;'))throw Error()
 setReviewPhoto(j,pic)
 }catch{if(activeReview===s){$('#img'+j).textContent='Try again';alert('Choose a readable JPG or PNG.')}}finally{s.loading--;URL.revokeObjectURL(url)}
}
function updateLinks(){
 const name=$('#identity').value.trim()
 $('#ebLinks').innerHTML=name?['sold','active'].map(mode=>'<div class="find">'+labels.map((l,i)=>{let q=name+(i?' "PSA '+tiers[i]+'" -BGS -SGC':' -PSA -BGS -SGC -CGC');return '<a target="_blank" rel="noreferrer" href="'+(mode==='sold'?sold(q):'https://www.ebay.com/sch/i.html?_nkw='+encodeURIComponent(q))+'">'+l+' '+mode+'</a>'}).join('')+'</div>').join(''):'<small>Enter the card identity first.</small>'
}
function checkedComps(){return [...document.querySelectorAll('#evidence input:checked')].map(el=>activeReview.found[+el.value])}
function gradeUpdate(){
 if(!$('#grade')||!activeReview)return
 if(activeReview.searched)showPriceGuide()
 const val=k=>{let el=$('#'+k);return el.value!==''&&el.checkValidity()?Number(el.value):null}
 const prices=tiers.map((t,i)=>{
 let arr=checkedComps().filter(x=>x.grade===t).map(x=>x.usd).sort((a,b)=>a-b),n=arr.length
 $('#price'+i).disabled=!!n
 return n?(arr[Math.floor(n/2)]+arr[Math.floor((n-1)/2)])/2:val('price'+i)
 })
 const usd=n=>n==null?'—':money(Math.round(n*100)),basis=val('basis'),cost=['fee','grading','roundtrip','selling'].map(val)
 $('#used').textContent='Prices used · '+prices.map((v,i)=>labels[i]+' '+usd(v)).join('  /  ')
 if(cost.includes(null)||cost[0]>=100){$('#decision').innerHTML='<h3>Enter your costs</h3><p>Complete four required costs. Selling fee must be under 100%.</p>';$('#outcomes').textContent='Waiting for costs.';return}
 const result=gradeMath(prices,basis,...cost,activeReview.inspection?.band)
 const okay=$('#confirmed').checked
 $('#decision').innerHTML='<h3>'+(okay?result.verdict:'Verify the exact card')+'</h3><p>'+esc(okay?result.reason:'Confirm the card number and variation before relying on these figures.')+'</p><small>Graded price to match selling raw · '+usd(result.threshold)+'</small>'
 $('#outcomes').innerHTML='<table><thead><tr><th>Grade</th><th>Net</th><th>Profit</th><th>Extra vs raw</th></tr></thead><tbody>'+result.items.map((x,i)=>'<tr><th>'+labels[i]+'</th><td>'+usd(x.proceeds)+'</td><td>'+usd(x.profit)+'</td><td class="'+(x.delta>0?'good':x.delta<0?'bad':'')+'">'+(i?usd(x.delta):'—')+'</td></tr>').join('')+'</tbody></table>'
}
async function askGrade(mode){
 const s=activeReview,market=mode==='market',msg=$('#'+mode+'Msg'),card=$('#identity').value.trim(),code=$('#reviewPass').value
 const warn=t=>{msg.textContent=t;msg.className='alert'}
 if(!card)return warn('Add the card identity first.')
 if(market&&!$('#confirmed').checked)return warn('Verify the exact identity above before market research.')
 if(s.loading)return warn('Wait for the photos to finish loading.')
 if(!market&&(!s.pics[0]||!s.pics[1]))return warn('Add both the front and back.')
 if(!code)return warn('Enter your private review code above. Manual research and calculations work without AI.')
 if(s.busy)return
 if(!market)clearInspection()
 const root=$('#grade'),fields=[...root.querySelectorAll('button,input,textarea,select')];s.busy=true
 fields.forEach(e=>e.disabled=true)
 msg.className='';msg.textContent=market?'Searching public sources for exact matches…':'Examining both sides and your observations…'
 try{
 const focus=market?$('#searchGrade').value:null
 const res=await fetch('/.netlify/functions/grade',{redirect:'manual',method:'POST',headers:{'Content-Type':'application/json','X-Review-Code':code},body:JSON.stringify({mode,card,...market?{tier:focus}:{photos:s.pics.filter(Boolean),notes:$('#remarks').value}})})
 if(s!==activeReview||root!==$('#grade'))return
 const x=await readGradeReply(res)
 if(!res.ok)throw Error(x.error||'Unable to complete this review.')
 if(market){
 const selected=new Set(checkedComps().map(a=>a.grade+'|'+a.url))
 s.searched=true
 s.found=focus==='all'?x.matches:[...s.found.filter(a=>a.grade!==focus),...x.matches];msg.textContent=x.matches.length?'Check the sources. Check sales to use them for profit calculations.':'No qualifying evidence found. Try the direct searches below.'
 $('#evidence').innerHTML=tiers.map((t,j)=>{
 const rows=s.found.map((a,i)=>({...a,i})).filter(a=>a.grade===t).sort((a,b)=>b.date.localeCompare(a.date))
 return '<details><summary>'+labels[j]+' · '+rows.length+' sources</summary>'+rows.map(a=>'<div class="evidence">'+(a.kind==='sold'?'<input type="checkbox" aria-label="Use confirmed sale" value="'+a.i+'" onchange="gradeUpdate()">':'<span></span>')+'<span><b>'+money(Math.round(a.usd*100))+' · '+(a.kind==='sold'?'Reported sale':'Asking only')+'</b> · '+esc(a.date)+'<p><a href="'+esc(a.url)+'" target="_blank" rel="noreferrer">'+esc(a.title)+'</a></p><small>'+esc(a.match)+'</small></span></div>').join('')+'</details>'
 }).join('')
 for(const field of document.querySelectorAll('#evidence input')){const a=s.found[+field.value];field.checked=selected.has(a.grade+'|'+a.url)}
 }else{
 s.inspection=x;msg.textContent=''
 const needsPhoto=!x.estimate||x.estimate==='retake'
 const label=needsPhoto?'Retake needed':'PSA '+x.estimate.replace('-','–')
 const para=(k,v)=>v?'<p><b>'+k+'</b> · '+esc(v)+'</p>':''
 $('#report').innerHTML='<section style="border-left:3px solid var(--accent);padding:14px;background:var(--field);border-radius:10px"><small>PHOTO ESTIMATE</small><div style="font-size:32px;font-weight:700;letter-spacing:-1px">'+esc(label)+'</div><p>'+esc(x.assessment)+'</p>'+(needsPhoto?para('Next photo',x.retake):'')+'<details><summary>Inspection details</summary>'+para('Identity',x.identity)+para('Your notes',x.ownerNotes)+['front','back'].map(side=>'<h3>'+side.toUpperCase()+'</h3>'+['corners','edges','centering','surface','print'].map(k=>para(k[0].toUpperCase()+k.slice(1),x[side]?.[k])).join('')).join('')+para('Limits',x.limitations)+(needsPhoto?'':para('Next photo',x.retake))+'</details></section>'
 attachReview(s)
 }
 msg.textContent+=costNote(x.billing)
 }catch(e){warn(e.message)}finally{s.busy=false;fields.forEach(e=>e.disabled=false);if(activeReview===s)gradeUpdate()}
}

function costNote(b){
 return Number.isFinite(b?.estimateUSD)?' Estimated API cost $'+b.estimateUSD.toFixed(4)+(b.calls?' · '+b.calls+' web call'+(b.calls===1?'':'s'):''):''
}

async function readGradeReply(res){
 const json=res.headers.get('Content-Type')?.includes('json')
 if(res.type==='opaqueredirect'||res.redirected||(!json&&[401,403].includes(res.status)))throw Error('Netlify sign-in required. Open SellerHQ in a new tab, sign in, then retry here.')
 if(res.status===404)throw Error('Grade endpoint missing (404). Check netlify/functions/grade.mjs in the main SellerHQ project and redeploy.')
 if([504,524,408].includes(res.status))throw Error('Search timed out ('+res.status+'). Try one grade or use the direct eBay links.')
 if(!json)throw Error('Unexpected Netlify response (HTTP '+res.status+'). Check the grade function logs and your Netlify sign-in.')
 return res.json()
}

function marketSummary(found,selected){
 return tiers.map((t,i)=>{
  const matches=found.filter(x=>x.grade===t&&Number.isFinite(x.usd)&&x.usd>0)
  const sales=matches.filter(x=>x.kind==='sold')
  const confirmed=sales.filter(x=>selected.includes(x))
  const used=confirmed.length?confirmed:sales
  const amounts=used.map(x=>Math.round(x.usd*100)).sort((a,b)=>a-b)
  const n=amounts.length
  const median=n?Math.round((amounts[(n-1)>>1]+amounts[n>>1])/2):null
  const asks=matches.filter(x=>x.kind==='asking').map(x=>Math.round(x.usd*100))
  return {label:labels[i],median,n,checked:!!confirmed.length,ask:asks.length?Math.min(...asks):null}
 })
}
function showPriceGuide(){
 const box=$('#priceGuide'),rows=marketSummary(activeReview.found,checkedComps())
 const raw=rows[0],suggestion=raw.median??raw.ask
 const html=rows.map(r=>{
  const text=r.n?(r.checked?'Selected':'Reported')+' sale'+(r.n===1?'':'s')+' · '+r.n:r.ask?'Lowest ask only':'No match'
  return '<div class="row" style="padding:9px 0;border-top:1px solid var(--rule)"><b>'+r.label+'</b><small>'+text+'</small><b>'+(r.n||r.ask?money(r.median??r.ask):'—')+'</b></div>'
 }).join('')
 if(box.dataset.rows===html)return
 box.dataset.rows=html
 box.innerHTML='<section style="padding:14px;background:var(--field);border-radius:12px;margin:12px 0"><label>Suggested eBay list price · Raw (USD)<input id="postPrice" type="text" style="font-size:24px;font-weight:700;width:100%" readonly value="'+(suggestion?(suggestion/100).toFixed(2):'')+'" placeholder="No raw price"></label><small>'+(raw.n?'Median of matching raw sales before fees and shipping.':raw.ask?'Based only on the lowest active ask. No raw sale found.':'No raw evidence. Graded prices are separate.')+'</small>'+(suggestion?'<button type="button" class="full" id="copyPost">Copy price</button>':'')+'<h3>Market by grade</h3>'+html+'</section>'
 const button=$('#copyPost')
 if(button)button.onclick=async()=>{const field=$('#postPrice');try{await navigator.clipboard.writeText(field.value);button.textContent='Copied'}catch{field.select();button.textContent='Select Copy'}}
}

function gradeBadge(v){
 const est=v?.inspection?.estimate
 return est&&est!=='retake'?'AI estimate · PSA '+String(est).replace('-','–'):'AI · Retake needed'
}
function attachReview(state){
 const original=state.card
 const options=data.map((r,i)=>r.type===2?'<option value="'+i+'" '+(r===original?'selected':'')+'>'+esc([r.name,r.note,r.date,'#'+(i+1)].filter(Boolean).join(' · '))+'</option>':'').join('')
 $('#report').insertAdjacentHTML('beforeend','<label>Save to '+(personal?'inventory':'demo inventory')+'<select id="gradeTarget">'+(!original&&options?'<option value="">Choose a card</option>':'')+'<option value="new">+ New inventory card</option>'+options+'</select></label><button type="button" id="keepGrade" class="primary full">Save grade to inventory</button>')
 const btn=$('#keepGrade')
 btn.insertAdjacentHTML('beforebegin','<label id="intakeLabel">Market now ($) · optional<input id="gradeIntake" type="number" min=".01" max="99999999" step=".01" placeholder="Or select confirmed sales below"></label>')
 const choose=$('#gradeTarget')
 choose.onchange=()=>{$('#intakeLabel').style.display=choose.value==='new'?'grid':'none'}
 choose.onchange()
 btn.onclick=async()=>{
  if(state.busy||!state.inspection||state!==activeReview)return
  const target=$('#gradeTarget').value
  if(!target)return alert('Choose an existing card or create a new one.')
  const fresh=target==='new',r=fresh?null:data[Number(target)]
  if(!fresh&&r?.type!==2)return alert('Select an inventory card.')
  const name=$('#identity').value.trim(),basis=$('#basis')
  if(fresh&&!basis.checkValidity())return basis.reportValidity()
  if(fresh&&data.some(x=>x.type===2&&[x.name,titleOf(x),[x.name,x.note].join(' ').trim()].some(n=>n.toLowerCase()===name.toLowerCase()))&&!confirm('A similar card is already in inventory. Add another copy?'))return
  if(r&&(r!==original||r.aiReview)&&!confirm((r.aiReview?'Replace the saved review for ':'Link this review to ')+r.name+'?'))return
  const aiReview={asOf:date(0),card:name,notes:$('#remarks').value,inspection:state.inspection,decision:$('#decision').innerText,outcomes:$('#outcomes').innerText}
  let item=r?{...r}:{type:2,name,note:'',date:date(0),status:'Unlisted',cost:Math.round(Number(basis.value)*100),unknown:!basis.value,fees:0,shipping:0,amount:0}
  item.aiReview=aiReview
  const amount=$('#gradeIntake')
  if(fresh&&!amount.reportValidity())return
  item.comps=[...(item.comps||[])]
  for(const sale of checkedComps())if(!item.comps.some(x=>x.grade===sale.grade&&x.url===sale.url))item.comps.push({grade:sale.grade,day:sale.date,cents:Math.round(sale.usd*100),url:sale.url})
  if(fresh)item=intake(item,'Grade review',amount.value)
  else if(item.added===date(0)&&item.entryValue==null&&item.entryGrade===gradeOf(item))item.entryValue=quote(historyOf(item),item.added)
  btn.disabled=true
  const before=data
  try{
   if(!item.photo&&state.pics[0])item.photo=await putPhoto(state.pics[0])
   if(!btn.isConnected||!dlg.open||data!==before||state!==activeReview)return
   const rows=data.slice()
   if(fresh)rows.unshift(item);else rows[Number(target)]=item
   if(save(rows)){go(2);await openItem(fresh?0:Number(target))}
  }catch{alert('Could not save the card. Check browser storage.')}finally{btn.disabled=false}
 }
}
function showSavedGrade(i){
 const v=data[i].aiReview,x=v.inspection
 const info=(k,val)=>val?'<p><b>'+esc(k)+'</b> · '+esc(val)+'</p>':''
 modal('Saved grade','<div id="grade"><section><small>'+esc(v.asOf)+' · Unofficial photo review</small><h2>'+esc(gradeBadge(v))+'</h2><p>'+esc(v.card)+'</p><p>'+esc(x.assessment)+'</p>'+info('Your notes',v.notes)+info('Next photo',x.retake)+'<details><summary>Inspection details</summary>'+info('Identity',x.identity)+['front','back'].map(side=>'<h3>'+side.toUpperCase()+'</h3>'+['centering','corners','edges','surface','print'].map(k=>info(k,x[side]?.[k])).join('')).join('')+info('Notes checked',x.ownerNotes)+info('Limits',x.limitations)+'</details><details><summary>Grading decision at review</summary><p style="white-space:pre-wrap">'+esc(v.decision)+'\n'+esc(v.outcomes)+'</p></details></section><button class="full" onclick="openItem('+i+')">Back to card</button><button class="full" onclick="gradeOpen('+i+')">New review</button></div>')
}
