import test from 'node:test';
import assert from 'node:assert/strict';
import{commonStartPosition,resolveStartPlayers,startComparisonPath,startVotes,startWheelWinner}from'./start-comparison.js';
const players=[{id:1,name:'A',position:'RB',filename:'a-player.php'},{id:2,name:'B',position:'RB',filename:'b-long-name.php'},{id:3,name:'C',position:'WR',filename:'c-player.php'},{id:4,name:'D',position:'QB',filename:'d-player.php'}];
test('comparison position follows NFL flex, superflex, defense and incompatible-position rules',()=>{
  assert.equal(commonStartPosition(players.slice(0,2)),'RB');assert.equal(commonStartPosition(players.slice(0,3)),'FLEX');assert.equal(commonStartPosition(players),'Superflex');assert.equal(commonStartPosition([{position:'DL'},{position:'DB'}]),'IDP');assert.equal(commonStartPosition([{position:'QB'},{position:'K'}]),null);
});
test('pair URLs resolve names with hyphens and reject duplicate or unsafe players',()=>{
  const url=startComparisonPath(players.slice(0,2).toReversed(),'PPR');assert.equal(url,'/nfl/start/a-player-b-long-name.php?scoring=PPR');assert.deepEqual(resolveStartPlayers(url.split('?')[0],players).map(p=>p.id),[1,2]);assert.equal(resolveStartPlayers('/nfl/start/not-ranked-two-players.php',players),null);assert.equal(startComparisonPath([players[0],players[0]]),null);assert.equal(startComparisonPath([{...players[0],filename:'../a.php'},players[1]]),null);
  const multi=new URL(startComparisonPath(players),'https://local.test');assert.equal(multi.pathname,'/nfl/start/');assert.equal(multi.searchParams.get('players'),'1,2,3,4');
});
test('multi-player votes require all ranks and one distinct winner, rather than mixing pairwise percentages',()=>{
  const result=startVotes(players.slice(0,3),[{id:1,ranks:{1:1,2:2,3:3}},{id:2,ranks:{1:3,2:1,3:2}},{id:3,ranks:{1:1,2:1,3:2}},{id:4,ranks:{1:1,2:2}}]);
  assert.equal(result.total,2);assert.deepEqual(result.players.map(p=>[p.votes,p.percent]),[[1,50],[1,50],[0,0]]);assert.equal(startVotes(players,[]).players[0].percent,null);
});
test('random wheel maps all twelve sectors to the observed player order and rejects invalid inputs',()=>{
  for(const[count,pattern]of[[2,[0,1]],[3,[1,0,2]],[4,[2,1,0,3]]]){
    assert.equal(startWheelWinner(count,0),pattern[0]);
    for(let sector=0;sector<12;sector++){
      assert.equal(startWheelWinner(count,sector*30+1),pattern[sector%pattern.length]);
      assert.equal(startWheelWinner(count,(sector+1)*30),pattern[sector%pattern.length]);
    }
  }
  for(const[count,angle]of[[1,0],[5,30],[3,-1],[3,361],[3,0.5],[3,NaN]])assert.equal(startWheelWinner(count,angle),null);
});
