import test from 'node:test';
import assert from 'node:assert/strict';
import { createSleeperProvider, SleeperError, normalizeRoster, normalizeMatchups, normalizeTransactions } from './sleeper.mjs';

const league = { league_id: '10001', sport: 'nfl', season: '2026', name: 'Test League', total_rosters: 2, roster_positions: ['QB','RB','FLEX','BN','IR'], settings: { leg: 9 }, scoring_settings: { rec: 1 }, status: 'in_season' };
const state = { season: '2026', league_season: '2026', week: 9, display_week: 9, season_type: 'regular' };
const users = [{ user_id: '20001', username: 'test_user', display_name: 'Test User', metadata: { team_name: 'Example Team' } }];
const rosters = [
 { roster_id: 1, owner_id: '20001', players: ['1','2','3','4','5'], starters: ['1','2','0'], reserve: ['4'], taxi: ['5'], settings: { wins: 4, losses: 3, ties: 1, fpts: 850, fpts_decimal: 7, fpts_against: 799, fpts_against_decimal: 99 } },
 { roster_id: 2, owner_id: '20002', players: ['6'], starters: ['6'], settings: { wins: 3, losses: 5 } },
];
const matchups = [
 { roster_id: 1, matchup_id: 4, points: 13.25, custom_points: 0, players: ['1','2','3'], starters: ['1','2','0'], players_points: { '1': 8.25, '2': 5, '3': 9 } },
 { roster_id: 2, matchup_id: 4, points: 17.5, custom_points: null, players: ['6'], starters: ['6'] },
];
const players = { '1': { first_name: 'One', last_name: 'Player', position: 'QB', fantasy_positions: ['QB'], team: 'BUF', active: true }, '2': { full_name: 'Two Player', position: 'RB' }, '3': { full_name: 'Three Player', position: 'WR' }, '4': { full_name: 'Four Player', position: 'RB', injury_status: 'IR' }, '5': { full_name: 'Five Player', position: 'TE' }, '6': { full_name: 'Six Player', position: 'QB' } };
function fixtures(extra = {}) {
 const responses = { '/state/nfl': state, '/user/test_user': users[0], '/user/20001/leagues/nfl/2026': [league], '/league/10001': league, '/league/10001/users': users, '/league/10001/rosters': rosters, '/league/10001/matchups/9': matchups, '/players/nfl': players, ...extra };
 const calls=[];
 const fetchImpl = async (url, options) => { calls.push({ url, options }); const path=new URL(url).pathname.replace('/v1','');return new Response(JSON.stringify(responses[path]??null), { status: 200, headers: { 'content-type':'application/json' } }); };
 return { fetchImpl, calls };
}

