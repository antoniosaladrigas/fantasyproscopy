import { buildOwnership, playerKey } from './lineup-advice.js';

const flex={FLEX:['RB','WR','TE'],FLX:['RB','WR','TE'],SUPER_FLEX:['QB','RB','WR','TE'],OP:['QB','RB','WR','TE'],REC_FLEX:['WR','TE'],WRRB_FLEX:['WR','RB'],IDP_FLEX:['DL','LB','DB']};
const position=player=>player?.position==='DEF'?'DST':player?.position;
export const eligibleForSlot=(player,slot)=>slot===position(player)||flex[slot]?.includes(position(player))||false;
export const finiteValue=value=>value!==null&&value!==undefined&&String(value).trim()!==''&&Number.isFinite(Number(value))?Number(value):null;

// Rectangular Hungarian assignment keeps flex slots legal and maximizes the
// complete lineup, rather than choosing independent swaps that conflict.
export function optimalLineup(players,slots,value,{lowerIsBetter=false}={}){
  slots=slots.filter(s=>!['BN','IR','TAXI'].includes(s));
  if(slots.length>32||players.length>100)throw Error('Roster is too large for lineup analysis');
  const unique=[...new Map(players.map(p=>[playerKey(p),p])).values()].filter(p=>playerKey(p));
  const values=unique.map(p=>finiteValue(value(p))),n=slots.length,m=unique.length+n;
  const cost=(i,j)=>j>=unique.length?1e6:!eligibleForSlot(unique[j],slots[i])?1e9:values[j]===null?1e5:(lowerIsBetter?values[j]:-values[j]);
  const u=Array(n+1).fill(0),v=Array(m+1).fill(0),p=Array(m+1).fill(0),way=Array(m+1).fill(0);
  for(let i=1;i<=n;i++){
    p[0]=i;let j0=0;const minimum=Array(m+1).fill(Infinity),used=Array(m+1).fill(false);
    do{used[j0]=true;const i0=p[j0];let delta=Infinity,j1=0;
      for(let j=1;j<=m;j++)if(!used[j]){const next=cost(i0-1,j-1)-u[i0]-v[j];if(next<minimum[j]){minimum[j]=next;way[j]=j0;}if(minimum[j]<delta){delta=minimum[j];j1=j;}}
      for(let j=0;j<=m;j++){if(used[j]){u[p[j]]+=delta;v[j]-=delta;}else minimum[j]-=delta;}j0=j1;
    }while(p[j0]!==0);
    do{const j1=way[j0];p[j0]=p[j1];j0=j1;}while(j0);
  }
  const assignments=slots.map(slot=>({slot,player:null,value:null}));
  for(let j=1;j<=m;j++)if(p[j]&&j<=unique.length&&eligibleForSlot(unique[j-1],slots[p[j]-1]))assignments[p[j]-1]={slot:slots[p[j]-1],player:unique[j-1],value:values[j-1]};
  const unknown=unique.filter((player,index)=>values[index]===null&&slots.some(slot=>eligibleForSlot(player,slot))).length;
  const complete=assignments.every(a=>a.player&&a.value!==null)&&unknown===0;
  const selected=new Set(assignments.flatMap(a=>a.player?[playerKey(a.player)]:[]));
  return {assignments,bench:unique.filter(p=>!selected.has(playerKey(p))),unknown,complete,total:complete?assignments.reduce((sum,a)=>sum+a.value,0):null};
}

export function expertAgreement(add,drop,experts){
  const votes=experts.flatMap(expert=>{
    const addRank=finiteValue(expert.ranks?.[String(add?.id)]),dropRank=finiteValue(expert.ranks?.[String(drop?.id)]);
    if(addRank===null||dropRank===null)return [];
    return [{id:expert.id,name:expert.name,site:expert.site,updated:expert.updated,addRank,dropRank,vote:addRank<dropRank?'add':addRank>dropRank?'drop':'tie'}];
  });
  const decided=votes.filter(v=>v.vote!=='tie'),support=decided.filter(v=>v.vote==='add').length;
  return {votes,count:decided.length,percent:decided.length?Math.round(100*support/decided.length):null};
}

export function mergeRosterPlayers(snapshot,roster,rankings,weekly){
  const ranks=new Map(rankings.map(p=>[playerKey(p),p])),week=new Map(weekly.map(p=>[playerKey(p),p]));
  return [...new Set([...roster.playerIds,...roster.reserveIds,...roster.taxiIds])].flatMap(id=>{
    const raw=snapshot.players[id];if(!raw?.name)return [];
    const key=playerKey(raw),ranked=ranks.get(key),projected=week.get(key);
    return [{...raw,...ranked,position:position(raw),id:ranked?.id??projected?.id??null,leagueId:id,
      rank:ranked?.rank??null,positionRank:ranked?.positionRank??null,weekly:projected??null,
      reserve:roster.reserveIds.includes(id),taxi:roster.taxiIds.includes(id)}];
  });
}

export function analyzeWaiverMove(snapshot,roster,add,drop,rankings,weekly){
  if(buildOwnership(snapshot,roster.ownerId)(add)!=='available')throw Error('Select a player with confirmed availability in this league.');
  const own=mergeRosterPlayers(snapshot,roster,rankings,weekly);
  const unmapped=own.length<new Set([...roster.playerIds,...roster.reserveIds,...roster.taxiIds]).size;
  if(drop){const actual=own.find(p=>p.leagueId===drop.leagueId);if(!actual)throw Error('Select a player on this roster to drop.');drop=actual;}
  const active=own.filter(p=>!p.reserve&&!p.taxi),capacity=snapshot.league.rosterPositions.filter(s=>!['IR','TAXI'].includes(s)).length;
  if(!drop&&active.length>=capacity)throw Error('This roster has no open active spot. Select a player to drop.');
  const weekMap=new Map(weekly.map(p=>[playerKey(p),p]));
  const addition={...add,weekly:weekMap.get(playerKey(add))??null};
  const after=[...active.filter(p=>!drop||p.leagueId!==drop.leagueId),addition];
  const points=p=>p.bye===Number(snapshot.week)?0:finiteValue(p.weekly?.projectedPoints);
  const beforeWeekly=optimalLineup(active,snapshot.league.rosterPositions,points),afterWeekly=optimalLineup(after,snapshot.league.rosterPositions,points);
  const beforeRos=optimalLineup(active,snapshot.league.rosterPositions,p=>p.rank,{lowerIsBetter:true}),afterRos=optimalLineup(after,snapshot.league.rosterPositions,p=>p.rank,{lowerIsBetter:true});
  if(unmapped){beforeWeekly.total=null;afterWeekly.total=null;beforeRos.total=null;afterRos.total=null;}
  return {beforeWeekly,afterWeekly,beforeRos,afterRos,weeklyChange:beforeWeekly.total!==null&&afterWeekly.total!==null?afterWeekly.total-beforeWeekly.total:null,
    rosterSpaceWarning:Boolean(drop&&(drop.reserve||drop.taxi)&&active.length>=capacity),unmapped};
}
