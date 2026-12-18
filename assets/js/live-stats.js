(()=>{

const sources=['https://www.judeblock.net/','https://judeblock.io/','https://www.judeblock.org/'];
const number=x=>Number(String(x).replace(/,/g,''));
function validated(a,r,source,fetchedAt,chainHeight){
 const activeServiceNodes=number(a),stakingRequirement=number(r);
 if(!Number.isSafeInteger(activeServiceNodes)||activeServiceNodes<0||activeServiceNodes>10000000||!Number.isSafeInteger(stakingRequirement)||stakingRequirement<1||!Number.isSafeInteger(activeServiceNodes*stakingRequirement))throw Error('Invalid network response');
 if(!sources.includes(source))throw Error('Unknown explorer');
 const age=Date.now()-Date.parse(fetchedAt);
 if(!Number.isFinite(age)||age>86400000||age < -300000)throw Error('Expired data');
 return {activeServiceNodes,stakingRequirement,totalJudeStaked:activeServiceNodes*stakingRequirement,chainHeight:number(chainHeight)||null,source,fetchedAt};
}
function parseExplorer(html,source){
 const text=html.replace(/<(script|style|noscript)\b[^>]*>[\s\S]*?<\/\1>/gi,' ').replace(/<[^>]+>|&nbsp;|&#160;|&#xA0;/gi,' ').replace(/\s+/g,' ').trim();
 if(!/\bJUDE(?:COIN)?\b/i.test(text))throw Error('Unexpected explorer');
 const a=text.match(/\bActive Service Nodes\s*[:(]?\s*([\d,]+)/i)?.[1] ??
 text.match(/\bActive\s*[(:]?\s*([\d,]+)\s*\)?\s*Swarm count/i)?.[1] ??
 text.match(/\bdecommissioned service nodes,?\s*(?:and\s+)?([\d,]+)\s+active service nodes/i)?.[1];
 const r=text.match(/Staking Req(?:uirement|\.)?\s*:?\s*([\d,.]+)\s*JUDE\b/i)?.[1];
 const h=text.match(/\b(?:Chain )?Height\s*:?\s*([\d,]+)/i)?.[1];
 if(!a||!h||!number(h))throw Error('Missing explorer fields');
 return validated(a,r??23600,source,new Date().toISOString(),h);
}
async function fetchWithLimit(url,parse,ms){
 const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),ms);
 try{
  const res=await fetch(url,{signal:ctrl.signal,cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'});
  if(!res.ok)throw Error('No data');
  return await parse(res);
 } finally {clearTimeout(timer)}
}
async function readExplorers(){
 for(const url of sources){
  try{return await fetchWithLimit(url,async r=>parseExplorer(await r.text(),url),3500)}catch{}
 }
 throw Error('No explorer available');
}
const panel=document.querySelector('.status-panel'),root=document.documentElement;
const lang=root.lang,ui=root.dataset,cacheKey='jude-network-20261218';
const field=k=>panel.querySelector('[data-live-stat="'+k+'"]');
const last=field('lastBlockAge');
let timer=null,running=false,saved=null;
function unpack(x){return validated(x.activeServiceNodes,x.stakingRequirement,x.source,x.fetchedAt,x.chainHeight)}
function show(data,snapshot){
 saved=data;
 const fmt=n=>n.toLocaleString(lang);
 for(const k of ['activeServiceNodes','totalJudeStaked','stakingRequirement']){
  const v=field(k);v.textContent=fmt(data[k]);
  if(k!=='activeServiceNodes'){
   const unit=document.createElement('span');unit.className='metric-unit';unit.textContent='JUDE';v.append(' ',unit);
  }
  v.removeAttribute('aria-busy');
 }
 const date=new Date(data.fetchedAt);
 last.textContent=date.toLocaleTimeString(lang,{hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false,hourCycle:'h23'});
 const info=document.createElement('small');
 info.textContent=(snapshot?ui.snapshot+' · ':'')+date.toLocaleDateString(lang,{month:'short',day:'numeric'})+' · '+new URL(data.source).hostname.replace(/^www\./,'');
 last.append(info);last.removeAttribute('aria-busy');
 last.title=ui.sourceLabel+' · '+data.source+' · '+date.toLocaleString(lang)+(data.chainHeight?' · #'+fmt(data.chainHeight):'');
 panel.dataset.liveSource=snapshot?'cache':'explorer';
 panel.querySelectorAll('a[href^="https://judeblock"],a[href^="https://www.judeblock"]').forEach(a=>{a.href=data.source});
}
async function refresh(){
 if(running||document.hidden)return;
 clearTimeout(timer);running=true;
 let delay=60000;
 try{
  let data;
  const normal=/^https?:$/.test(location.protocol);
  try{
   const url=normal?'/api/judeblock-stats':'https://www.judecoin.info/api/judeblock-stats';
   data=await fetchWithLimit(url,async res=>unpack(await res.json()),11500);
   if(Date.now()-Date.parse(data.fetchedAt)>180000)throw Error('Not current');
  }catch{data=await readExplorers()}
  show(data,false);
  try{localStorage.setItem(cacheKey,JSON.stringify(data))}catch{}
 }catch{
  delay=15000;
  try{show(saved===window.JUDE_PREVIEW&&saved?saved:unpack(saved),true)}catch{
   field('activeServiceNodes').textContent='—';field('totalJudeStaked').textContent='—';
   last.textContent=ui.retry;last.title='';panel.dataset.liveSource='retry';
   panel.querySelectorAll('[aria-busy]').forEach(e=>e.removeAttribute('aria-busy'));
  }
 }finally{running=false;if(!document.hidden)timer=setTimeout(refresh,delay)}
}
try{show(unpack(JSON.parse(localStorage.getItem(cacheKey))),true)}catch{}
if(window.JUDE_PREVIEW&&!saved)show(window.JUDE_PREVIEW,true);
document.addEventListener('visibilitychange',()=>document.hidden?clearTimeout(timer):refresh());
window.addEventListener('online',refresh);window.addEventListener('pageshow',e=>{if(e.persisted)refresh()});
refresh();

})();