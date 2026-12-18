(()=>{

const sources=['https://www.judeblock.net/','https://judeblock.io/','https://www.judeblock.org/'];
const number=x=>Number(String(x).replace(/,/g,''));
function validated(a,r,source,fetchedAt,chainHeight,latestBlockAge){
 const activeServiceNodes=number(a),stakingRequirement=number(r);
 if(!Number.isSafeInteger(activeServiceNodes)||activeServiceNodes<0||activeServiceNodes>10000000||!Number.isSafeInteger(stakingRequirement)||stakingRequirement<1||!Number.isSafeInteger(activeServiceNodes*stakingRequirement))throw Error('Invalid network response');
 if(!sources.includes(source))throw Error('Unknown explorer');
 const age=Date.now()-Date.parse(fetchedAt);
 if(!Number.isFinite(age)||age>86400000||age < -300000)throw Error('Expired data');
 if(typeof latestBlockAge!=='string'||!/^\d{1,3}:[0-5]\d:[0-5]\d$/.test(latestBlockAge))latestBlockAge=null;
 return {activeServiceNodes,stakingRequirement,totalJudeStaked:activeServiceNodes*stakingRequirement,chainHeight:number(chainHeight)||null,latestBlockAge,source,fetchedAt};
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
 const row=text.match(/\bHeight\s+Age\b.{0,180}?\b(\d[\d,]*)\s+(\d{1,3}:[0-5]\d:[0-5]\d)\b/i);
 const age=text.match(/\bLatest Block Age\s*:?\s*(\d{1,3}:[0-5]\d:[0-5]\d)\b/i)?.[1] ??
 (row&&[number(h),number(h)-1].includes(number(row[1]))?row[2]:null);
 return validated(a,r??23600,source,new Date().toISOString(),h,age);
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
 let fallback;
 for(const url of sources){
  try{
   const data=await fetchWithLimit(url,async r=>parseExplorer(await r.text(),url),3500);
   if(data.latestBlockAge)return data;
   fallback??=data;
  }catch{}
 }
 if(fallback)return fallback;
 throw Error('No explorer available');
}
const panel=document.querySelector('.status-panel'),root=document.documentElement;
const lang=root.lang,ui=root.dataset,cacheKey='jude-network-20261218';
const field=k=>panel.querySelector('[data-live-stat="'+k+'"]');
const last=field('lastBlockAge');
let timer=null,running=false,saved=null;
function unpack(x){return validated(x.activeServiceNodes,x.stakingRequirement,x.source,x.fetchedAt,x.chainHeight,x.latestBlockAge)}
const relative=new Intl.RelativeTimeFormat(lang,{style:'short'});
let ageTimer;
function renderAge(){
 clearTimeout(ageTimer);
 if(!saved?.latestBlockAge){last.textContent='—';return}
 const [h,m,s]=saved.latestBlockAge.split(':').map(Number);
 const elapsed=(h*3600+m*60+s)*1000+Math.max(0,Date.now()-Date.parse(saved.fetchedAt));
 const unit=elapsed<60000?'second':elapsed<3600000?'minute':'hour';
 const step=unit==='second'?1000:unit==='minute'?60000:3600000;
 const value=relative.format(-Math.floor(elapsed/step),unit);
 const label=lang==='en'?value.replace('. ago',' ago'):value;
 if(last.textContent!==label)last.textContent=label;
 if(!document.hidden)ageTimer=setTimeout(renderAge,step-elapsed%step);
}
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
 renderAge();
 last.removeAttribute('aria-busy');
 last.title=[snapshot?ui.snapshot:'',data.chainHeight?'#'+fmt(data.chainHeight):''].filter(Boolean).join(' · ');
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
   clearTimeout(ageTimer);saved=null;
   field('activeServiceNodes').textContent='—';field('totalJudeStaked').textContent='—';
   last.textContent=ui.retry;last.title='';panel.dataset.liveSource='retry';
   panel.querySelectorAll('[aria-busy]').forEach(e=>e.removeAttribute('aria-busy'));
  }
 }finally{running=false;if(!document.hidden)timer=setTimeout(refresh,delay)}
}
try{show(unpack(JSON.parse(localStorage.getItem(cacheKey))),true)}catch{}
if(window.JUDE_PREVIEW&&!saved)show(window.JUDE_PREVIEW,true);
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){clearTimeout(timer);clearTimeout(ageTimer);return}
 if(saved)renderAge();
 refresh();
});
window.addEventListener('online',refresh);window.addEventListener('pageshow',e=>{if(e.persisted)refresh()});
refresh();

})();