test('rosters preserve ordered empty starter slots and exclude reserve/taxi from active bench',()=>{
 const r=normalizeRoster(rosters[0]);
 assert.deepEqual(r.starterIds,['1','2',null]);assert.deepEqual(r.benchIds,['3']);
 assert.deepEqual(r.reserveIds,['4']);assert.deepEqual(r.taxiIds,['5']);
 assert.equal(r.pointsFor,850.07);assert.equal(r.pointsAgainst,799.99);
 assert.deepEqual(r.record,{ wins:4,losses:3,ties:1 });
});
test('matchups group opponents, respect zero commissioner override, and retain real scores',()=>{
 const [m]=normalizeMatchups(matchups);assert.equal(m.id,4);assert.equal(m.bye,false);assert.equal(m.teams.length,2);
 assert.equal(m.teams[0].score,0);assert.equal(m.teams[0].points,13.25);assert.equal(m.teams[1].score,17.5);
 assert.deepEqual(m.teams[0].benchIds,['3']);assert.deepEqual(m.teams[0].starterIds,['1','2',null]);
 assert.equal(normalizeMatchups([{...matchups[0],matchup_id:null}])[0].bye,true);
});
test('username connection resolves stable user ID and a validated season',async()=>{
 const f=fixtures();const adapter=createSleeperProvider({fetchImpl:f.fetchImpl});
 const result=await adapter.connectUser({username:'test_user',season:'2026'});
 assert.equal(result.user.id,'20001');assert.equal(result.leagues[0].id,'10001');assert.equal(result.season,'2026');
 assert.ok(f.calls.every(c=>c.options.method==='GET'&&c.options.credentials==='omit'&&c.options.redirect==='error'));
 assert.ok(f.calls.every(c=>new URL(c.url).origin==='https://api.sleeper.app'));
});
test('live snapshot maps owners, player metadata, and matchups without projections',async()=>{
 const f=fixtures();const adapter=createSleeperProvider({fetchImpl:f.fetchImpl});const s=await adapter.getLeagueSnapshot({leagueId:'10001'});
 assert.equal(s.week,9);assert.equal(s.league.name,'Test League');assert.equal(s.users[0].teamName,'Example Team');
 assert.equal(s.players['1'].name,'One Player');assert.equal(s.rosters[0].ownerId,s.users[0].id);
 assert.equal(s.matchups[0].teams[0].score,0);assert.equal(s.capabilities.projections,false);assert.equal(s.capabilities.submitLineup,false);
 assert.equal(Object.keys(s.players).length,6);assert.ok(Object.isFrozen(s));assert.ok(Object.isFrozen(s.players['1']));
});
test('concurrent snapshots single-flight the player endpoint and reuse it for a full day',async()=>{
 let clock=100000;const f=fixtures();const adapter=createSleeperProvider({fetchImpl:f.fetchImpl,now:()=>clock,cacheTtlMs:10});
 await Promise.all([adapter.getLeagueSnapshot({leagueId:'10001'}),adapter.getLeagueSnapshot({leagueId:'10001'})]);
 assert.equal(f.calls.filter(c=>c.url.endsWith('/players/nfl')).length,1);
 clock+=10000;await adapter.getLeagueSnapshot({leagueId:'10001'});
 assert.equal(f.calls.filter(c=>c.url.endsWith('/players/nfl')).length,1);
 clock+=86400001;await adapter.getPlayerMap();assert.equal(f.calls.filter(c=>c.url.endsWith('/players/nfl')).length,2);
});
test('historical league does not silently apply the current season week',async()=>{
 const f=fixtures({'/league/10001':{...league,season:'2025'}});const adapter=createSleeperProvider({fetchImpl:f.fetchImpl});
 const result=await adapter.getLeagueSnapshot({leagueId:'10001',includePlayers:false});
 assert.equal(result.week,null);assert.deepEqual(result.matchups,[]);assert.equal(result.warnings.length,1);
 assert.equal(f.calls.some(c=>c.url.includes('/matchups/')),false);assert.equal(f.calls.some(c=>c.url.endsWith('/players/nfl')),false);
});
test('unsafe identifiers and unsupported weeks are rejected before network activity',async()=>{
 const f=fixtures();const adapter=createSleeperProvider({fetchImpl:f.fetchImpl});
 await assert.rejects(adapter.connectUser({username:'../private'}),e=>e.code==='INVALID_INPUT'&&e.status===400);
 await assert.rejects(adapter.getLeagueSnapshot({leagueId:'https://evil.example/'}),e=>e.code==='INVALID_INPUT');
 await assert.rejects(adapter.getLeagueSnapshot({leagueId:'10001',week:0}),e=>e.code==='INVALID_INPUT');
 await assert.rejects(adapter.connectUser({username:'test_user',season:'2016'}),e=>e.code==='INVALID_INPUT');
 assert.equal(f.calls.length,0);
});
test('null, malformed JSON, invalid schema, and duplicate roster references fail explicitly',async()=>{
 const missing=createSleeperProvider({fetchImpl:async()=>new Response('null')});await assert.rejects(missing.getUser('unknown'),e=>e.code==='NOT_FOUND'&&e.status===404);
 const nonJson=createSleeperProvider({fetchImpl:async()=>new Response('<html>error</html>')});await assert.rejects(nonJson.getState(),e=>e.code==='INVALID_UPSTREAM_RESPONSE');
 const bad=createSleeperProvider({fetchImpl:async()=>new Response(JSON.stringify({season:2026}))});await assert.rejects(bad.getState(),e=>e.code==='INVALID_UPSTREAM_RESPONSE');
 assert.throws(()=>normalizeMatchups([matchups[0],matchups[0]]),e=>e.code==='INVALID_UPSTREAM_RESPONSE');
 const f=fixtures({'/league/10001/rosters':[rosters[0],rosters[0]]});await assert.rejects(createSleeperProvider({fetchImpl:f.fetchImpl}).getRosters('10001'),e=>e.code==='INVALID_UPSTREAM_RESPONSE');
});
test('rate limits and upstream HTTP errors provide safe retryable messages',async()=>{
 const limited=createSleeperProvider({fetchImpl:async()=>new Response('sensitive upstream text',{status:429,headers:{'retry-after':'60'}})});
 await assert.rejects(limited.getState(),e=>e instanceof SleeperError&&e.code==='RATE_LIMITED'&&e.status===429&&e.retryAfter===60&&!e.message.includes('sensitive'));
 const bad=createSleeperProvider({fetchImpl:async()=>new Response('details',{status:503})});await assert.rejects(bad.getState(),e=>e.code==='UPSTREAM_UNAVAILABLE'&&e.status===502);
});
test('hung upstream requests are bounded even when a transport ignores abort',async()=>{
 const adapter=createSleeperProvider({fetchImpl:()=>new Promise(()=>{}),timeoutMs:15});
 await assert.rejects(adapter.getState(),e=>e.code==='UPSTREAM_TIMEOUT'&&e.status===504);
});
test('player metadata download rejects declared excessive response size',async()=>{
 const adapter=createSleeperProvider({fetchImpl:async()=>new Response('{}',{headers:{'content-length':String(21*1024*1024)}})});
 await assert.rejects(adapter.getPlayerMap(),e=>e.code==='RESPONSE_TOO_LARGE');
});
test('failed player-map responses cool down rather than being downloaded per request',async()=>{
 let clock=100000,calls=0;
 const adapter=createSleeperProvider({now:()=>clock,fetchImpl:async()=>{calls++;return new Response('not JSON');}});
 await assert.rejects(adapter.getPlayerMap());await assert.rejects(adapter.getPlayerMap());assert.equal(calls,1);
 clock+=300001;await assert.rejects(adapter.getPlayerMap());assert.equal(calls,2);
});
test('regular response cache is bounded and evicts the least recently used key',async()=>{
 let calls=0;const adapter=createSleeperProvider({maxCacheEntries:2,fetchImpl:async()=>{calls++;return new Response(JSON.stringify(users[0]));}});
 await adapter.getUser('alpha');await adapter.getUser('beta');await adapter.getUser('alpha');assert.equal(calls,2);
 await adapter.getUser('gamma');await adapter.getUser('beta');assert.equal(calls,4);
});

