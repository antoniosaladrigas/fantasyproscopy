import test from 'node:test';
import assert from 'node:assert/strict';
import { initialAssignments, canSwap, swapAssignments } from './lineup.js';

const positions=['QB','RB','RB','WR','WR','TE','WR','K','DST','QB','RB','TE'];
const players=positions.map((position,i)=>[i<9?position:'BN',`Player ${i}`,'TEAM',position]);

test('a bench quarterback can replace the starter without losing any roster member',()=>{
 const original=initialAssignments(players),result=swapAssignments(original,0,9,players);
 assert.equal(result[0],9);assert.equal(result[9],0);
 assert.deepEqual([...result].sort((a,b)=>a-b),original);
 assert.deepEqual(original,initialAssignments(players));
});
test('ineligible swaps cannot put a running back in the quarterback slot',()=>{
 const lineup=initialAssignments(players);
 assert.equal(canSwap(lineup,0,10,players),false);
 assert.deepEqual(swapAssignments(lineup,0,10,players),lineup);
 assert.equal(canSwap(lineup,10,0,players),false);
});
test('FLEX accepts RB or TE, but a reciprocal swap must satisfy both slots',()=>{
 const lineup=initialAssignments(players);
 assert.equal(canSwap(lineup,6,10,players),true);
 assert.equal(canSwap(lineup,6,11,players),true);
 assert.equal(canSwap(lineup,0,6,players),false);
 assert.equal(canSwap(lineup,2,6,players),false);
});
test('same-slot, out-of-range, and non-integer moves leave the roster intact',()=>{
 const lineup=initialAssignments(players);
 for(const [from,to] of [[0,0],[-1,0],[0,99],[NaN,0],[0,1.5]]){
  assert.equal(canSwap(lineup,from,to,players),false);
  assert.deepEqual(swapAssignments(lineup,from,to,players),lineup);
 }
});
