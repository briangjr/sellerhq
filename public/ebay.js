async function ebayCall(action,code){
 const response=await fetch('/.netlify/functions/ebay?action='+action,{method:action==='status'?'GET':'POST',headers:{'X-SellerHQ':'1',...(code?{'X-Review-Code':code}:{})},cache:'no-store'})
 if(!response.headers.get('Content-Type')?.includes('json'))throw Error('Use a Git-based Netlify deployment with Functions enabled. See EBAY.md in the project.')
 const json=await response.json()
 if(!response.ok)throw Error(json.error||'Connection unavailable.')
 return json
}
async function ebayPanel(message=''){
 modal('eBay account','<div id="ebPanel"><p role="status"></p><div id="connection">Checking connection…</div></div>')
 const panel=$('#ebPanel'),status=panel.querySelector('p'),box=$('#connection')
 status.textContent=message
 const fail=e=>{status.textContent=e.message;status.className='bad'}
 try{
 const info=await ebayCall('status')
 if(!panel.isConnected)return
 if(!info.ready){box.innerHTML='<h3>Setup required</h3><p>Add the eBay developer settings in Netlify, then redeploy. Your callback address is</p><code></code><p>See EBAY.md in the ZIP for steps. Never enter your eBay password or API keys in SellerHQ.</p>';box.querySelector('code').textContent=location.origin+'/.netlify/functions/ebay';return}
 const label=info.environment==='sandbox'?'Sandbox · test orders':'Production · live orders'
 if(!info.linked){
 box.innerHTML='<b>'+label+'</b><p>Read recent orders and shipping status. You’ll sign in on eBay. SellerHQ cannot publish listings or change orders with this connection.</p><form><label>Private SellerHQ access code<input type="password" required autocomplete="off" placeholder="Same code as Grade review"></label><button class="primary">Connect eBay</button></form>'
 box.querySelector('form').onsubmit=async e=>{e.preventDefault();let b=box.querySelector('button'),input=box.querySelector('input');b.disabled=true
 try{const r=await ebayCall('start',input.value);input.value='';if(panel.isConnected)location.assign(r.authorize)}catch(e){b.disabled=false;fail(e)}}
 return
 }
 box.innerHTML='<b class="good">Connected · '+label+'</b><p>Last 30 days, up to 50 orders. These totals stay separate from your ledger and may include tax or shipping.</p><div class="pair"><button>Refresh orders</button><button>Disconnect</button></div><small>Disconnect clears this browser. Revoke access in eBay to remove the grant.</small><div id="orderFeed"></div>'
 const [refresh,off]=box.querySelectorAll('button'),feed=box.querySelector('#orderFeed')
 refresh.onclick=async()=>{refresh.disabled=true;feed.textContent='Loading orders…'
 try{let {orders,total}=await ebayCall('orders')
 feed.innerHTML='<p>'+orders.length+' of '+(Number(total)||orders.length)+' orders</p>'+orders.map(o=>'<article><strong>'+esc(o.title||'eBay order')+'</strong><p>'+esc(o.date)+' · '+esc(o.id)+'</p><b>'+esc(o.currency||'')+' '+esc(o.total??'—')+'</b><p>'+esc([o.payment,o.shipping,o.cancel==='NONE_REQUESTED'?'':o.cancel].filter(Boolean).join(' · ').replaceAll('_',' '))+'</p></article>').join('')
 }catch(e){feed.textContent='';fail(e)}finally{refresh.disabled=false}}
 off.onclick=async()=>{try{await ebayCall('disconnect');ebayPanel('Disconnected on this browser.')}catch(e){fail(e)}}
 refresh.click()
 }catch(e){box.textContent='';fail(e)}
}
const ebayResult=new URLSearchParams(location.search).get('ebay')
if(ebayResult){
 history.replaceState(null,'',location.pathname)
 ebayPanel(({linked:'eBay authorized.',declined:'Authorization declined.',expired:'Sign-in expired. Please try again.',failed:'Link failed. Check the eBay keyset and return URL.',setup:'Setup incomplete.'})[ebayResult]||'')
}
