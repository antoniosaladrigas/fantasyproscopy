import test from 'node:test';
import assert from 'node:assert/strict';
import{derivePostGame,postGameScores,recentPlayerMoves}from'./post-game-analysis.js';
const matchup=(id,a,b,pa,pb,extra={})=>({id,teams:[{rosterId:a,score:pa},{rosterId:b,score:pb}],...extra});
const teams=[{id:1,name:'One'},{id:2,name:'Two'},{id:3,name:'Three'},{id:4,name:'Four'}];
test('all-play includes ties and actual zero, excludes unknown/future scores and byes from head-to-head records',()=>{
 const result=derivePostGame({teams,completedThroughWeek:8,weeks:[{week:8,matchups:[matchup(1,1,2,0,10),{id:2,bye:true,teams:[{rosterId:3,score:10},{rosterId:4,score:null}]}]},{week:9,matchups:[matchup(1,1,2,100,0)]}]},{week:8});
 assert.deepEqual(result.allPlay.find(t=>t.id==='1').allPlay,{wins:0,losses:2,ties:0});
 assert.deepEqual(result.allPlay.find(t=>t.id==='2').allPlay,{wins:1,losses:0,ties:1});
 assert.equal(result.allPlay.find(t=>t.id==='2').allPlayRate,.75);assert.equal(result.actual.find(t=>t.id==='3').winRate,null);
 assert.equal(result.awards.find(a=>a.type==='low').points,0);assert.equal(result.scoreCount,3);
});
test('doubleheaders do not duplicate all-play scores and conflicting values are unavailable',()=>{
 assert.equal(postGameScores({matchups:[matchup(1,1,2,10,12),matchup(2,1,3,10,9)]}).size,3);
 assert.equal(postGameScores({matchups:[matchup(1,1,2,10,12),matchup(2,1,3,11,9)]}).has('1'),false);
});
test('multiweek actual records use only final aggregate winner and season host records stay separate',()=>{
 const data={teams:[{...teams[0],record:{wins:5,losses:2,ties:0}},teams[1]],completedThroughWeek:8,weeks:[{week:7,matchups:[matchup(1,1,2,20,5,{final:false,multiweek:true})]},{week:8,matchups:[matchup(1,1,2,0,10,{final:true,multiweek:true,winnerRosterId:1})]}]};
 const first=derivePostGame(data,{week:7});assert.equal(first.actual[0].winRate,null);
 const season=derivePostGame(data,{season:true});assert.deepEqual(season.actual.find(t=>t.id==='1').actual,{wins:1,losses:0,ties:0});assert.equal(season.actual.find(t=>t.id==='1').record.wins,5);assert(!season.awards.some(a=>a.type==='big-win'));
});
test('weekly luck awards compare actual wins against every scored team',()=>{
 const result=derivePostGame({teams,completedThroughWeek:8,weeks:[{week:8,matchups:[matchup(1,1,2,20,10),matchup(2,3,4,100,90)]}]},{week:8});
 assert.equal(result.awards.find(a=>a.type==='lucky').id,'1');assert.equal(result.awards.find(a=>a.type==='unlucky').id,'4');
 assert.equal(result.awards.find(a=>a.type==='big-win').margin,10);
});
test('weekly actual standings keep week and cumulative records separate and respect aggregate ties',()=>{
 const data={teams:[{...teams[0],record:{wins:1,losses:1,ties:0}},teams[1]],completedThroughWeek:8,weeks:[{week:7,matchups:[matchup(1,1,2,20,5)]},{week:8,matchups:[matchup(2,1,2,0,10)]}]};
 const earlier=derivePostGame(data,{week:7}).actual.find(t=>t.id==='1');assert.deepEqual(earlier.record,{wins:1,losses:0,ties:0});
 const latest=derivePostGame(data,{week:8}).actual.find(t=>t.id==='1');assert.deepEqual(latest.actual,{wins:0,losses:1,ties:0});assert.deepEqual(latest.record,{wins:1,losses:1,ties:0});
 data.weeks[1].matchups[0]={...data.weeks[1].matchups[0],outcome:'TIE',final:true,multiweek:true};
 const tied=derivePostGame(data,{week:8}).actual.find(t=>t.id==='1');assert.deepEqual(tied.actual,{wins:0,losses:0,ties:1});
});
test('recent player lists retain completed moves in chronological order and keep trades out of add/drop columns',()=>{
 const moves=recentPlayerMoves({players:{a:{name:'Alpha',position:'RB',team:'BUF'},b:{name:'Beta'}},transactions:[{id:'1',type:'waiver',status:'complete',updated:1,adds:{a:1},drops:{b:1}},{id:'2',type:'trade',status:'completed',updated:3,adds:{b:2},drops:{b:1}},{id:'3',type:'free_agent',status:'failed',updated:4,adds:{a:2}}]});
 assert.deepEqual(moves.added.map(p=>p.name),['Alpha']);assert.equal(moves.dropped[0].name,'Beta');assert.equal(moves.traded.length,1);assert.equal(moves.traded[0].rosterId,2);
});
