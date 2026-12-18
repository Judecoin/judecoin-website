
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
async function network(){
 const headers={'Content-Type':'application/json; charset=utf-8','Access-Control-Allow-Origin':'*','Cache-Control':'public, max-age=20, s-maxage=30'};
 try{return new Response(JSON.stringify(await readExplorers()),{headers})}
 catch{return new Response('{"error":"unavailable"}',{status:503,headers:{...headers,'Cache-Control':'no-store'}})}
}

export default {async fetch(request,env){
 const path=new URL(request.url).pathname;
 if(path!=='/api/judeblock-stats')return env.ASSETS.fetch(request);
 if(!['GET','HEAD'].includes(request.method))return new Response(null,{status:405});
 return network();
}};
