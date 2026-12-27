import {sourceSegments,scopeHint} from './core.mjs';

// A navigation map over original passages. Section matching and sequence
// alignment suggest where to look. They never establish policy equivalence.
const normalize=s=>String(s).toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim().replace(/\s+/g,' ');
const stop=new Set('a an the of to for in on at by with and or is are be been was were as it its your their this that you applicants applicant must may can should'.split(' '));
const tokens=s=>normalize(s).split(' ').filter(w=>w&&!stop.has(w)).map(w=>w.length>4&&w.endsWith('s')&&!w.endsWith('ss')?w.slice(0,-1):w);
function heading(line){
 const m=line.match(/^#{1,6}\s+(.+?)\s*#*$/)||line.match(/^((?:section|part|chapter)\s+\d+(?:\.\d+)*\s*[:–—-]\s*[^.!?]{2,90})$/i);
 return m?{label:m[1].trim(),level:line.match(/^#+/)?.[0].length||1}:null;
}
function outline(text,version,coverage){
 const lines=text.split('\n'),sections=[{key:'',label:'Unheaded text',line:-1,items:[]}];
 const headings=new Set(),stack=[];
 for(const [i,line] of lines.entries()){
  const h=heading(line.trim());
  if(h){
   while(stack.length&&stack.at(-1).level>=h.level)stack.pop();
   stack.push(h);
   sections.push({key:stack.map(s=>normalize(s.label)).join(' / '),label:stack.map(s=>s.label).join(' / '),line:i,items:[]});headings.add(i);
  }
 }
 let index=0;
 const byId=new Map(coverage.filter(c=>c.version===version).map(c=>[c.id,c]));
 for(const segment of sourceSegments(text,version)){
  const line=Number(segment.id.split(':')[0]);
  while(index+1<sections.length&&sections[index+1].line<=line)index++;
  if(headings.has(line))continue;
  const item=byId.get(version+':'+segment.id);
  sections[index].items.push({quote:segment.quote,id:version+':'+segment.id,
   coverageId:item?.quote===segment.quote?item.id:null,scope:item?.scopeHint||scopeHint(segment.quote),line});
 }
 return sections;
}

const grams=words=>new Set(words.slice(1).map((w,i)=>words[i]+' '+w));
function similarity(a,b){
 if(a.scope&&b.scope&&a.scope!==b.scope)return 0;
 if(normalize(a.quote)===normalize(b.quote))return 1;
 const x=tokens(a.quote),y=tokens(b.quote),xs=new Set(x),ys=new Set(y);
 const common=[...xs].filter(w=>ys.has(w)).length;
 if(!common)return 0;
 const gx=grams(x),gy=grams(y),shared=[...gx].filter(w=>gy.has(w)).length;
 const dice=2*common/(xs.size+ys.size),bigram=gx.size+gy.size?2*shared/(gx.size+gy.size):0;
 const containment=common/Math.min(xs.size,ys.size);
 return .55*dice+.25*bigram+.20*containment;
}
// Unique, order-preserving suggestions within the same explicit section.
// Ambiguous matches and oversized sections remain for manual review.
export function noticeNavigation(previous,proposed,coverage=[]){
 if(typeof previous!=='string'||typeof proposed!=='string'||previous.length>16000||proposed.length>16000)
  return {pairs:[],skippedSections:0};
 const a=outline(previous,'old',coverage),b=outline(proposed,'new',coverage),pairs=[];
 const counts=sections=>{const m=new Map();for(const s of sections)m.set(s.key,(m.get(s.key)||0)+1);return m;};
 const ac=counts(a),bc=counts(b);let skippedSections=0;
 for(const left of a){
  if(!left.items.length)continue;
  const right=b.find(s=>s.key===left.key);
  if(!right||ac.get(left.key)!==1||bc.get(left.key)!==1||left.items.length>180||right.items.length>180){skippedSections++;continue;}
  const x=left.items,y=right.items,n=x.length,m=y.length;
  const scores=x.map(p=>y.map(q=>similarity(p,q)));
  const uniqueBest=values=>{
   let first=-1,second=-1,index=-1;
   for(const [i,value] of values.entries()){
    if(value>first){second=first;first=value;index=i;}else if(value>second)second=value;
   }
   return first>=.46&&first-second>=.07?index:-1;
  };
  const rowBest=scores.map(uniqueBest),colBest=y.map((_,j)=>uniqueBest(scores.map(row=>row[j])));
  const allowed=(i,j)=>rowBest[i]===j&&colBest[j]===i;
  const dp=Array.from({length:n+1},()=>new Float64Array(m+1));
  for(let i=n-1;i>=0;i--)for(let j=m-1;j>=0;j--){
   const match=allowed(i,j)?scores[i][j]-.40+dp[i+1][j+1]:-1;
   dp[i][j]=Math.max(match,dp[i+1][j],dp[i][j+1]);
  }
  let i=0,j=0;
  while(i<n&&j<m){
   const match=allowed(i,j)?scores[i][j]-.40+dp[i+1][j+1]:-1;
   if(match===dp[i][j]){
    if(x[i].coverageId&&y[j].coverageId&&normalize(x[i].quote)!==normalize(y[j].quote))
     pairs.push({section:left.label,old:{id:x[i].coverageId,quote:x[i].quote},
      next:{id:y[j].coverageId,quote:y[j].quote},similarity:Math.round(scores[i][j]*1000)/1000});
    i++;j++;
   }else if(dp[i+1][j]>=dp[i][j+1])i++;else j++;
  }
 }
 return {pairs:pairs.slice(0,40),skippedSections,omittedPairs:Math.max(0,pairs.length-40)};
}

 // Exact wording is a navigation aid only. A reviewer must still check the
 // surrounding context and record whether its effect actually stayed the same.
export function matchingSourceNavigation(previous,proposed,coverage=[]){
 if(typeof previous!=='string'||typeof proposed!=='string'||previous.length>16000||proposed.length>16000)return [];
 const a=outline(previous,'old',coverage),b=outline(proposed,'new',coverage),out=[];
 const unique=(items,key)=>{const m=new Map();for(const item of items){const list=m.get(item[key])||[];list.push(item);m.set(item[key],list);}return m;};
 const sectionsA=unique(a,'key'),sectionsB=unique(b,'key');
 for(const left of a){
  const matched=sectionsB.get(left.key);
  if(sectionsA.get(left.key).length!==1||matched?.length!==1)continue;
  const right=matched[0],x=unique(left.items,'quote'),y=unique(right.items,'quote');
  for(const [quote,items] of x){
   const matches=y.get(quote);
   if(items.length!==1||matches?.length!==1||!items[0].coverageId||!matches[0].coverageId||
      items[0].scope&&matches[0].scope&&items[0].scope!==matches[0].scope)continue;
   out.push({section:left.label,old:{id:items[0].coverageId,quote},next:{id:matches[0].coverageId,quote}});
  }
 }
 return out.slice(0,40);
}
