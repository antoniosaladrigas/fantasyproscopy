import test from 'node:test';
import assert from 'node:assert/strict';
import { applyDraftOrder, assignDraftRoster, snakeSeat } from './draft.js';

test('snake draft reverses the seat order each round', () => {
  assert.deepEqual(Array.from({ length: 12 }, (_, index) => snakeSeat(index, 4)), [1,2,3,4,4,3,2,1,1,2,3,4]);
  assert.equal(snakeSeat(21, 12), 3);
});

test('mock import uses the roster slot and preserves manual setup for unsupported drafts', () => {
  const draft = {type:'snake', teams:10, rounds:13, order:{'20':5}, slots:{'4':1}};
  assert.deepEqual(applyDraftOrder(draft,{id:1,ownerId:'20'},'30',10), {seat:4,rounds:13,type:'snake',thirdRoundReversal:false});
  assert.deepEqual(applyDraftOrder({...draft,slots:{}},{id:1,ownerId:'20'},'30',10), {seat:5,rounds:13,type:'snake',thirdRoundReversal:false});
  assert.deepEqual(applyDraftOrder({...draft,thirdRoundReversal:true},{id:1,ownerId:'20'},'30',10), {seat:4,rounds:13,type:'snake',thirdRoundReversal:true});
});

test('third-round reversal repeats round two order before alternating again', () => {
  assert.deepEqual(Array.from({length:20}, (_, pick) => snakeSeat(pick,4,true)),
    [1,2,3,4,4,3,2,1,4,3,2,1,1,2,3,4,4,3,2,1]);
});

test('roster assignment moves a receiver from superflex so a second quarterback can fit', () => {
  const receiver = { position: 'WR' };
  const quarterback = { position: 'QB' };
  const secondQuarterback = { position: 'QB' };
  const assigned = assignDraftRoster([receiver, quarterback, secondQuarterback], ['QB','SUPER_FLEX','FLEX']);
  assert.equal(assigned.get(receiver), 'FLEX');
  assert.deepEqual(new Set([assigned.get(quarterback), assigned.get(secondQuarterback)]), new Set(['QB','SUPER_FLEX']));
});

test('a higher-ranked player keeps the starting slot when both players fit the bench', () => {
  const starter = { position: 'WR', rank: 3 };
  const bench = { position: 'WR', rank: 40 };
  const assigned = assignDraftRoster([starter, bench], ['WR', 'BN']);
  assert.equal(assigned.get(starter), 'WR');
  assert.equal(assigned.get(bench), 'BN');
});
