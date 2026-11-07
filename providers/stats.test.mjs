import test from 'node:test';
import assert from 'node:assert/strict';
import {parseStats,createStatsProvider} from './stats.mjs';
import {selectPlayerList,rosterOwners,hostPlayersLink} from '../player-lists.js';
import {buildOwnership} from '../lineup-advice.js';
const html=(year='2026')=>'window.FP.reportConfig = '+JSON.stringify({type:'stats',title:'Quarterbacks',subtitle:year+' NFL Player Statistics',privateKey:'discard',table:{fields:[{key:'rank',label:'RK'},{key:'player',label:'Player'},{key:'pass_tds',label:'TD'},{key:'fpts',label:'FPTS',decimals:1},{key:'rost',label:'ROST'}],rows:[{id:1,player:{id:1,name:'One QB',team:'BUF'},pass_tds:0,fpts:12.4,rost:99.7,privateField:'discard'},{player:{name:'Two QB'},fpts:null}]}})+';';
test('statistics preserve zero and missing values while excluding unrelated report material',()=>{
  const data=parseStats(html(),'QB');assert.equal(data.year,'2026');assert.equal(data.rows[0].stats.pass_tds,0);assert.equal(data.rows[1].stats.fpts,null);assert.equal(data.rows[0].id,'1');assert.equal(data.fields[1].decimals,1);assert(!JSON.stringify(data).includes('discard'));assert.throws(()=>parseStats(html().replace('"stats"','"other"'),'QB'),/Unexpected/);
});
test('statistics requests validate input, share reads, and reject a different season',async()=>{
  const calls=[];const provider=createStatsProvider(async(url,options)=>{calls.push([url,options]);return new Response(html(),{headers:{'content-type':'text/html'}});});
  assert.equal(await provider('QB','2026','unknown'),null);assert.equal(await provider('../QB','2026','PPR'),null);assert.equal(calls.length,0);
  await Promise.all([provider('QB','2026','PPR'),provider('QB','2026','PPR')]);assert.equal(calls.length,1);assert.equal(calls[0][1].redirect,'error');assert.equal(calls[0][1].headers.cookie,undefined);assert.equal(new URL(calls[0][0]).searchParams.get('year'),'2026');
  await assert.rejects(provider('QB','2025','PPR'),/season/);
});
const snapshot={users:[{id:'9',teamName:'My Club'},{id:'2',teamName:'Their Club'}],players:{a:{name:'My QB',position:'QB'},b:{name:'Their QB',position:'QB'},c:{name:'Reserve RB',position:'RB'},d:{name:'Taxi WR',position:'WR'}},rosters:[{id:9,ownerId:'9',coOwnerIds:[],playerIds:['a'],reserveIds:['c'],taxiIds:['d']},{id:2,ownerId:'2',coOwnerIds:[],playerIds:['b'],reserveIds:[],taxiIds:[]}]};
test('available and taken lists separate opponents, own players and unknown roster identities',()=>{
  const players=[{name:'Their QB',position:'QB',rank:1},{name:'My QB',position:'QB',rank:2},{name:'Free QB',position:'QB',rank:3},{name:'Reserve RB',position:'RB',rank:4},{name:'Taxi WR',position:'WR',rank:5}];
  const ownership=buildOwnership(snapshot,'9');
  assert.deepEqual(selectPlayerList(players,{type:'available',ownership}).map(p=>p.name),['Free QB']);
  assert.deepEqual(selectPlayerList(players,{type:'taken',ownership}).map(p=>p.name),['Their QB']);
  assert.deepEqual(selectPlayerList(players,{type:'available',showMine:true,position:'QB',ownership}).map(p=>p.name),['My QB','Free QB']);
  const incomplete=structuredClone(snapshot);incomplete.rosters[0].playerIds.push('missing');
  assert.deepEqual(selectPlayerList(players,{type:'available',ownership:buildOwnership(incomplete,'9')}),[]);
  const owners=rosterOwners(snapshot);assert.equal(owners.get('QB:their qb').id,'b');assert.equal(owners.get('RB:reserve rb').name,'My Club');assert.equal(owners.get('WR:taxi wr').id,'d');
});
test('host actions only construct league navigation from validated identifiers',()=>{
  assert.equal(hostPlayersLink({provider:'espn',leagueId:'9'}),'https://fantasy.espn.com/football/players/add?leagueId=9');assert.equal(hostPlayersLink({provider:'espn',leagueId:'9&redirect=bad'}),null);assert.equal(hostPlayersLink({provider:'other',leagueId:'9'}),null);
});
test('weekly statistics validate the requested period and never substitute the full season',async()=>{
  const report=JSON.parse(html().match(/= (\{.*\});$/)[1]);report.filters=[{id:'range',primaryFilter:{selected:'week'},secondaryFilters:{week:{selected:'8'}}}];
  const weekly='window.FP.reportConfig = '+JSON.stringify(report)+';';const urls=[];
  const provider=createStatsProvider(async url=>{urls.push(url);return new Response(weekly,{headers:{'content-type':'text/html'}});});
  assert.equal(await provider('RB','2026','PPR',0),null);assert.equal(await provider('RB','2026','PPR','8'),null);assert.equal(urls.length,0);
  const data=await provider('RB','2026','PPR',8);assert.equal(data.week,8);assert.equal(new URL(urls[0]).searchParams.get('range'),'week');assert.equal(new URL(urls[0]).searchParams.get('week'),'8');
  await assert.rejects(provider('RB','2026','PPR',9),/week does not match/);
});
