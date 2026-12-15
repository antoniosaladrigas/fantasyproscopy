import { safeParseUrl } from '../url-utils.js';
import { getRankingPage } from '../ranking-routes.js';
import { parseExpertRanks } from './rankings.mjs';

export function createExpertBallotsProvider(getRankings, fetcher=fetch) {
  const cache=new Map();
  let active=0;const waiting=[];
  async function limited(task){if(active<4)active++;else await new Promise(resolve=>waiting.push(resolve));try{return await task();}finally{if(waiting.length)waiting.shift()();else active--;}}
  async function readExpert(path){
    const previous=cache.get(path);if(previous&&previous.until>Date.now())return previous.pending;
    const pending=limited(async()=>{
      const response=await fetcher('https://www.fantasypros.com'+path,{redirect:'error',headers:{accept:'text/html'},signal:AbortSignal.timeout(12000)});
      if(!response.ok||!response.headers.get('content-type')?.includes('text/html')||!response.body)throw Error('Expert rankings unavailable');
      let size=0;const chunks=[];for await(const chunk of response.body){size+=chunk.byteLength;if(size>4*1024*1024)throw Error('Expert report too large');chunks.push(chunk);}
      return Object.fromEntries(parseExpertRanks(Buffer.concat(chunks).toString('utf8')));
    });
    if(cache.size>=128)cache.delete(cache.keys().next().value);cache.set(path,{until:Date.now()+120000,pending});
    try{return await pending;}catch(error){cache.delete(path);throw error;}
  }
  return async function ballots(path,ids,{all=false}={}){
    const page=getRankingPage(path);
    if(page?.sport!=='NFL'||!['Weekly','Rest of Season'].includes(page.group))return null;
    if(ids!==undefined&&(!Array.isArray(ids)||ids.length<1||ids.length>128||ids.some(id=>!Number.isSafeInteger(id)||id<1)||new Set(ids).size!==ids.length))return null;
    const data=await getRankings(path),available=data.expertList;
    const selected=ids?ids.map(id=>available.find(e=>e.id===id)):(all?available:available.filter(e=>e.included)).slice(0,all?128:12);
    if(selected.some(e=>!e))return null;
    const experts=[],failed=[],deadline=Date.now()+30000;
    for(let index=0;index<selected.length;index+=4){
      if(Date.now()>deadline){failed.push(...selected.slice(index).map(e=>e.id));break;}
      await Promise.all(selected.slice(index,index+4).map(async expert=>{
        try{const url=safeParseUrl(expert.path,'https://www.fantasypros.com');
          if(url?.origin!=='https://www.fantasypros.com'||!/^\/nfl\/rankings\/[a-z0-9-]+\.php$/.test(url.pathname))throw Error('Invalid expert route');
          const ranks=await readExpert(url.pathname+url.search);experts.push({id:expert.id,name:expert.name,site:expert.site,updated:expert.updated,ranks});
        }catch{failed.push(expert.id);}
      }));
    }
    return {year:data.year,week:data.week,experts:experts.sort((a,b)=>selected.findIndex(e=>e.id===a.id)-selected.findIndex(e=>e.id===b.id)),failed,
      available:available.map(({id,name,site,updated,included})=>({id,name,site,updated,included})),selected:selected.map(e=>e.id)};
  };
}
