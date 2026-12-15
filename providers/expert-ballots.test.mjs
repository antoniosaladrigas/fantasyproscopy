import test from 'node:test';
import assert from 'node:assert/strict';
import{createExpertBallotsProvider}from'./expert-ballots.mjs';
const baseline={year:2026,week:9,expertList:[{id:1,name:'Published One',path:'/nfl/rankings/one.php?type=ros',included:true},{id:2,name:'Published Two',path:'/nfl/rankings/two.php?type=ros',included:false},{id:3,name:'Unavailable',path:'/nfl/rankings/failed.php',included:true}]};
const report='<table><tr><td>1</td><td><a class="fp-id-100">First</a></td></tr><tr><td>2</td><td><a class="fp-id-200">Second</a></td></tr></table>';
test('expert comparisons validate the source route and selection before fetching expert pages',async()=>{
  let calls=0;const provider=createExpertBallotsProvider(async()=>baseline,async()=>{calls++;return new Response(report,{headers:{'content-type':'text/html'}});});
  assert.equal(await provider('/nba/rankings/overall.php'),null);assert.equal(await provider('/nfl/rankings/qb.php',[1,1]),null);assert.equal(await provider('/nfl/rankings/qb.php',[999]),null);assert.equal(calls,0);
  const [a,b]=await Promise.all([provider('/nfl/rankings/qb.php',[1]),provider('/nfl/rankings/qb.php',[1])]);assert.equal(calls,1);assert.deepEqual(a.experts[0].ranks,{'100':1,'200':2});assert.deepEqual(a,b);assert(!JSON.stringify(a).includes('/nfl/rankings/one.php'));
});
test('default experts follow published inclusion and failed public pages produce partial coverage',async()=>{
  const urls=[];const provider=createExpertBallotsProvider(async()=>baseline,async(url,options)=>{urls.push(url);assert.equal(options.redirect,'error');assert.equal(options.headers.cookie,undefined);return new Response(report,{status:url.includes('failed')?403:200,headers:{'content-type':'text/html'}});});
  const result=await provider('/nfl/rankings/ros-overall.php');assert.deepEqual(result.selected,[1,3]);assert.deepEqual(result.failed,[3]);assert.equal(result.experts.length,1);assert.equal(urls.length,2);
});
test('all-public comparisons share downloads and bound concurrency across simultaneous requests',async()=>{
  const data={year:2026,week:9,expertList:Array.from({length:10},(_,i)=>({id:i+1,name:'Expert '+i,path:'/nfl/rankings/expert-'+i+'.php',included:i<2}))};
  let active=0,maximum=0,calls=0;const provider=createExpertBallotsProvider(async()=>data,async()=>{calls++;active++;maximum=Math.max(maximum,active);await new Promise(resolve=>setTimeout(resolve,5));active--;return new Response(report,{headers:{'content-type':'text/html'}});});
  const [a,b]=await Promise.all([provider('/nfl/rankings/rb.php',undefined,{all:true}),provider('/nfl/rankings/rb.php',undefined,{all:true})]);
  assert.equal(a.experts.length,10);assert.equal(b.experts.length,10);assert.equal(calls,10);assert(maximum<=4);
});
