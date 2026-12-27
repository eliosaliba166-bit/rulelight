import {extractRules,scopeHint} from '../../core.mjs';
import {compareExemptionBoundaries} from '../../exemption-transitions.mjs';
import {deadlineCandidates} from '../../deadline-comparison.mjs';

const norm=s=>String(s||'').toLowerCase().trim().replace(/\s+/g,' ');
const reject=reason=>({accepted:false,reason});
// Proposals are accepted only when the quoted statements independently support
// the scope, type and values. A copied quote alone is insufficient.
export function verifyPairProposal(p,previous,proposed){
 if(!p||!['fee','document','exemption','deadline'].includes(p.kind)||
  typeof p.scope!=='string'||typeof p.oldQuote!=='string'||typeof p.newQuote!=='string'||
  !p.oldQuote||!p.newQuote||!previous.includes(p.oldQuote)||!proposed.includes(p.newQuote))return reject('source');
 const scope=norm(p.scope);
 if(!scope)return reject('scope');
 if(p.kind==='exemption'){
  const c=compareExemptionBoundaries(p.oldQuote,p.newQuote).find(x=>x.scope===scope);
  return c&&p.oldValue===c.previousBoundary&&p.newValue===c.proposedBoundary?{accepted:true,kind:p.kind,scope,oldValue:p.oldValue,newValue:p.newValue}:reject('exemption');
 }
 if(p.kind==='deadline'){
  if(!norm(p.oldQuote).includes(scope)||!norm(p.newQuote).includes(scope)||
   norm(scopeHint(p.oldQuote))!==scope||norm(scopeHint(p.newQuote))!==scope)return reject('scope');
  const a=deadlineCandidates(p.oldQuote),b=deadlineCandidates(p.newQuote);
  return a.length===1&&b.length===1&&p.oldValue===a[0].date&&p.newValue===b[0].date&&p.oldValue!==p.newValue?
   {accepted:true,kind:p.kind,scope,oldValue:p.oldValue,newValue:p.newValue}:reject('deadline');
 }
 const a=extractRules(p.oldQuote,'old').filter(c=>c.scope===scope),b=extractRules(p.newQuote,'new').filter(c=>c.scope===scope);
 for(const x of a)for(const y of b){
  if(x.field!==y.field||x.feeBasis!==y.feeBasis)continue;
  if(p.kind==='fee'&&x.kind==='amount'&&y.kind==='amount'&&x.value!==y.value&&
   p.field===x.field&&p.oldValue===x.value&&p.newValue===y.value&&!x.currencyUnspecified&&!y.currencyUnspecified)
   return {accepted:true,kind:p.kind,scope,field:x.field,oldValue:x.value,newValue:y.value};
  if(p.kind==='document'&&['required','optional'].includes(x.kind)&&['required','optional'].includes(y.kind)&&
   x.kind!==y.kind&&p.field===x.field&&p.oldValue===x.kind&&p.newValue===y.kind)
   return {accepted:true,kind:p.kind,scope,field:x.field,oldValue:x.kind,newValue:y.kind};
 }
 return reject('interpretation');
}
