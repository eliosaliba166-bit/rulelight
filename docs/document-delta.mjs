// Summarize reviewed document statements without inferring substitutions.
export function documentDeltas(claims,{coverage=[],suggestions=[],links=[],rejectedLinks=[],withheldForSource=[]}={}){
 const scopes=[...new Set(claims.filter(c=>c.kind!=='amount').map(c=>c.scope))].sort();
 const output=[];
 for(const scope of scopes){
  const local=claims.filter(c=>c.scope===scope&&c.kind!=='amount');
  const sides={old:new Map(),new:new Map()};
  for(const c of local){
   const link=c.version==='new'&&links.find(l=>l.scope===scope&&l.newField===c.field);
   const name=link?link.oldField:c.field, key=c.options?'choice:'+c.options.join('|'):c.document||name;
   if(!sides[c.version].has(key))sides[c.version].set(key,[]);
   sides[c.version].get(key).push(c);
  }
  const pending=suggestions.some(s=>s.scope===scope&&!rejectedLinks.includes(s.id)&&
   !links.some(l=>l.scope===scope&&(l.oldField===s.oldField||l.newField===s.newField)));
  const sourceHold=withheldForSource.some(h=>h.scope===scope);
  const incomplete=sourceHold||pending||coverage.some(c=>!c.scopeHint||c.scopeHint===scope)||
   !sides.old.size||!sides.new.size;
  const changes=[];
  if(sourceHold){output.push({scope,incomplete:true,changes});continue;}
  for(const key of new Set([...sides.old.keys(),...sides.new.keys()])){
   const old=sides.old.get(key)||[],next=sides.new.get(key)||[];
   const kinds=items=>[...new Set(items.map(c=>c.kind+(c.ageLimit?':'+(c.ageLimit.basis||'dated')+':'+c.ageLimit.value+' '+c.ageLimit.unit:'')))];
   const a=kinds(old),b=kinds(next);
   if(a.length>1||b.length>1){changes.push({type:'conflict',label:key,old,next});continue;}
   if(a[0]===b[0])continue;
   changes.push({type:!old.length?'proposed-only':!next.length?'previous-only':
    old[0].kind===next[0].kind?'limit':'status',
    label:key.startsWith('choice:')?key.slice(7).split('|').join(' or '):key,old,next});
  }
  if(changes.length||incomplete)output.push({scope,incomplete,changes});
 }
 return output;
}

// A checklist can refer to a document without naming the service. Surface
// an exact, unique candidate for human review without creating a claim.
export function contextualReviewHints(claims,coverage){
 const norm=s=>String(s||'').toLowerCase().trim().replace(/^(?:an?|the) /,'').replace(/\s+/g,' ');
 const hints=[];
 for(const item of coverage){
  if(item.blocked||item.scopeHint||item.contextQuote)continue;
  const m=item.quote.match(/^(?:The checklist|A second notice) says (.+?) is (not required|required|optional)\.?$/i);
  if(!m)continue;
  const field=norm(m[1]),kind=m[2].toLowerCase()==='required'?'required':'optional';
  const matches=claims.filter(c=>c.version===item.version&&c.kind!=='amount'&&c.method!=='human annotation'&&!c.options&&
   norm(c.field)===field);
  const scopes=[...new Set(matches.map(c=>c.scope))];
  if(scopes.length!==1||!matches.some(c=>c.kind!==kind))continue;
  hints.push({id:item.id,version:item.version,scope:scopes[0],field,kind,
   quote:item.quote,relatedQuotes:[...new Set(matches.map(c=>c.quote))]});
 }
 return hints;
}
