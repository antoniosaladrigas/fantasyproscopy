import { createPlayingProvider } from './providers/playing.mjs';
import { createStatsProvider } from './providers/stats.mjs';
import { createExpertBallotsProvider } from './providers/expert-ballots.mjs';
import { createAdpProvider } from './providers/adp.mjs';
import { createInjuryProvider, createNewsProvider } from './providers/injuries.mjs';
import { createEspnProvider, EspnError } from './providers/espn.mjs';
import { createCalendarProvider } from './providers/calendar.mjs';
import { createPointsAllowedProvider, createProjectionsProvider } from './providers/projections.mjs';
import { createMarketProvider } from './providers/market.mjs';
import { createExpertRankingsProvider, createRankingsProvider } from './providers/rankings.mjs';
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { createPublicFeedProvider } from './providers/public-feed.mjs';
import { createSleeperProvider, SleeperError } from './providers/sleeper.mjs';
const root=new URL('./',import.meta.url);
const assets=new Map([['/playing.js',['playing.js','text/javascript']],['/adp.js',['adp.js','text/javascript']],['/adp-routes.js',['adp-routes.js','text/javascript']],['/waiver-planner.js',['waiver-planner.js','text/javascript']],['/news.js',['news.js','text/javascript']],['/injuries.js',['injuries.js','text/javascript']],['/draft.js',['draft.js','text/javascript']],['/calendar.js',['calendar.js','text/javascript']],['/projections.js',['projections.js','text/javascript']],['/market.js',['market.js','text/javascript']],['/trade.js',['trade.js','text/javascript']],['/waiver.js',['waiver.js','text/javascript']],['/lineup-advice.js',['lineup-advice.js','text/javascript']],['/ranking-routes.js',['ranking-routes.js','text/javascript']],['/rankings.js',['rankings.js','text/javascript']],['/league-sync.js',['league-sync.js','text/javascript']],['/community.css',['community.css','text/css']],['/community.js',['community.js','text/javascript']],['/feed-data.js',['feed-data.js','text/javascript']],['/tool-catalog.js',['tool-catalog.js','text/javascript']],['/lineup.js',['lineup.js','text/javascript']],['/app.js',['app.js','text/javascript']],['/styles.css',['styles.css','text/css']]]);
const publicFeed=createPublicFeedProvider(),sleeper=createSleeperProvider();
const espn=createEspnProvider();
const rankings=createRankingsProvider();
const expertRankings=createExpertRankingsProvider(rankings);
const market=createMarketProvider();
const projections=createProjectionsProvider();
const pointsAllowed=createPointsAllowedProvider();
const calendar=createCalendarProvider();
const injuries=createInjuryProvider();
const news=createNewsProvider();
const adp=createAdpProvider();
const playing=createPlayingProvider();
const stats=createStatsProvider();
const ballots=createExpertBallotsProvider(rankings);
assets.set('/waiver-assistant.js',['waiver-assistant.js','text/javascript']);
assets.set('/waiver-analysis.js',['waiver-analysis.js','text/javascript']);
assets.set('/start.js',['start.js','text/javascript']);
assets.set('/start-comparison.js',['start-comparison.js','text/javascript']);
assets.set('/start.css',['start.css','text/css']);
assets.set('/player-lists.js',['player-lists.js','text/javascript']);
assets.set('/league-recap.js',['league-recap.js','text/javascript']);
assets.set('/post-game-analysis.js',['post-game-analysis.js','text/javascript']);
assets.set('/league-recap.css',['league-recap.css','text/css']);
let inFlight=0;
function sendJson(res,status,body,headers={}){
 res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...headers});res.end(JSON.stringify(body));
}
async function api(req,res,url){
 if(req.method!=='GET')return sendJson(res,405,{error:'Method not allowed'},{Allow:'GET'});
 if(inFlight>=8)return sendJson(res,429,{error:'Too many requests. Try again shortly.'},{'Retry-After':'2'});
 const p=url.searchParams;inFlight++;
 try{
  if(url.pathname==='/api/expert-ballots'){
   const selected=p.get('experts');
   if(selected!==null&&!/^\d{1,8}(,\d{1,8}){0,127}$/.test(selected))return sendJson(res,400,{error:'Select between 1 and 128 published experts.'});
   const data=await ballots(p.get('path'),selected===null?undefined:selected.split(',').map(Number),{all:p.get('all')==='1'});
   return data?sendJson(res,200,data):sendJson(res,400,{error:'Expert lists are unavailable for this selection.'});
  }
  if(url.pathname==='/api/stats'){
   const week=p.get('week');
   if(week!==null&&!/^\d{1,2}$/.test(week))return sendJson(res,400,{error:'Enter a valid statistics week.'});
   const data=await stats(p.get('position'),p.get('year'),p.get('scoring'),week===null?undefined:Number(week));
   return data?sendJson(res,200,data):sendJson(res,400,{error:'Unknown statistics selection'});
  }
  if(url.pathname==='/api/playing/search'){
   const data=await playing.search(p.get('q'));
   return data?sendJson(res,200,data):sendJson(res,400,{error:'Enter a player name between 2 and 60 characters'});
  }
  if(url.pathname==='/api/playing'){
   const data=p.has('slug')?await playing.detail(p.get('slug')):await playing.list();
   return data?sendJson(res,200,data):sendJson(res,404,{error:'Player availability not found'});
  }
  if(url.pathname==='/api/adp'){
   const data=await adp(p.get('path'),p.get('year'));
   return data?sendJson(res,200,data):sendJson(res,400,{error:'Unknown ADP selection'});
  }
  if(url.pathname==='/api/nfl-news'){
   const data=await news(p.get('category'),p.get('team')||'',Number(p.get('page')||1));
   return data?sendJson(res,200,data):sendJson(res,400,{error:'Unknown news selection'});
  }
  if(url.pathname==='/api/injuries')return sendJson(res,200,await injuries());
  if(url.pathname==='/api/matchup-calendar'){
   const data=await calendar(p.get('position'));
   return data?sendJson(res,200,data):sendJson(res,404,{error:'Unknown calendar position'});
  }
  if(url.pathname==='/api/points-allowed'){
   const data=await pointsAllowed(p.get('year'));
   return data?sendJson(res,200,data):sendJson(res,404,{error:'Unknown points allowed season'});
  }
  if(url.pathname==='/api/projections'){
   const data=await projections(p.get('position'),p.get('period'),p.get('scoring'));
   return data?sendJson(res,200,data):sendJson(res,404,{error:'Unknown projection format'});
  }
  if(url.pathname==='/api/trade-market'){
   const data=await market(p.get('format'));
   return data?sendJson(res,200,data):sendJson(res,404,{error:'Unknown market format'});
  }
  if(url.pathname==='/api/rankings'){
   const selected=p.get('experts');
   if(selected!==null){
    if(!/^\d{1,8}(,\d{1,8}){0,31}$/.test(selected))return sendJson(res,400,{error:'Select between 1 and 32 experts.'});
    const data=await expertRankings(p.get('path'),[...new Set(selected.split(',').map(Number))]);
    return data?sendJson(res,200,data):sendJson(res,400,{error:'Expert selection is unavailable for this page.'});
   }
   const data=await rankings(p.get('path'));
   if(data)return sendJson(res,200,{...data,expertList:data.expertList.map(({path,...expert})=>expert)});
   return sendJson(res,404,{error:'Unknown rankings page'});
  }
  if(url.pathname==='/api/feed')return sendJson(res,200,await publicFeed());
  if(url.pathname==='/api/leagues/espn/results')return sendJson(res,200,await espn.getLeagueResults({leagueId:p.get('league_id')||'',season:p.get('season')||''}));
  if(url.pathname==='/api/leagues/espn/transactions')return sendJson(res,403,{error:'ESPN requires member access for transaction activity. Open your league’s Recent Activity page.'});
  if(url.pathname==='/api/leagues/espn/snapshot'){
   const week=p.get('week');
   if(week!==null&&!/^\d{1,2}$/.test(week))return sendJson(res,400,{error:'Enter a valid week.'});
   return sendJson(res,200,await espn.getLeagueSnapshot({leagueId:p.get('league_id')||'',season:p.get('season')||'',week:week===null?undefined:Number(week)}));
  }
  if(url.pathname==='/api/leagues/sleeper/state')return sendJson(res,200,await sleeper.getState());
  if(url.pathname==='/api/leagues/sleeper/connect')return sendJson(res,200,await sleeper.connectUser({username:p.get('username')||'',season:p.get('season')||undefined}));
  if(url.pathname==='/api/leagues/sleeper/draft')return sendJson(res,200,await sleeper.getLeagueDraft(p.get('league_id')||''));
  if(url.pathname==='/api/leagues/sleeper/results')return sendJson(res,200,await sleeper.getLeagueResults({leagueId:p.get('league_id')||''}));
  if(url.pathname==='/api/leagues/sleeper/transactions')return sendJson(res,200,await sleeper.getLeagueTransactions(p.get('league_id')||'',Number(p.get('week'))));
  if(url.pathname==='/api/leagues/sleeper/trades'){
   return sendJson(res,200,await sleeper.getTradeActivity(p.get('league_id')||'',Number(p.get('week'))));
  }
  if(url.pathname==='/api/leagues/sleeper/snapshot'){
   const week=p.get('week');if(week!==null&&!/^\d{1,2}$/.test(week))return sendJson(res,400,{error:'Enter a valid week.'});
   return sendJson(res,200,await sleeper.getLeagueSnapshot({leagueId:p.get('league_id')||'',week:week===null?undefined:Number(week),includePlayers:p.get('players')!=='0'}));
  }
  return sendJson(res,404,{error:'Not found'});
 }catch(error){
  if(error instanceof EspnError)return sendJson(res,error.status,{error:error.message});
  if(error instanceof SleeperError)return sendJson(res,error.status,{error:error.message,code:error.code},error.retryAfter?{'Retry-After':String(error.retryAfter)}:{});
  return sendJson(res,502,{error:'Live data is temporarily unavailable.'});
 }finally{inFlight--;}
}
export async function handleRequest(req,res){
 let url;try{url=new URL(req.url,'http://localhost');}catch{return sendJson(res,400,{error:'Invalid request'});}
 const pathname=url.pathname;
 if(pathname.startsWith('/api/'))return api(req,res,url);
 if(req.method!=='GET'&&req.method!=='HEAD'){res.writeHead(405,{Allow:'GET, HEAD'});return res.end();}
 const [file,type]=assets.get(pathname)||['index.html','text/html'];
 try{const body=await readFile(fileURLToPath(new URL(file,root)));res.writeHead(200,{'Content-Type':`${type}; charset=utf-8`,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(req.method==='HEAD'?undefined:body);}catch{res.writeHead(500);res.end('Unable to load application.');}
}
if (!process.env.VERCEL) {
 const server=http.createServer(handleRequest);
 server.listen(Number(process.env.PORT||4173),'127.0.0.1',()=>console.log('Local: http://127.0.0.1:'+server.address().port));
}
