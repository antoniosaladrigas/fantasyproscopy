const PAGE='https://www.fantasypros.com/content-feed/';
const MAX_BYTES=2*1024*1024;
const types={article:'Articles',poll:'Polls',video:'Videos',podcast:'Podcasts',news:'Player News',note:'Expert Notes'};
const sports=new Set(['NFL','MLB','NBA','NHL']);
const excluded=/\b(?:dfs|daily[- ]fantasy|sports\s*betting|sportsbook|fanduel|draftkings|prizepicks|polymarket|underdog fantasy|prop bets?|moneyline|parlays?)\b|bettingpros\.com/i;
const logo='https://images.fantasypros.com/images/branding/fantasypros-icon-fullcolor-light-bg.svg';
const emojiLabels={'👍':'Thumbs Up','🔥':'Fire','❤️':'Heart','😂':'Laugh','😮':'Wow','💩':'Poop','🍿':'Popcorn'};
const field=(value,max=250)=>typeof value==='string'?value.trim().slice(0,max):'';
const positiveInt=value=>Number.isSafeInteger(value)&&value>0?value:null;
function publicUrl(value,media=false){
 if(typeof value!=='string'||!value.trim()||value.length>1200)return '';
 let url;try{url=new URL(value,PAGE);}catch{return '';}
 if(url.protocol!=='https:'||url.username||url.password||excluded.test(url.hostname+url.pathname))return '';
 if(media&&!['images.fantasypros.com','cdn.fantasypros.com','i.ytimg.com'].includes(url.hostname))return '';
 const videoId=['youtube.com','www.youtube.com','m.youtube.com'].includes(url.hostname)?url.searchParams.get('v'):null;
 url.search='';url.hash='';if(videoId&&/^[\w-]{11}$/.test(videoId))url.searchParams.set('v',videoId);
 return url.href;
}
function plainExcerpt(value){return field(value,700).replace(/<[^>]*>/g,'').replace(/&(?:amp|lt|gt|quot|apos|nbsp|hellip|#39);/g,s=>({'&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"','&apos;':"'",'&#39;':"'",'&nbsp;':' ','&hellip;':'…'}[s])).replace(/\s+/g,' ').slice(0,230);}
// Extract only the JSON assignment that seeds the publicly visible feed. No
// script is evaluated, and pagination URLs/tokens or account data are not used.
export function extractFeedItems(html){
 if(typeof html!=='string'||html.length>MAX_BYTES)throw new Error('Invalid feed page');
 const match=/\bvar\s+feed\s*=\s*(?=\{)/.exec(html);
 if(!match)throw new Error('Public feed data missing');
 const start=match.index+match[0].length;let depth=0,inString=false,escaped=false;
 for(let i=start;i<html.length;i++){
  const c=html[i];
  if(inString){if(escaped)escaped=false;else if(c==='\\')escaped=true;else if(c==='"')inString=false;continue;}
  if(c==='"')inString=true;else if(c==='{')depth++;else if(c==='}'&&--depth===0){
   const payload=JSON.parse(html.slice(start,i+1));
   if(!Array.isArray(payload.items))throw new Error('Public feed items missing');
   return payload.items.slice(0,50);
  }
 }
 throw new Error('Incomplete public feed data');
}
export function normalizeFeed(items,now=Date.now()){
 const result=[];
 for(const p of items){
  if(!p||!Object.hasOwn(types,p.type)||!sports.has(p.sport)||!field(p.title)||excluded.test([p.title,p.url,p.subtitle,p.external_source].join(' ')))continue;
  const id=field(p.id,48);if(!/^[a-z\d_-]+$/i.test(id))continue;
  const href=publicUrl(p.url);if(!href&&p.type!=='poll')continue;
  const timestamp=Date.parse(p.published);if(!Number.isFinite(timestamp))continue;
  const minutes=Math.max(0,Math.floor((now-timestamp)/60000));
  const age=minutes<60?minutes+'m':minutes<1440?Math.floor(minutes/60)+'h':Math.floor(minutes/1440)+'d';
  const counts=new Map((Array.isArray(p.reactions)?p.reactions:[]).filter(r=>r&&Object.hasOwn(emojiLabels,r.emoji)&&Number.isSafeInteger(r.count)&&r.count>=0).map(r=>[r.emoji,r.count]));
  for(const e of ['👍','🔥','❤️'])if(!counts.has(e))counts.set(e,0);
  const options=p.type==='poll'&&Array.isArray(p.options)?p.options.slice(0,6).map(o=>({id:positiveInt(o?.player_id),name:field(o?.player_name||o?.label||o?.team,65),position:[field(o?.position,8),field(o?.team,8)].filter(Boolean).join(' - ')})).filter(o=>o.name):undefined;
  const players=(Array.isArray(p.associated_players)?p.associated_players:[]).slice(0,80).map(o=>({id:positiveInt(o?.id),name:field(o?.name,65)})).filter(o=>o.id&&o.name);
  result.push({id,type:types[p.type],sport:p.sport,title:field(p.title),href,author:field(p.author?.name,80)||'FantasyPros',authorHref:publicUrl(p.author?.url),avatar:publicUrl(p.author?.image,true)||logo,image:publicUrl(p.image_small||p.image,true),summary:plainExcerpt(p.subtitle),age,minutes,order:result.length,featured:p.featured===true,published:new Date(timestamp).toISOString(),reactions:[...counts].slice(0,8).map(([emoji,count])=>({emoji,count,label:emojiLabels[emoji]})),players,...(options?{options,scoring:field(p.context?.scoring,25),closesAt:field(p.closes_at,40)}:{})});
 }
 return result;
}
async function readBoundedHtml(response){
 if(!response.ok||!response.body||!response.headers.get('content-type')?.includes('text/html'))throw new Error('Public feed unavailable');
 const chunks=[];let length=0;
 for await(const chunk of response.body){length+=chunk.byteLength;if(length>MAX_BYTES)throw new Error('Public feed response too large');chunks.push(chunk);}
 return Buffer.concat(chunks,length).toString('utf8');
}
export function createPublicFeedProvider({fetcher=fetch,now=Date.now}={}){
 const cache=new Map(),pending=new Map();
 return async function getPublicFeed(){
  const key=PAGE,hit=cache.get(key);if(hit&&hit.until>now())return hit.value;
  if(pending.has(key))return pending.get(key);
  const request=(async()=>{
   const response=await fetcher(key,{headers:{accept:'text/html'},signal:AbortSignal.timeout(10000),redirect:'error'});
   const posts=normalizeFeed(extractFeedItems(await readBoundedHtml(response)),now());
   const value={posts,fetchedAt:new Date(now()).toISOString(),source:'FantasyPros public feed'};
   if(cache.size>=24)cache.delete(cache.keys().next().value);cache.set(key,{until:now()+120000,value});return value;
  })();
  pending.set(key,request);try{return await request;}finally{pending.delete(key);}
 };
}
