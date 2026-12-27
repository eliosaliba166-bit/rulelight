import {sourceSegments} from './core.mjs';
import {compareExemptionBoundaries} from './exemption-transitions.mjs';

const unsafe=/\b(?:between\s+\d|up to|may increase|might increase|could increase|would increase|has not been raised|not been raised|proposed|proposal)\b|\$\s*\d|\b\d{1,2}\/\d{1,2}(?:\/\d{2,4})?\b/i;
const money=/(?:[$£€]\s*\d[\d,]*(?:\.\d+)?|\b\d[\d,]*(?:\.\d+)?\s*(?:USD|GBP|EUR|CAD|AUD|NZD|dollars?|pounds?|euros?)\b)/giu;
const date=/\b(?:\d{1,2}\s+(?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{4}|(?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2},?\s+\d{4})\b/giu;
const norm=s=>String(s).toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const cue=/\b(?:fee|costs?|charge|charged|price|rate|pay|payable|due|payment|free of charge|for free|no fee|abolished|waived|to apply|to extend|to renew)\b/i;
const verbs=/\b(?:is|are|rises|increases|goes up|has risen|will be|was reduced|lowered|is now|has been raised|costs|will cost|pay|payable|due|applies|waived|abolished|free of charge|for free|no fee|free)\b/i;
function slots(text,version){
 const out=[];let heading='';
 for(const line of text.split('\n')){
  const h=line.match(/^#{1,6}\s+(.+)$/);if(h){heading=h[1];continue;}
 }
 for(const s of sourceSegments(text,version)){
  if(s.table)continue;
  const q=s.quote, pref=q.match(/^([^:\n]{2,100}):\s*(.+)$/), scope=norm(pref?.[1]||heading), body=pref?.[2]||q;
  if(!scope||unsafe.test(body))continue;
  const vals=[...body.matchAll(money)].map(m=>m[0]);
  const feeWordingSafe=!unsafe.test(body)&&(!s.blocked||/\bwhen you (?:apply|extend|renew)\b|\bfrom\s+.+?\s+to\s+.+?\b|\b(?:fee|charge) has been abolished\b/i.test(body));
  const impliedRenewal=/(?:pass|permit|licen[cs]e|card|service) renewal/.test(scope)&&/\brenewals? (?:are|is)\b/i.test(body);
  if(feeWordingSafe&&(cue.test(body)||impliedRenewal)&&(verbs.test(body)||/\b(?:fee|charge|price|rate)\s*[:=]?\s*(?:[$£€]?\s*\d|\d+\s*(?:USD|GBP|EUR))\b/i.test(body))&&(vals.length>=1||/\b(?:free of charge|for free|no fee|abolished|waived|free)\b/i.test(body))){
   const found=[...body.matchAll(/\b(online|by post|paper|outside the UK|inside the UK|to apply|to extend|to renew|application|renewal|replacement)\b/ig)];
   const roleFor=(index)=>{const nearest=found.filter(x=>x.index<=index).at(-1)||found[0];return nearest?norm(nearest[0]):'general';};
   const amounts=vals.length===1?[{raw:vals[0],at:body.indexOf(vals[0])}]:vals.length>1&&/\bfrom\b.+\bto\b/i.test(body)?[{raw:vals.at(-1),at:body.lastIndexOf(vals.at(-1))}]:vals.map(raw=>({raw,at:body.indexOf(raw)}));
   if(amounts.length===1||found.length>=amounts.length)for(const {raw,at} of amounts){const parsed=raw.match(/(\d[\d,]*(?:\.\d+)?)/),currency=raw.match(/USD|GBP|EUR|CAD|AUD|NZD|£|€/i)?.[0]?.toUpperCase()||'',zero=/\b(?:free of charge|for free|no fee|abolished|waived)\b/i.test(body);if(parsed)out.push({feature:'amount',scope,role:roleFor(at),value:zero?0:Number(parsed[1].replaceAll(',','')),currency,quote:q,version});}
   if(!vals.length)out.push({feature:'amount',scope,role:'general',value:0,currency:'',quote:q,version});
  }
  const predicate=body.match(/^(.+?)\s+is\s+(required|recommended)\b/i),modal=body.match(/\b(must|usually need to|need to|may need to|may need|should|required|recommended)\b/i);
  if(predicate)out.push({feature:'modal',scope,role:norm(predicate[1]),value:norm(predicate[2]),quote:q,version});
  else if(modal){const subj=body.slice(0,modal.index),tail=body.slice(modal.index+modal[0].length);const verb=tail.match(/^\s*(?:(?:make|submit)\s+)?(?:a\s+)?(claim|take|apply|provide|pay|submit|send|register|renew|extend|show|complete|include|report)\b/i)||tail.match(/^\s*(\w+(?:\s+\w+)?)/);if(verb){const subject=norm(subj),action=norm(verb[1]),value=norm(modal[0]);out.push({feature:'modal',scope,role:subject+'|'+action,value,quote:q,version});}}
  const datePattern=new RegExp(date.source,'giu'),ds=[...body.matchAll(datePattern)];
  if(ds.length){const role=norm(body.replace(datePattern,' ').replace(/\d+/g,' # '));for(const [index,m] of ds.entries())out.push({feature:'date',scope,role,index,value:norm(m[0]),quote:q,version});}
  const thresholdPattern=/\b(?:born on or before|born after|aged|age|under|over|at least|at most)\s+(?:\d{1,2}\s+[A-Za-z]+\s+\d{4}|\d{1,3})\b/giu,ths=[...body.matchAll(thresholdPattern)];
  if(ths.length){const role=norm(body.replace(thresholdPattern,' ').replace(/\d+/g,' # '));for(const [index,m] of ths.entries())out.push({feature:'threshold',scope,role,index,value:norm(m[0]),quote:q,version});}
  const conditionMatch=body.match(/\b(unless|except|if|only)\b\s+(.+)/i);
  if(conditionMatch&&conditionMatch.index>0)out.push({feature:'condition',scope,role:norm(body.slice(0,conditionMatch.index)),value:conditionMatch[1].toLowerCase()+' '+norm(conditionMatch[2]),quote:q,version});
  else out.push({feature:'condition',scope,role:norm(body),value:'none',quote:q,version});
 }
 return out;
}
export function structuredSlotFindings(oldText,nextText){
 const a=slots(oldText,'old'),b=slots(nextText,'new'),out=[],used=new Set();
 for(const x of a){let candidates=b.map((y,i)=>({y,i})).filter(({y,i})=>!used.has(i)&&x.feature===y.feature&&x.scope===y.scope&&x.role===y.role&&(x.index===undefined||x.index===y.index));
  if(!candidates.length&&x.feature==='amount'){
   const left=a.filter(z=>z.feature==='amount'&&z.scope===x.scope),right=b.map((y,i)=>({y,i})).filter(({y,i})=>!used.has(i)&&y.feature==='amount'&&y.scope===x.scope);
   if(left.length===1&&right.length===1)candidates=right;
  }
  if(candidates.length!==1)continue;const {y,i}=candidates[0];if(x.value===y.value)continue;used.add(i);
  const type=x.feature==='amount'?'changed':x.feature==='modal'?'obligation changed':x.feature==='condition'?(y.value==='none'?'condition removed':'condition added'):x.feature==='date'?'date changed':'threshold changed';
  out.push({id:'slot-'+out.length+'-'+x.feature,type,scope:x.scope,field:x.role,effect:`${x.feature} slot changed; verify the quoted wording and scope.`,old:[x],next:[y],slot:true});
 }
 for(const e of compareExemptionBoundaries(oldText,nextText))out.push({id:'slot-exemption-'+out.length,type:'threshold changed',scope:e.scope,field:e.population,effect:'Fee exemption threshold changed; verify the quoted wording and scope.',old:[{quote:e.old.quote,version:'old',feature:'threshold'}],next:[{quote:e.next.quote,version:'new',feature:'threshold'}],slot:true});
 return out;
}

