import {diff_match_patch,DIFF_DELETE,DIFF_INSERT,DIFF_EQUAL} from './vendor/diff-match-patch.mjs';
// Word-level display diff. Original text is retained exactly in each side.
export function quoteLocations(text,quote){
 if(typeof text!=='string'||typeof quote!=='string'||!quote.length)return [];
 const locations=[];let start=0,index;
 while((index=text.indexOf(quote,start))!==-1){
  locations.push({start:index,end:index+quote.length});start=index+quote.length;
 }
 return locations;
}
// Pair similar unresolved excerpts for visual inspection only. This never
// creates a policy finding or resolves the source queue.
export function reviewWordingChanges(coverage){
 const items=coverage.filter(c=>!/^Context: /i.test(c.quote));
 const previous=items.filter(c=>c.version==='old'),proposed=items.filter(c=>c.version==='new');
 if(previous.length>200||proposed.length>200)return [];
 const unchanged=new Set(previous.filter(a=>proposed.some(b=>b.quote===a.quote&&
  (!a.scopeHint||!b.scopeHint||a.scopeHint===b.scopeHint))).map(a=>a.quote));
 const old=previous.filter(c=>!unchanged.has(c.quote)),next=proposed.filter(c=>!unchanged.has(c.quote));
 const stop=new Set('a an the of to in on as with by for and or is are be been was were it its their this that if when must may can should shall not no only each every any at most fewer less than up more'.split(' '));
 const words=s=>new Set((s.toLowerCase().replace(/\b(?:at most|fewer than|less than|up to|no more than|at least|within)\s+\d+(?:\.\d+)?\b/g,'')
  .match(/[a-z0-9]+/g)||[]).filter(w=>!stop.has(w))
  .map(w=>w.length>4&&w.endsWith('s')&&!w.endsWith('ss')?w.slice(0,-1):w));
 const bags=new Map([...old,...next].map(c=>[c,words(c.quote)]));
 const score=(a,b)=>{
  if(a.quote===b.quote||a.scopeHint&&b.scopeHint&&a.scopeHint!==b.scopeHint)return 0;
  const x=bags.get(a),y=bags.get(b),shared=[...x].filter(w=>y.has(w));
  if(!x.size||!y.size)return 0;
  const containment=shared.length/Math.min(x.size,y.size),jaccard=shared.length/new Set([...x,...y]).size;
  // A single short or numeric word cannot identify a counterpart.
  if(shared.length<2&&!(shared.length===1&&shared[0].length>=7&&containment>=0.6))return 0;
  return .6*containment+.4*jaccard;
 };
 const best=(a,items,reverse=false)=>{
  const ranked=items.map(b=>({item:b,score:reverse?score(b,a):score(a,b)})).sort((x,y)=>y.score-x.score);
  return ranked[0]?.score>=0.55&&ranked[0].score-(ranked[1]?.score??0)>=0.12?ranked[0].item:null;
 };
 const pairs=[];
 for(const a of old){
  const b=best(a,next);
  if(b&&best(b,old,true)===a)pairs.push({old:a,next:b});
 }
 return pairs;
}
export function diffQuotes(oldText,newText){
 if(typeof oldText!=='string'||typeof newText!=='string'||oldText.length>16000||newText.length>16000)return null;
 const tokenize=s=>s.match(/\s+|[^\s]+/g)||[];
 const a=tokenize(oldText),b=tokenize(newText);
 if(a.length>220||b.length>220){
  const engine=new diff_match_patch();engine.Diff_Timeout=0.1;
  const edits=engine.diff_main(oldText,newText,false);engine.diff_cleanupSemantic(edits);
  const old=[],next=[];
  const add=(list,text,changed)=>{
   const last=list.at(-1);if(last&&last.changed===changed)last.text+=text;else if(text)list.push({text,changed});
  };
  for(const edit of edits){
   const operation=edit[0],text=edit[1];
   if(operation===DIFF_EQUAL){add(old,text,false);add(next,text,false);}
   else if(operation===DIFF_DELETE)add(old,text,true);
   else if(operation===DIFF_INSERT)add(next,text,true);
  }
  return {old,next};
 }
 const table=Array.from({length:a.length+1},()=>new Uint16Array(b.length+1));
 for(let i=a.length-1;i>=0;i--)for(let j=b.length-1;j>=0;j--)
  table[i][j]=a[i]===b[j]?1+table[i+1][j+1]:Math.max(table[i+1][j],table[i][j+1]);
 const old=[],next=[];let i=0,j=0;
 const add=(list,text,changed)=>{
  const last=list.at(-1);if(last&&last.changed===changed)last.text+=text;else list.push({text,changed});
 };
 while(i<a.length||j<b.length){
  if(i<a.length&&j<b.length&&a[i]===b[j]){add(old,a[i],false);add(next,b[j],false);i++;j++;}
  else if(j>=b.length||(i<a.length&&table[i+1][j]>=table[i][j+1])){add(old,a[i],!/\s/.test(a[i]));i++;}
  else {add(next,b[j],!/\s/.test(b[j]));j++;}
 }
 const joinHighlights=parts=>{
  for(let k=1;k<parts.length-1;){
   if(!parts[k].changed&&/^\s+$/.test(parts[k].text)&&parts[k-1].changed&&parts[k+1].changed){
    parts[k-1].text+=parts[k].text+parts[k+1].text;parts.splice(k,2);
   }else k++;
  }
  return parts;
 };
 return {old:joinHighlights(old),next:joinHighlights(next)};
}
