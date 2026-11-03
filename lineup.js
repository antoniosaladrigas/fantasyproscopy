// Public player/expert metadata observed in the source UI on November 3, 2026.
const playerIds = [23084,25324,22726,19788,19211,22955,23886,26341,8310,19246,25989,22982,24346,18239,25984,27016,25298];
const experts = [
 ['Pat Fitzmaurice','FantasyPros','Fitz_FF',52,47,'11/03','https://cdn.fantasypros.com/wp-content/uploads/fitz_avatar.png'],
 ['C.H. Herms','FTN','CH_Herms',127,84,'11/03'],
 ['Dalton Del Don','The Deep Shot','daltondeldon',17,53,'11/03'],
 ['Marc Shannep','Fantasy Knockout','FantasyKnockout',48,5,'11/02'],
 ['Elisha Twerski','USA Today','ElishaTwerski',37,36,'11/02'],
 ['Andy Behrens','The Deep Shot','andybehrens',71,170,'11/02'],
 ['Joel Smyth','Yahoo! Sports','fantasysmyth',72,null,'11/02'],
 ['Hayden Winks','Yahoo! Sports','HaydenWinks',22,null,'11/02'],
 ['Aaron St Denis','Fantasy Sports Advice Network','FFMadScientist',41,158,'11/02'],
 ['Matt De Lima','The Big Lead','mattkdelima',46,32,'11/02']
];
const esc = value => String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const slotTypes = ['QB','RB','RB','WR','WR','TE','FLX','K','DST'];
export const initialAssignments = players => players.map((_,i)=>i);
function eligible(position,slot) { return slot==='BN'||position===slot||(slot==='FLX'&&['RB','WR','TE'].includes(position)); }
export function canSwap(assignments,from,to,players) {
 if(from===to||!Number.isInteger(from)||!Number.isInteger(to)||from<0||to<0||from>=assignments.length||to>=assignments.length)return false;
 return eligible(players[assignments[from]][3],slotTypes[to]||'BN') && eligible(players[assignments[to]][3],slotTypes[from]||'BN');
}
export function swapAssignments(assignments,from,to,players) {
 if(!canSwap(assignments,from,to,players)) return [...assignments];
 const result=[...assignments];[result[from],result[to]]=[result[to],result[from]];return result;
}
let selectedExperts = experts.map((_,i)=>i);
try { const saved=JSON.parse(sessionStorage.getItem('fp-active-experts')||localStorage.getItem('fp-expert-selection'));if(Array.isArray(saved)&&saved.length&&saved.every(n=>Number.isInteger(n)&&n>=0&&n<experts.length))selectedExperts=saved; }catch{}
let assignments, players, edit=false, moving=null;
export function renderStartSit(roster) {
 players=roster;assignments=initialAssignments(players);edit=false;moving=null;
 return `<div class="page lineup-page"><header class="page-header"><div><h1>Optimal Lineup</h1><p>Based on a poll of <strong>10 experts</strong></p></div><div class="toolbar"><label class="toggle switch"><input type="checkbox" id="edit-lineup" aria-label="Toggle the ability to edit your lineup directly."><span aria-hidden="true"></span> Edit Lineup</label><label class="toggle switch"><input type="checkbox" id="multi-league" aria-label="toggle multi-league mode"><span aria-hidden="true"></span> Multi-League Mode</label><button class="outlined" data-action="experts">♧ &nbsp; Pick Experts</button></div></header><div id="lineup-tables" class="lineup-columns">${tables()}</div><p id="lineup-announcement" class="sr-only" role="status" aria-live="polite"></p></div>`;
}
function playerRow(slot) {
 const index=assignments[slot],p=players[index];const [,name,team,pos,bye,vote,opponent,time,rating]=p;
 const displayName=name==='Rhamondre Stevenson'?'R. Stevenson':name;
 const shortName=name==='Washington'?'Washington':name[0]+'. '+name.split(' ').slice(1).join(' ');
 const position=slotTypes[slot]||'BN';
 const moveButton=edit?(moving===null||moving===slot?`<button class="move-button ${moving===slot?'moving':''}" data-move="${slot}" aria-label="Move ${esc(name)}">Move</button>`:canSwap(assignments,moving,slot,players)?`<button class="move-button here" data-swap="${slot}" aria-label="Move player here, swap with ${esc(name)}">Here</button>`:''):'';
 return `<tr class="position-${(position==='FLX'?'flx':pos).toLowerCase()} ${moving===slot?'moving-row':''}"><td class="slot-cell">${position}</td><td><div class="player"><img class="player-headshot" src="https://images.fantasypros.com/images/players/nfl/${playerIds[index]}/headshot/70x70.png" alt="${esc(name)}" width="30" height="30"><span><a href="/nfl/players/${name==='Washington'?'washington-defense':name==='Ollie Gordon II'?'ollie-gordon':name.toLowerCase().replace(/[’']/g,'').replaceAll(' ','-')}.php"><span class="full-player-name">${esc(displayName)}</span><span class="short-player-name">${esc(shortName)}</span></a><small>${team} - ${pos} ${bye}</small></span></div></td>${edit?`<td class="move-cell">${moveButton}</td>`:''}<td class="expert-vote ${vote>=90?'high':''}">${vote===null?'–':`${vote}<small> %</small>`}</td><td class="matchup-cell">${opponent}<small>${time}</small></td><td class="star-cell"><span class="stars" role="img" aria-label="${rating} out of 5 stars">${'★'.repeat(rating)}<span class="unfilled">${'★'.repeat(5-rating)}</span></span></td></tr>`;
}
function table(title,slots,bench=false){return `<section class="lineup-table-section"><h2>${title}</h2><div class="table-panel ${bench?'bench-panel':''}"><table aria-label="${title}"><thead><tr><th scope="col">POS</th><th scope="col">PLAYERS</th>${edit?'<th scope="col">EDIT</th>':''}<th scope="col">EXPERT %</th><th scope="col">WEEK 9</th><th scope="col">MATCHUP</th></tr></thead><tbody>${slots.map(playerRow).join('')}</tbody></table></div></section>`;}
function summary(){
 const changes=assignments.flatMap((player,slot)=>slot<9&&player!==slot?[`Start ${esc(players[player][1])} at ${slotTypes[slot]}`]:[]);
 const changed=assignments.some((p,i)=>p!==i);
 return `<section class="lineup-summary"><header><h2>Summary<small>${changes.length||4} moves</small></h2><a href="/nfl/myplaybook/my-team.php">View Current Lineup</a></header><ul>${(changes.length?changes:['Bench Jordan Love','Start Rhamondre Stevenson at RB','Start Caleb Williams at QB','Bench Ollie Gordon II']).map(line=>`<li><span aria-hidden="true">●</span> ${line}</li>`).join('')}</ul><div class="summary-actions"><button class="primary" disabled title="Connect a league to submit your lineup">Submit Lineup</button><button data-reset-lineup ${changed?'':'disabled'}>Reset to optimal lineup</button></div></section>`;
}
function tables(){return `<div>${table('Start these players',assignments.slice(0,9).map((_,i)=>i))}</div><div>${table('Bench these players',assignments.slice(9).map((_,i)=>i+9),true)}${summary()}</div>`;}
function refreshTables(message){document.querySelector('#lineup-tables').innerHTML=tables();if(message)document.querySelector('#lineup-announcement').textContent=message;}
export function bindStartSit(showDialog) {
 document.querySelector('#edit-lineup').addEventListener('change',e=>{edit=e.target.checked;moving=null;refreshTables(edit?'Lineup editing enabled.':'Lineup editing disabled.');});
 document.querySelector('#multi-league').addEventListener('change',e=>{
  if(e.target.checked)showDialog('Multi-League Mode','<p>Fantasy League</p><p>My Team</p><a class="side-link" href="/nfl/myplaybook/multi-league.php">Multi-League Assistant →</a>');
 });
 document.querySelector('#lineup-tables').addEventListener('click',e=>{
  const move=e.target.closest('[data-move]'),swap=e.target.closest('[data-swap]');
  if(move){const slot=Number(move.dataset.move);moving=moving===slot?null:slot;refreshTables(moving===null?'Move canceled.':`Choose where to move ${players[assignments[slot]][1]}.`);document.querySelector(`[data-move="${slot}"]`)?.focus();}
  if(swap&&moving!==null){const to=Number(swap.dataset.swap),name=players[assignments[moving]][1];assignments=swapAssignments(assignments,moving,to,players);moving=null;refreshTables(`${name} moved. Your lineup has not been submitted.`);document.querySelector(`[data-move="${to}"]`)?.focus();}
  if(e.target.closest('[data-reset-lineup]')){assignments=initialAssignments(players);moving=null;refreshTables('Optimal lineup restored.');}
 });
}
export function openExpertPicker(showDialog) {
 let draft=new Set(selectedExperts),search='',recency='All',preset='Latest ECR',sortColumn=5,sortDirection=-1;
 const content=`<div class="expert-toolbar"><label>Experts<select id="expert-preset"><option>Latest ECR</option><optgroup label="2026 In-Season Accuracy"><option>2026 Top 10 Overall</option><option>2026 Top 20 Overall</option></optgroup><optgroup label="2025 Draft Accuracy"><option>2025 Top 10 Overall</option><option>2025 Top 20 Overall</option></optgroup><optgroup label="Sites"><option>The Deep Shot</option><option>Yahoo! Sports</option></optgroup></select></label><label>Recency<select id="expert-recency"><option>All</option><option>Last 24 hours</option><option>Last 3 days</option></select></label><button id="save-experts" class="primary">♧ &nbsp; Save My Experts</button><label class="expert-search-label"><span class="sr-only">Search for experts</span><input id="expert-search" type="search" placeholder="⌕ &nbsp; Search" aria-label="Search for experts"></label></div><div class="expert-table-scroll"><table class="expert-table" aria-label="Experts"><thead><tr><th><input type="checkbox" id="all-experts" aria-label="Select all experts"></th><th><button data-sort="0">Experts</button></th><th><button data-sort="2">Twitter</button></th><th><button data-sort="3">2026<br>In-Season</button></th><th><button data-sort="4">2025<br>Draft</button></th><th>Rankings</th><th><button data-sort="5">Last<br>Updated ⌄</button></th></tr></thead><tbody id="expert-rows"></tbody></table></div><footer class="expert-footer"><span id="expert-count" role="status"></span><button data-action="close-dialog">Cancel</button><button id="apply-experts" class="primary">Apply</button></footer>`;
 showDialog('Pick Experts',content);const dialog=document.querySelector('.dialog');dialog.classList.add('expert-dialog');
 function visibleIndices(){return experts.map((_,i)=>i).filter(i=>{
  const p=experts[i];return `${p[0]} ${p[1]} ${p[2]}`.toLowerCase().includes(search.toLowerCase())&&(recency!=='Last 24 hours'||p[5]==='11/03')&&(!['The Deep Shot','Yahoo! Sports'].includes(preset)||p[1]===preset);
 }).sort((a,b)=>{const x=experts[a][sortColumn],y=experts[b][sortColumn];return (x===null?1:y===null?-1:typeof x==='number'?x-y:String(x).localeCompare(String(y)))*sortDirection;});}
 function draw(){
  const rows=visibleIndices();document.querySelector('#expert-rows').innerHTML=rows.map(i=>{const [name,site,twitter,inSeason,draftRank,date,image]=experts[i];return `<tr><td><input type="checkbox" data-expert="${i}" aria-label="Checkbox for ${esc(name)}" ${draft.has(i)?'checked':''}></td><td><div class="expert-person">${image?`<img src="${image}" alt="Image of ${esc(name)}" width="24" height="24">`:'<span class="expert-avatar" aria-hidden="true">●</span>'}<span>${esc(name)}<small>${esc(site)}</small></span></div></td><td><a href="https://twitter.com/${twitter}" target="_blank" rel="noreferrer">@${twitter}</a></td><td>#${inSeason}</td><td>${draftRank===null?'–':'#'+draftRank}</td><td><a href="/nfl/rankings/${name.toLowerCase().replaceAll(' ','-')}.php">View</a></td><td>${date}</td></tr>`;}).join('')||'<tr><td colspan="7" class="empty">No experts found.</td></tr>';
  const all=document.querySelector('#all-experts');all.checked=rows.length>0&&rows.every(i=>draft.has(i));all.indeterminate=rows.some(i=>draft.has(i))&&!all.checked;
  document.querySelector('#expert-count').textContent=`${draft.size} experts selected`;document.querySelector('#apply-experts').disabled=draft.size===0;
 }
 dialog.addEventListener('change',e=>{
  if(e.target.matches('[data-expert]')){const i=Number(e.target.dataset.expert);e.target.checked?draft.add(i):draft.delete(i);draw();document.querySelector(`[data-expert="${i}"]`)?.focus();}
  if(e.target.id==='all-experts'){visibleIndices().forEach(i=>e.target.checked?draft.add(i):draft.delete(i));draw();}
  if(e.target.id==='expert-recency'){recency=e.target.value;draw();}
  if(e.target.id==='expert-preset'){preset=e.target.value;draw();}
 });
 dialog.addEventListener('click',e=>{
  const sort=e.target.closest('[data-sort]');if(sort){const column=Number(sort.dataset.sort);sortDirection=column===sortColumn?-sortDirection:1;sortColumn=column;draw();}
  if(e.target.closest('#apply-experts')){selectedExperts=[...draft];try{sessionStorage.setItem('fp-active-experts',JSON.stringify(selectedExperts));}catch{}dialog.querySelector('[data-action="close-dialog"]').click();}
  if(e.target.closest('#save-experts')){if(!draft.size)return;try{localStorage.setItem('fp-expert-selection',JSON.stringify([...draft]));document.querySelector('#expert-count').textContent=`${draft.size} experts saved`;}catch{document.querySelector('#expert-count').textContent='Unable to save experts on this device.';}}
 });
 document.querySelector('#expert-search').addEventListener('input',e=>{search=e.target.value;draw();});draw();
}
