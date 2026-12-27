import {extractRules,scopeHint,sourceSegments,guardMixedRequirements,dollarCurrencies} from './core.mjs';
import {suggestLinks,resolveLinks} from './linking.mjs';
import {hybridExtract,reviewPriority,suggestAnnotation} from './ml.mjs';
import {possibleRemovedExceptions,possibleAddedExceptions} from './exception-review.mjs';
import {deadlineTransitions} from './deadline-transitions.mjs';
import {compareRelativeWindows} from './relative-window.mjs';
import {compareExemptionBoundaries} from './exemption-transitions.mjs';
import {resolveRelativeFees} from './relative-fees.mjs';
import {feeQualificationLinks} from './fee-qualification.mjs';
import {alignChangedStatements} from './changed-statements.mjs';
import {structuredSlotFindings} from './slot-extraction.mjs';
// These are review prompts based on visible wording, not definitive diagnoses.
export function queueReason({quote,blocked,table,list,currencyContext=''}){
 if(table)return 'A table value needs review. Check its row, column and currency.';
 if(blocked){
  if(/\b(?:unless|except|exceptions?|exempt|waived|waiver)\b/i.test(quote))
   return 'Possible exception or waiver. Check who it applies to and the surrounding text.';
  if(/\b(?:if|when|only|provided|subject|otherwise|depending)\b/i.test(quote))
   return 'Possible condition. Check the circumstances and service before comparing.';
  return 'This line or nearby text may qualify a statement. Review the surrounding passage.';
 }
 if(/\$\s*\d|\d\s*\$/u.test(quote)&&!currencyContext)
  return 'The dollar sign does not identify a currency. Confirm the currency from the notice before comparing.';
 if(/\b(?:up to|at least|at most|between)\b/i.test(quote))
  return 'The wording may describe a range or limit. Check the exact terms manually.';
 if(/\b\d{1,2}\/\d{1,2}(?:\/\d{2,4})?\b/.test(quote))
  return 'A numeric date may be ambiguous. Check the date format in the source.';
 if(list)return 'A list item needs its heading and scope checked.';
 return 'No supported statement was recognized. Compare the source, annotate it if relevant, or exclude it with a reason.';
}
export function finishAnalysis({old,next,mode,a,b,abstentions=[],currencyContexts={}}){
   const changedStatements=alignChangedStatements(old,next);
   const unchanged=new Set();
   const normalize=s=>String(s).toLocaleLowerCase().replace(/[\p{P}\p{S}\s]+/gu,' ').trim();
   for(const x of sourceSegments(old,'old'))for(const y of sourceSegments(next,'new'))if(normalize(x.quote)===normalize(y.quote))unchanged.add(normalize(x.quote));
   b=[...b,...resolveRelativeFees(sourceSegments(next,'new'),a,b,currencyContexts.new||'')];
   const guarded=guardMixedRequirements([...a,...b]);
   a=guarded.claims.filter(c=>c.version==='old');b=guarded.claims.filter(c=>c.version==='new');
   const coverage=[['old',old,a],['new',next,b]].flatMap(([version,text,claims])=>sourceSegments(text,version).filter(({quote,table,list})=>!unchanged.has(normalize(quote))&&!claims.some(c=>c.quote===quote&&(!table||(c.scope===table.scope&&c.field===table.field&&c.value===table.value))&&(!list||(c.scope===list.scope&&c.field===list.field&&c.kind===list.kind)))).map(({quote,id,blocked,table,list})=>{
    const mixed=guarded.withheld.some(c=>c.version===version&&c.quote===quote);
    if(mixed)return {id:version+':'+id,version,quote,scopeHint:scopeHint(quote),reason:'A document conjunction and alternative need separate review',triage:null,priority:null,annotationSuggestion:null};
    const priority=mode==='hybrid'?reviewPriority(quote,blocked):null;
    return {id:version+':'+id,version,quote,scopeHint:table?.scope||list?.scope||scopeHint(quote),...(list?{contextQuote:list.contextQuote,scopeQuote:list.scopeQuote}:{}),...(table?{contextQuote:table.contextQuote,scopeQuote:table.scopeQuote,feeTypeHint:table.field.split(' ').slice(0,-1).join(' '),currencyHint:table.field.split(' ').at(-1),valueHint:table.value}:{}),reason:queueReason({quote,blocked,table,list,currencyContext:currencyContexts[version]||''}),triage:priority?.hint||null,priority,annotationSuggestion:mode==='hybrid'?suggestAnnotation(quote,blocked):null};
   }));
   for(const [version,text] of [['old',old],['new',next]]){
    const links=feeQualificationLinks(sourceSegments(text,version));
    for(const item of coverage)if(item.version===version){
     const quote=links.get(item.id.slice(version.length+1));
     if(quote){item.qualifiesPreviousQuote=quote;item.reason='A population-specific price may qualify the nearby fee. Check which applicants it covers.';}
    }
   }
   const claims=[...a,...b];
   const suggestions=suggestLinks(claims);
   const resolved=resolveLinks(claims,coverage,suggestions);
   const slotFindings=structuredSlotFindings(old,next);
   const findings=[...resolved.findings.filter(f=>!slotFindings.some(slot=>
    slot.old?.[0]?.feature==='amount'&&f.type==='changed'&&f.scope===slot.scope&&
    slot.old.length===f.old?.length&&slot.next.length===f.next?.length&&
    slot.old.every(x=>f.old?.some(y=>y.quote===x.quote))&&
    slot.next.every(x=>f.next?.some(y=>y.quote===x.quote))
   )),...slotFindings];
   const {suppressedFindings,withheldForSource,withheldForTerminology}=resolved;
   const exceptionReview=possibleRemovedExceptions(old,next);
   const addedExceptionReview=possibleAddedExceptions(old,next);
   const statedDeadlines=[['previous',old],['proposed',next]].flatMap(([side,text])=>deadlineTransitions(text).map(c=>({...c,side})));
   const exemptionChanges=compareExemptionBoundaries(old,next);
   const relativeWindowChanges=compareRelativeWindows(old,next);
   return {mode,abstentions,coverage,changedStatements,claims,findings,suppressedFindings,withheldForSource,withheldForTerminology,suggestions,exceptionReview,addedExceptionReview,statedDeadlines,exemptionChanges,relativeWindowChanges};
}
export function analyzeStructured({old,next,mode,currencyContexts={}}){
 if(!['rules','hybrid'].includes(mode))throw Error('This mode requires the local server');
 if(typeof old!=='string'||typeof next!=='string'||!old.trim()||!next.trim()||old.length>16000||next.length>16000)throw Error('Both notices are required, max 16,000 characters each.');
 if(!currencyContexts||typeof currencyContexts!=='object'||Array.isArray(currencyContexts)||Object.keys(currencyContexts).some(k=>!['old','new'].includes(k))||['old','new'].some(k=>currencyContexts[k]!==undefined&&currencyContexts[k]!==''&&!dollarCurrencies.includes(currencyContexts[k])))throw Error('Choose a supported currency for each dollar-sign context.');
 const options=v=>({currencyContext:currencyContexts[v]||''});
 let a,b,abstentions=[];
 if(mode==='hybrid'){const x=hybridExtract(old,'old',options('old')),y=hybridExtract(next,'new',options('new'));a=x.claims;b=y.claims;abstentions=[...x.abstentions,...y.abstentions];}
 else {a=extractRules(old,'old',options('old'));b=extractRules(next,'new',options('new'));}
 return finishAnalysis({old,next,mode,a,b,abstentions,currencyContexts});
}