test('league results include completed zero, tied and bye scores but exclude the current week and account fields',async()=>{
 const tied=matchups.map(row=>({...row,points:10.25,custom_points:null,players_points:{secret:99}}));
 const byes=matchups.map(row=>({...row,matchup_id:null}));
 const f=fixtures({'/state/nfl':{...state,week:4},'/league/10001/users':[{...users[0],email:'private@example.invalid'}],
  '/league/10001/matchups/1':matchups,'/league/10001/matchups/2':tied,'/league/10001/matchups/3':byes});
 const result=await createSleeperProvider({fetchImpl:f.fetchImpl}).getLeagueResults({leagueId:'10001'});
 assert.equal(result.currentWeek,4);assert.equal(result.completedThroughWeek,3);assert.deepEqual(result.weeks.map(row=>row.week),[1,2,3]);
 assert.equal(result.weeks[0].matchups[0].teams[0].score,0);
 assert.equal(result.weeks[0].matchups[0].final,true);
 assert.deepEqual(result.weeks[1].matchups[0].teams.map(row=>row.score),[10.25,10.25]);
 assert(result.weeks[2].matchups.every(matchup=>matchup.bye));
 assert.equal(result.teams[0].name,'Example Team');assert.equal(result.teams[0].pointsFor,850.07);
 assert.deepEqual(result.teams[0].userIds,['20001']);
 assert.deepEqual(result.teams[0].record,{wins:4,losses:3,ties:1});assert(Object.isFrozen(result.weeks[0].matchups));
 const serialized=JSON.stringify(result);assert(!serialized.includes('private@example.invalid'));assert(!serialized.includes('ownerId'));assert(!serialized.includes('playerPoints'));assert(!serialized.includes('secret'));
 assert(!f.calls.some(call=>call.url.endsWith('/players/nfl')||call.url.endsWith('/matchups/4')));
});

test('league results do not invent completed history for unknown historical or pre-draft leagues',async()=>{
 for(const leagueOverride of [{season:'2025'},{status:'pre_draft'}]){
  const f=fixtures({'/league/10001':{...league,...leagueOverride}});
  const result=await createSleeperProvider({fetchImpl:f.fetchImpl}).getLeagueResults({leagueId:'10001'});
  assert.deepEqual(result.weeks,[]);assert.equal(result.completedThroughWeek,leagueOverride.status==='pre_draft'?0:null);
  assert(!f.calls.some(call=>call.url.includes('/matchups/')));
 }
 const f=fixtures({'/league/10001':{...league,season:'2025',status:'complete',settings:{leg:99}}});
 const result=await createSleeperProvider({fetchImpl:f.fetchImpl}).getLeagueResults({leagueId:'10001'});
 assert.equal(result.completedThroughWeek,null);assert(result.warnings.length);
});

