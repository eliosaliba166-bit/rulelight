import {extractRules,scopeHint,sourceSegments,guardMixedRequirements,dollarCurrencies} from './core.mjs';
import {suggestLinks,resolveLinks} from './linking.mjs';
import {hybridExtract,reviewPriority,suggestAnnotation} from './ml.mjs';
import {possibleRemovedExceptions} from './exception-review.mjs';
import {deadlineTransitions} from './deadline-transitions.mjs';
import {compareExemptionBoundaries} from './exemption-transitions.mjs';
export function finishAnalysis({old,next,mode,a,b,abstentions=[]}){
   const guarded=guardMixedRequirements([...a,...b]);
   a=guarded.claims.filter(c=>c.version==='old');b=guarded.claims.filter(c=>c.version==='new');
   const coverage=[['old',old,a],['new',next,b]].flatMap(([version,text,claims])=>sourceSegments(text,version).filter(({quote,table,list})=>!claims.some(c=>c.quote===quote&&(!table||(c.scope===table.scope&&c.field===table.field&&c.value===table.value))&&(!list||(c.scope===list.scope&&c.field===list.field&&c.kind===list.kind)))).map(({quote,id,blocked,table,list})=>{
    const mixed=guarded.withheld.some(c=>c.version===version&&c.quote===quote);
    if(mixed)return {id:version+':'+id,version,quote,scopeHint:scopeHint(quote),reason:'A document conjunction and alternative need separate review',triage:null,priority:null,annotationSuggestion:null};
    const priority=mode==='hybrid'?reviewPriority(quote,blocked):null;
    return {id:version+':'+id,version,quote,scopeHint:table?.scope||list?.scope||scopeHint(quote),...(list?{contextQuote:list.contextQuote,scopeQuote:list.scopeQuote}:{}),...(table?{contextQuote:table.contextQuote,scopeQuote:table.scopeQuote,feeTypeHint:table.field.split(' ').slice(0,-1).join(' '),currencyHint:table.field.split(' ').at(-1),valueHint:table.value}:{}),reason:table?'A table value needs review':blocked?'Possible condition or exception':'No supported claim extracted; inspect manually',triage:priority?.hint||null,priority,annotationSuggestion:mode==='hybrid'?suggestAnnotation(quote,blocked):null};
   }));
   const claims=[...a,...b];
   const suggestions=suggestLinks(claims);
   const {findings,suppressedFindings,withheldForSource,withheldForTerminology}=resolveLinks(claims,coverage,suggestions);
   const exceptionReview=possibleRemovedExceptions(old,next);
   const statedDeadlines=[['previous',old],['proposed',next]].flatMap(([side,text])=>deadlineTransitions(text).map(c=>({...c,side})));
   const exemptionChanges=compareExemptionBoundaries(old,next);
   return {mode,abstentions,coverage,claims,findings,suppressedFindings,withheldForSource,withheldForTerminology,suggestions,exceptionReview,statedDeadlines,exemptionChanges};
}
export function analyzeStructured({old,next,mode,currencyContexts={}}){
 if(!['rules','hybrid'].includes(mode))throw Error('This mode requires the local server');
 if(typeof old!=='string'||typeof next!=='string'||!old.trim()||!next.trim()||old.length>16000||next.length>16000)throw Error('Both notices are required, max 16,000 characters each.');
 if(!currencyContexts||typeof currencyContexts!=='object'||Array.isArray(currencyContexts)||Object.keys(currencyContexts).some(k=>!['old','new'].includes(k))||['old','new'].some(k=>currencyContexts[k]!==undefined&&currencyContexts[k]!==''&&!dollarCurrencies.includes(currencyContexts[k])))throw Error('Choose a supported currency for each dollar-sign context.');
 const options=v=>({currencyContext:currencyContexts[v]||''});
 let a,b,abstentions=[];
 if(mode==='hybrid'){const x=hybridExtract(old,'old',options('old')),y=hybridExtract(next,'new',options('new'));a=x.claims;b=y.claims;abstentions=[...x.abstentions,...y.abstentions];}
 else {a=extractRules(old,'old',options('old'));b=extractRules(next,'new',options('new'));}
 return finishAnalysis({old,next,mode,a,b,abstentions});
}
