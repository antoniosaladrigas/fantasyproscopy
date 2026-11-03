import test from 'node:test';
import assert from 'node:assert/strict';
import { extractFeedItems,normalizeFeed,createPublicFeedProvider } from './public-feed.mjs';
const now=Date.parse('2026-11-03T14:00:00Z');
const article={id:'article1',type:'article',sport:'NFL',title:'Waiver wire {targets}',url:'https://www.fantasypros.com/example/?_cfk=hidden',author:{name:'Writer',image:'https://cdn.fantasypros.com/headshot.png'},published:'2026-11-03T13:00:00Z',subtitle:'Advice &amp; analysis',associated_players:[{id:1,name:'A Player'}],reactions:[{emoji:'👍',count:2}]};
const html=items=>`<script>var feed = ${JSON.stringify({_pagination:{next:'SECRET_NOT_EXPORTED'},items})};</script>`;
test('extracts only the public items from the JSON assignment',()=>{
 const source=html([article]);assert.deepEqual(extractFeedItems(source),[article]);
 assert.throws(()=>extractFeedItems('<script>var feed = {"broken":'),/Incomplete/);
});
test('drops excluded content, unsafe URLs, and pagination or access-token material',()=>{
 const out=normalizeFeed(extractFeedItems(html([article,{...article,id:'b',title:'DraftKings DFS lineup'},{...article,id:'c',url:'javascript:alert(1)'},{type:'product_promo'}])),now);
 assert.equal(out.length,1);assert.equal(out[0].href,'https://www.fantasypros.com/example/');assert.equal(out[0].summary,'Advice & analysis');
 assert.deepEqual(out[0].players,[{id:1,name:'A Player'}]);assert.equal(out[0].age,'1h');assert.equal(out[0].reactions[0].count,2);
 assert.doesNotMatch(JSON.stringify(out),/_cfk|SECRET_NOT_EXPORTED|javascript:/);
});
test('coalesces concurrent reads and never forwards untrusted query parameters',async()=>{
 const urls=[];const provider=createPublicFeedProvider({now:()=>now,fetcher:async url=>{urls.push(url);return new Response(html([article]),{headers:{'content-type':'text/html'}});}});
 const [a,b]=await Promise.all([provider({sport:'NFL',type:'news'}),provider({sport:'NFL',type:'news'})]);
 assert.deepEqual(a,b);assert.equal(urls.length,1);assert.equal(new URL(urls[0]).search,'');
 await provider({sport:'../../bad',type:'javascript:x'});assert.equal(urls.length,1);
});
test('does not treat a forbidden or non-HTML upstream response as a live feed',async()=>{
 const provider=createPublicFeedProvider({fetcher:async()=>new Response('Forbidden',{status:403})});
 await assert.rejects(provider(),/unavailable/);
});
