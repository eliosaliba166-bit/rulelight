import {compareServices,compareSelectedClauses} from './semantic-engine.mjs';

export const logicExample={
 title:'Document logic preview',
 old:'For housing renewal, applicants must provide a passport or a driving licence.',
 next:'For housing renewal, applicants must provide a valid passport and a driving licence.\nFor housing renewal, applicants must not provide a bank statement.'
};

// Keep only source-grounded evidence and bounded symbolic outputs in the view.
// This preview never changes findings, review dispositions or completion.
export function semanticPreview(previous,proposed){
 const result=compareServices(previous,proposed);
 if(result.status==='inconclusive'){
  if(!result.previous?.rules.length&&!result.proposed?.rules.length)return null;
  return {status:'inconclusive',reason:result.reason};
 }
 if(!result.services?.length)return null;
 const services=result.services.map(({scope,result:r})=>{
  if(r.status!=='compared')return {scope,status:'inconclusive',reason:r.reason};
  const evidence=Object.fromEntries([['previous',r.previous],['proposed',r.proposed]].map(([side,parsed])=>
   [side,parsed.rules.map(rule=>rule.source)]));
  return {scope,status:'compared',relation:r.relation,witnesses:r.witnesses,domain:r.domain,evidence,caveat:r.caveat};
 });
 return {status:'grouped',services};
}
export function selectedSemanticPreview(previous,proposed,scopeConfirmed){
 const r=compareSelectedClauses(previous,proposed,scopeConfirmed);
 if(r.status!=='compared')return {status:'inconclusive',reason:r.reason};
 return {status:'grouped',services:[{scope:'Selected passages',status:'compared',
  relation:r.relation,witnesses:r.witnesses,domain:r.domain,caveat:r.caveat,
  evidence:{previous:r.previous.rules.map(x=>x.source),proposed:r.proposed.rules.map(x=>x.source)}}]};
}
