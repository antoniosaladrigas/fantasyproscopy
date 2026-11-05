import test from 'node:test';
import assert from 'node:assert/strict';
import {analyzeWaiverMove,expertAgreement,finiteValue,optimalLineup,mergeRosterPlayers} from './waiver-analysis.js';
const player=(id,position,points)=>({id,name:'Player '+id,position,points});
test('whole-lineup optimization respects overlapping flex slots and does not select a player twice',()=>{
  const players=[player('a','QB',30),player('b','QB',29),player('c','WR',25),player('d','RB',24),player('e','WR',0)];
  const result=optimalLineup(players,['FLEX','WR','SUPER_FLEX','QB'],p=>p.points);
  assert.equal(result.total,108);assert.equal(result.assignments[0].player.position,'RB');assert.equal(result.assignments[1].player.position,'WR');assert.equal(new Set(result.assignments.map(a=>a.player.id)).size,4);
  assert.deepEqual(result.bench.map(p=>p.id),['e']);
});
test('missing projections, unknown eligible bench players, and empty slots prevent fabricated totals',()=>{
  assert.equal(finiteValue(''),null);assert.equal(finiteValue(0),0);
  assert.equal(optimalLineup([player('a','QB',0)],['QB'],p=>p.points).total,0);
  assert.equal(optimalLineup([player('a','QB',-3)],['QB'],p=>p.points).total,-3);
  const unknown=optimalLineup([player('a','QB',20),player('b','QB',null)],['QB'],p=>p.points);
  assert.equal(unknown.total,null);assert.equal(unknown.unknown,1);
  const empty=optimalLineup([player('a','RB',15)],['QB','RB'],p=>p.points);assert.equal(empty.assignments[0].player,null);assert.equal(empty.total,null);
});
test('rest-of-season lineups minimize ranks while preserving a required quarterback',()=>{
  const result=optimalLineup([player('a','QB',5),player('b','WR',1),player('c','RB',2)],['SUPER_FLEX','QB'],p=>p.points,{lowerIsBetter:true});
  assert.equal(result.total,6);assert.equal(result.assignments[1].player.id,'a');
});
test('expert votes require both ranks, exclude ties from the percentage, and preserve actual zero support',()=>{
  const experts=[{id:1,ranks:{a:1,b:2}},{id:2,ranks:{a:3,b:1}},{id:3,ranks:{a:4,b:4}},{id:4,ranks:{a:8}},{id:5,ranks:{b:8}}];
  const result=expertAgreement({id:'a'},{id:'b'},experts);assert.equal(result.percent,50);assert.equal(result.count,2);assert.equal(result.votes.length,3);
  assert.equal(expertAgreement({id:'a'},{id:'b'},[experts[1]]).percent,0);assert.equal(expertAgreement({id:'a'},{id:'b'},[experts[3]]).percent,null);
});
const snapshot={week:9,league:{rosterPositions:['QB','RB','FLEX','BN']},users:[],players:{q:{name:'Own QB',position:'QB'},r:{name:'Own RB',position:'RB'},w:{name:'Own WR',position:'WR'},b:{name:'Bench RB',position:'RB'},i:{name:'Reserve RB',position:'RB'},t:{name:'Taxi QB',position:'QB'},o:{name:'Other RB',position:'RB'}},rosters:[{id:1,ownerId:'1',coOwnerIds:['co'],playerIds:['q','r','w','b','i','t'],starterIds:['q','r','w'],benchIds:['b'],reserveIds:['i'],taxiIds:['t']},{id:2,ownerId:'2',coOwnerIds:[],playerIds:['o'],reserveIds:[],taxiIds:[],benchIds:[]}]};
const ranks=[['Own QB','QB',1,1],['Own RB','RB',2,2],['Own WR','WR',3,3],['Bench RB','RB',4,4],['Reserve RB','RB',5,5],['Taxi QB','QB',6,6],['Available RB','RB',7,1],['Other RB','RB',8,8]].map(([name,position,id,rank])=>({id,name,position,rank,positionRank:position+rank}));
const weekly=ranks.map(p=>({...p,projectedPoints:p.name==='Available RB'?20:p.name==='Own QB'?15:p.name==='Own WR'?9:p.name==='Own RB'?10:5}));
test('a waiver move excludes reserve and taxi players from lineups and validates both roster sides',()=>{
  const roster=snapshot.rosters[0],own=mergeRosterPlayers(snapshot,roster,ranks,weekly),drop=own.find(p=>p.leagueId==='b'),add=ranks.find(p=>p.name==='Available RB');
  const result=analyzeWaiverMove(snapshot,roster,add,drop,ranks,weekly);
  assert.equal(result.beforeWeekly.total,34);assert.equal(result.afterWeekly.total,45);assert.equal(result.weeklyChange,11);
  assert(!result.beforeWeekly.assignments.some(a=>['Reserve RB','Taxi QB'].includes(a.player?.name)));
  assert.throws(()=>analyzeWaiverMove(snapshot,roster,ranks.find(p=>p.name==='Other RB'),drop,ranks,weekly),/confirmed availability/);
  assert.throws(()=>analyzeWaiverMove(snapshot,roster,add,{leagueId:'o'},ranks,weekly),/on this roster/);
  assert.throws(()=>analyzeWaiverMove(snapshot,roster,add,null,ranks,weekly),/no open active spot/);
  assert.equal(analyzeWaiverMove(snapshot,roster,add,own.find(p=>p.reserve),ranks,weekly).rosterSpaceWarning,true);
});
test('an open roster spot permits an add-only comparison and incomplete metadata prevents a numeric impact',()=>{
  const open=structuredClone(snapshot);open.rosters[0].playerIds=open.rosters[0].playerIds.filter(id=>id!=='b');open.rosters[0].benchIds=[];
  const add=ranks.find(p=>p.name==='Available RB');assert.equal(analyzeWaiverMove(open,open.rosters[0],add,null,ranks,weekly).weeklyChange,11);
  const incomplete=structuredClone(snapshot);delete incomplete.players.b;
  assert.throws(()=>analyzeWaiverMove(incomplete,incomplete.rosters[0],add,null,ranks,weekly),/confirmed availability/);
});
