// Pair extracted document differences for inspection only. A pair does not
// establish that one document replaces another or that a policy changed.
export function documentReviewPairs(findings,{coverage=[]}={}){
 const groups=new Map();
 for(const f of findings){
  if(!['added','not-found'].includes(f.type))continue;
  const side=f.type==='added'?'next':'old',claims=f[side]||[];
  if(!claims.length||claims.some(c=>!['required','optional'].includes(c.kind)||c.options||c.ageLimit))continue;
  if(!groups.has(f.scope))groups.set(f.scope,{old:[],next:[]});
  groups.get(f.scope)[side].push(f);
 }
 const pairs=[];
 for(const [scope,g] of groups){
  if(g.old.length!==1||g.next.length!==1||coverage.some(c=>!c.scopeHint||c.scopeHint===scope))continue;
  const old=g.old[0],next=g.next[0];
  if(old.field===next.field||old.old[0].kind!==next.next[0].kind)continue;
  pairs.push({scope,old,next});
 }
 return pairs;
}
