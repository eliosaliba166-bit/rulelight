import {readCalendarDate,resolveCalendarDate} from '../../calendar-date.mjs';

const norm=s=>s.toLowerCase().replace(/\s+/g,' ').trim();
const fail=reason=>({accepted:false,reason});
const nouns=/\b(?:passport|licen[cs]e|proof|certificate|statement|form|letter|photo(?:graph)?|declaration|consent|payslip|bill|agreement|evidence|card|permit|record|document|identification|slip)\b/i;
// A quote must cover the entire input. This deliberately refuses omitted
// qualifications, multiple sentences and context supplied only by the model.
function parse(text,quote){
 if(typeof text!=='string'||typeof quote!=='string'||quote!==text.trim()||quote.length>400)return null;
 let body=quote.replace(/\.$/,'');let scope='unspecified';
 const prefix=/^([A-Za-z][A-Za-z -]{1,70}):\s+(.+)$/.exec(body);
 if(prefix){scope=norm(prefix[1]);body=prefix[2];}
 if(/\b(?:if|unless|except|only|when|provided|subject|between|up to|at least|at most|hypothetical|would|should|or|and|but|otherwise)\b|[;!?\n]/i.test(body))return null;
 let m=/^You (must|may) (send|submit|provide|bring|include) (.+)$/i.exec(body);
 if(m){
  if(!nouns.test(m[3])||/\b(?:not|no|never|must|may|need|before|after)\b|\d/i.test(m[3])||/[.,:]/.test(m[3]))return null;
  return {kind:'document',scope,field:norm(m[3]).replace(/^(?:a|an|the|your) /,''),action:m[2].toLowerCase(),value:m[1].toLowerCase()==='must'?'required':'optional'};
 }
 m=/^You (need|do not need) (?:to (send|submit|provide|bring|include) )?(.+)$/i.exec(body);
 if(m){
  if(!nouns.test(m[3])||/\b(?:not|no|never|must|may|need|before|after)\b|\d/i.test(m[3])||/[.,:]/.test(m[3]))return null;
  return {kind:'document',scope,field:norm(m[3]).replace(/^(?:a|an|the|your) /,''),action:m[2]?.toLowerCase()||'possession',value:m[1].toLowerCase()==='need'?'required':'optional'};
 }
 m=/^(?:The )?((?:application )?(?:fee|price)) (?:is|costs|is now) (?:([£€])\s*(\d+(?:\.\d{1,2})?)|(\d+(?:\.\d{1,2})?)\s+(GBP|EUR|USD|CAD|AUD))$/i.exec(body);
 if(m&&scope!=='unspecified'){
  const currency=m[2]==='£'?'GBP':m[2]==='€'?'EUR':m[5].toUpperCase(),value=Number(m[3]||m[4]);
  if(!Number.isFinite(value)||value>10000000)return null;
  return {kind:'fee',scope,field:norm(m[1])+' '+currency,value};
 }
 m=/^(?:The )?application deadline (?:is|is now|closes on) (.+)$/i.exec(body);
 if(m&&scope!=='unspecified'){
  const date=readCalendarDate(m[1]),resolved=resolveCalendarDate(date);
  if(!resolved||date.length!==m[1].length)return null;
  return {kind:'deadline',scope,field:'application deadline',value:resolved.date};
 }
 m=/^Applicants under (\d{1,3}) are exempt from submitting (.+)$/i.exec(body);
 if(m&&scope!=='unspecified'&&nouns.test(m[2])&&!/[.,:]/.test(m[2])&&!/\b(?:not|no|never)\b/i.test(m[2]))
  return {kind:'exemption',scope,field:'under age: '+norm(m[2]).replace(/^(?:a|an|the) /,''),value:Number(m[1])};
 return null;
}

export function verifyProposal(p,previous,proposed){
 if(!p||!['document','fee','deadline','exemption'].includes(p.kind))return fail('kind');
 const a=parse(previous,p.oldQuote),b=parse(proposed,p.newQuote);
 if(!a||!b)return fail('source or unsupported grammar');
 if(typeof p.scope!=='string'||norm(p.scope)!==a.scope||a.scope!==b.scope)return fail('scope');
 if(a.kind!==p.kind||b.kind!==p.kind||a.field!==b.field||a.action!==b.action||typeof p.field!=='string'||norm(p.field)!==norm(a.field))return fail('field');
 if(a.value===b.value||p.oldValue!==a.value||p.newValue!==b.value)return fail('values or direction');
 return {accepted:true,kind:a.kind,scope:a.scope,field:a.field,oldValue:a.value,newValue:b.value};
}
