import test from 'node:test';
import assert from 'node:assert/strict';
import { createPlayingProvider, parsePlayingList, parsePlayingDetail, practiceReports } from './playing.mjs';
import { filterPlaying, playingSlug, isPlayingRoute } from '../playing.js';

const now=Date.UTC(2026,10,4);
const game={kick_off:'2026-11-08 18:00:00',opponent:'MIA',location:' at '};
const candidate=(id,changes={})=>({id,name:'Player '+id,position:'WR',teamId:'DET',fileName:'player-'+id+'.php',info:{short_name:'P. '+id,team_id:'DET'},
  playChance:'0.93979',injury:'rib',status:'Questionable',statusShort:'Q',rankEcr:id,practices:[{submitted:true,status:'Limit'}],...changes});
const listHtml=players=>'const data = {\n year: 2026,\n week: 9,\n injuredPlayers: '+JSON.stringify(players)+',\n allMatchups: '+JSON.stringify({DET:{9:game},GB:{9:{...game,kick_off:'2026-11-01 18:00:00'}}})+',\n user_uuid: "discard-me"\n};';

test('playing list follows source status overrides, flooring, reserve and past-game rules',()=>{
  const data=parsePlayingList(listHtml([candidate(1),candidate(2,{playChance:'1'}),candidate(3,{status:'Out',playChance:null}),
    candidate(4,{status:'IR',practices:[]}),candidate(5,{status:'IR'}),candidate(6,{playChance:null}),
    candidate(7,{teamId:'GB'}),candidate(8,{injuryStandardized:'NIR - Rest',playChance:'.5'}),candidate(9,{playChance:'1.5'})]),now);
  assert.deepEqual(data.players.map(p=>p.id),['1','2','3','5','8']);
  assert.equal(data.players[0].percentage,93);
  assert.equal(data.players[1].percentage,99);
  assert.equal(data.players[2].percentage,0);
  assert.equal(data.players[3].ir,true);
  assert.equal(data.players[4].probability,.99);
  assert.ok(!JSON.stringify(data).includes('discard-me'));
});

test('practice days follow Eastern kickoff day and preserve missing reports',()=>{
  const reports=practiceReports([{submitted:true,status:'DNP'},{submitted:true,status:'Full'},{submitted:false,status:null}],{kick_off:'2026-11-06 01:15:00'});
  assert.deepEqual(reports.map(r=>r.day),['Mon','Tue','Wed']);
  assert.deepEqual(reports.map(r=>r.status),['DNP','FP',null]);
  assert.equal(reports[2].submitted,false);
});

test('detail history retains bye weeks, current status and facts while dropping full story and internal URL',()=>{
  const raw={id:'12',info:{player_name:'Test Player',filename:'test-player.php',short_name:'T. Player',position_id:'WR',team_id:'DET'},team_id:'DET',ecr:{index:4,num_experts:13},matchup_rating:'1.3',matchups:{9:game,8:game,7:game,5:game},
    injury:{url:'https://partners-internal.invalid/discard-me',current_status:{player_status:'Questionable',player_injury:'Rib'},injuries:{9:{injury:'rib',probability:'.93979',practice_1:'Limit',player_status:'Questionable'},8:{injury:'ankle',played:true,practice_1:'DNP',practice_2:'Full'}}},
    team_practice_reports:{DET:{9:{practice_1_submitted:'1'},8:{practice_1_submitted:true,practice_2_submitted:true}}}};
  const html='const data = {\n year: 2026,\n week: 9,\n requestedPlayer: '+JSON.stringify(raw)+',\n playerNews: [{"title":"Headline","text":"discard-me","impact":"discard-me"}],\n adjacentPlayers: []\n};';
  const data=parsePlayingDetail(html);
  assert.equal(data.player.percentage,93);assert.equal(data.player.positionRank,5);assert.equal(data.stars,1);
  assert.equal(data.history[0].status,'QUESTIONABLE');assert.equal(data.history[1].status,'ACTIVE');
  assert.equal(data.history.find(r=>r.week===6).bye,true);assert.equal(data.history[1].practices[1].status,'FP');
  assert.deepEqual(data.history.find(r=>r.week===7).practices,[]);
  assert.deepEqual(data.headlines,[{title:'Headline',publishedAt:null}]);assert.ok(!JSON.stringify(data).includes('discard-me'));
});

test('availability filters intersect position, chance and real roster membership',()=>{
  const players=parsePlayingList(listHtml([candidate(1),candidate(2,{position:'RB',playChance:'.25'}),candidate(3,{playChance:'.75'})]),now).players;
  const options={position:'WR',maximum:.75,mine:true,isMine:p=>p.id==='3'};
  assert.deepEqual(filterPlaying(players,options).map(p=>p.id),['3']);
  assert.deepEqual(filterPlaying(players,{direction:1}).map(p=>p.id),['2','3','1']);
  assert.equal(playingSlug('/nfl/myplaybook/are-they-playing/test-player'),'test-player');
  assert.equal(isPlayingRoute('/nfl/myplaybook/are-they-playing'),true);
  assert.equal(isPlayingRoute('/nfl/myplaybook/are-they-playing/../../anything'),false);
});

test('player autocomplete returns safe NFL report destinations and discards search internals',async()=>{
  const calls=[];
  const provider=createPlayingProvider(async(url,options)=>{calls.push([url,options]);return new Response(JSON.stringify({results:[
    {sport:'NFL',name:'Christian Watson',player_id:23886,eligibility:'WR',team:'GB',link:'/nfl/players/christian-watson.php',suggest:{private:'discard-me'}},
    {sport:'NFL',name:'Unsafe',eligibility:'WR',link:'https://example.com/private'},
    {sport:'NBA',name:'Other sport',eligibility:'WR',link:'/nfl/players/other.php'}]}),{headers:{'content-type':'application/json'}});});
  const data=await provider.search('Watson');
  assert.equal(data.players.length,1);assert.equal(data.players[0].slug,'christian-watson');
  assert.ok(!JSON.stringify(data).includes('discard-me'));
  assert.equal(new URL(calls[0][0]).hostname,'api.fantasypros.com');
  assert.equal(new URL(calls[0][0]).searchParams.get('index'),'nfl_players');
  assert.equal(await provider.search('a'),null);assert.equal(await provider.search('../private?token=1'),null);assert.equal(calls.length,1);
});

test('availability provider validates detail paths and shares unauthenticated reads',async()=>{
  const calls=[];const provider=createPlayingProvider(async(url,options)=>{calls.push([url,options]);return new Response(listHtml([candidate(1)]),{headers:{'content-type':'text/html'}});});
  const [a,b]=await Promise.all([provider.list(),provider.list()]);assert.equal(a.year,2026);assert.equal(b.week,9);assert.equal(calls.length,1);
  assert.equal(await provider.detail('../private'),null);assert.equal(calls.length,1);
  assert.ok(!calls[0][1].headers.cookie&&!calls[0][1].headers.authorization);
});