test('completed league history is bounded to eighteen weeks and shares a three-request history limit',async()=>{
 let active=0,maximum=0,historyCalls=0;
 const fetchImpl=async url=>{
  const path=new URL(url).pathname.replace('/v1','');
  const leagueId=path.split('/')[2];let body;
  if(path==='/state/nfl')body=state;
  else if(/^\/league\/\d+$/.test(path))body={...league,league_id:leagueId,season:'2025',status:'complete',settings:{leg:20}};
  else if(path.endsWith('/users'))body=users;
  else if(path.endsWith('/rosters'))body=rosters;
  else if(path.includes('/matchups/')){
   const selectedWeek=Number(path.split('/').at(-1));assert(selectedWeek<=18);historyCalls++;active++;maximum=Math.max(maximum,active);
   await new Promise(resolve=>setTimeout(resolve,2));active--;body=matchups;
  }
  return new Response(JSON.stringify(body),{headers:{'content-type':'application/json'}});
 };
 const adapter=createSleeperProvider({fetchImpl});
 const results=await Promise.all(['10001','10002'].map(leagueId=>adapter.getLeagueResults({leagueId})));
 assert(results.every(result=>result.completedThroughWeek===18&&result.weeks.length===18&&result.currentWeek===null));
 assert.equal(historyCalls,36);assert(maximum<=3);
});

test('transaction activity preserves free-agent, waiver and trade facts without creator or private metadata',async()=>{
 const tx=[
  {transaction_id:'30001',type:'trade',status:'complete',status_updated:10,roster_ids:[1,2],adds:{'1':2},drops:{'1':1},creator:'private-creator',metadata:{email:'private@example.invalid'},draft_picks:[{season:'2027',round:2,previous_owner_id:1,owner_id:2}],waiver_budget:[{sender:2,receiver:1,amount:5}]},
  {transaction_id:'30002',type:'free_agent',status:'complete',status_updated:20,roster_ids:[1,1,-1],adds:{'2':1,'invalid&player':2,'3':0},drops:{'4':1}},
  {transaction_id:'30003',type:'waiver',status:'failed',status_updated:30,roster_ids:[2],adds:null,drops:null},
  {transaction_id:'30003',type:'waiver',status:'complete',status_updated:40},
  {transaction_id:'unsafe&tx',type:'trade',status:'complete'},
 ];
 assert.throws(()=>normalizeTransactions(null),error=>error.code==='INVALID_UPSTREAM_RESPONSE');
 const f=fixtures({'/league/10001/transactions/9':tx}),adapter=createSleeperProvider({fetchImpl:f.fetchImpl});
 const result=await adapter.getLeagueTransactions('10001',9),legacy=await adapter.getTradeActivity('10001',9);
 assert.deepEqual(result.transactions.map(row=>[row.id,row.type,row.status]),[['30003','waiver','complete'],['30002','free_agent','complete'],['30001','trade','complete']]);
 assert.equal(result.transactions[0].updated,40);
 assert.deepEqual(result.transactions[1].teams,[1]);assert.deepEqual(result.transactions[1].adds,{'2':1});
 assert.deepEqual(result.players['1'],{id:'1',name:'One Player',position:'QB',team:'BUF'});
 assert.deepEqual(legacy.players,{'1':'One Player'});assert.equal(legacy.trades.length,1);assert.equal(legacy.trades[0].type,undefined);
 assert.deepEqual(legacy.trades[0].picks,[{season:'2027',round:2,from:1,to:2}]);
 assert.deepEqual(legacy.trades[0].budget,[{amount:5,from:2,to:1}]);
 const serialized=JSON.stringify(result);assert(!serialized.includes('private-creator'));assert(!serialized.includes('private@example.invalid'));
 assert.equal(f.calls.filter(call=>call.url.includes('/transactions/')).length,1);assert.equal(f.calls.filter(call=>call.url.endsWith('/players/nfl')).length,1);
 await assert.rejects(adapter.getLeagueTransactions('../private',9),error=>error.code==='INVALID_INPUT');
 await assert.rejects(adapter.getLeagueTransactions('10001',0),error=>error.code==='INVALID_INPUT');
});

test('legacy trade-only activity does not download player metadata for unrelated free-agent moves',async()=>{
 const f=fixtures({'/league/10001/transactions/9':[{transaction_id:'30001',type:'free_agent',status:'complete',adds:{'1':1}}]});
 assert.deepEqual(await createSleeperProvider({fetchImpl:f.fetchImpl}).getTradeActivity('10001',9),{trades:[],players:{}});
 assert(!f.calls.some(call=>call.url.endsWith('/players/nfl')));
});
