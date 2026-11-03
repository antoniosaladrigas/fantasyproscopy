import test from 'node:test';
import assert from 'node:assert/strict';
import { filterFeed,filterTools } from './community.js';
import { toolCatalog } from './tool-catalog.js';
const posts=[
 {id:'article',sport:'NFL',type:'Articles',order:0,minutes:70,players:[{name:'Ja’Marr Chase'}]},
 {id:'poll',sport:'NFL',type:'Polls',order:1,minutes:10,players:[{name:'Chase Brown'}]},
 {id:'baseball',sport:'MLB',type:'Articles',order:2,minutes:35,players:[]}
];
test('featured feed retains upstream order and Recent uses publication age',()=>{
 const state={sports:[],types:[],sort:'Featured'};
 assert.deepEqual(filterFeed(posts,state).map(p=>p.id),['article','poll','baseball']);
 assert.deepEqual(filterFeed(posts,{...state,sort:'Recent'}).map(p=>p.id),['poll','baseball','article']);
 assert.deepEqual(posts.map(p=>p.id),['article','poll','baseball']);
});
test('sport, content type, and a real roster-name filter intersect',()=>{
 const state={sports:['NFL'],types:['Articles','Polls'],sort:'Featured',playerKeys:new Set(['jamarrchase'])};
 assert.deepEqual(filterFeed(posts,state).map(p=>p.id),['article']);
 assert.deepEqual(filterFeed(posts,{...state,sports:['MLB']}),[]);
});
test('catalog search, categories, and favorites work on the observed inventory',()=>{
 const matches=filterTools(toolCatalog,'miami dolphins','Research');assert.equal(matches.length,1);assert.equal(matches[0].name,'Miami Dolphins Depth Chart');
 const favorite=toolCatalog.find(t=>t.name==='Start/Sit Assistant');assert.deepEqual(filterTools(toolCatalog,'','Favorites',[favorite.id]),[favorite]);
 assert.ok(toolCatalog.length>200);
});
test('catalog routes do not include observed DFS or betting services',()=>{
 for(const t of toolCatalog)assert.doesNotMatch(`${t.name} ${t.href} ${t.sourceHref}`,/\bdfs\b|daily-fantasy|draftkings|fanduel|bettingpros|polymarket|prizepicks/i);
});
