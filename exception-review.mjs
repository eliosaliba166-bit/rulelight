import {sourceSegments} from './core.mjs';
const normalize=s=>s.toLowerCase().replace(/\s+/g,' ').trim();
const exception=/\b(?:except(?:ion(?:s)?|ed)?|unless|waiv(?:e[ds]?|er|ing)|exempt(?:ion(?:s)?|ed|ions?)?)\b|\b(?:not|no longer) (?:required|needed|necessary)\b/i;
function sectionAt(text,id){
 const stop=Number(id.split(':')[0]),stack=[];
 for(const line of text.split('\n').slice(0,stop+1)){
  const m=line.match(/^(#{1,6})\s+(.+)$/);
  if(m){stack.length=Math.min(stack.length,m[1].length-1);stack[m[1].length-1]=normalize(m[2]);}
  const label=line.match(/^\s*(?:service|program|scheme)\s*:\s*(.+)$/i);
  if(label)stack[6]=normalize(label[1]);
 }
 return stack.filter(Boolean).join('|');
}
// A changed or relocated qualification prompts review. It does not prove removal.
export function possibleRemovedExceptions(previous,proposed){
 if(typeof previous!=='string'||typeof proposed!=='string'||previous.length>16000||proposed.length>16000)return [];
 const next=sourceSegments(proposed,'new'),seen=new Set();
 return sourceSegments(previous,'old').filter(({quote,id})=>{
  const q=normalize(quote),section=sectionAt(previous,id),key=section+'|'+q;
  if(!exception.test(q)||seen.has(key))return false;
  seen.add(key);
  return !next.some(n=>normalize(n.quote)===q&&sectionAt(proposed,n.id)===section);
 }).slice(0,50).map(({quote,id})=>({id:'old:'+id,quote,
  reason:'An exception or waiver is not present verbatim in the same section of the proposed notice. Check for rewording, relocation or removal.'}));
}
export function possibleAddedExceptions(previous,proposed){
 return possibleRemovedExceptions(proposed,previous).map(item=>({
  id:item.id.replace(/^old:/,'new:'),quote:item.quote,
  reason:'An exception or waiver appears only in the proposed wording in this section. Check for rewording or relocation.'
 }));
}
