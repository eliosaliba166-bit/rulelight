import {deadlineCandidates} from './deadline-comparison.mjs';
import {deadlineScopeConflict} from './deadline-scope.mjs';

// Diagnostic coverage only. A candidate pair still needs a reviewer to select
// the service/cohort and confirm applicability. Gold labels never guide extraction.
export function reviewDiagnostics(pair,gold,result){
 const previous=pair.text_old,proposed=pair.text_new;
 const a=deadlineCandidates(previous),b=deadlineCandidates(proposed);
 const candidates=a.flatMap(x=>b.filter(y=>x.date!==y.date&&(!y.statedPrior||y.statedPrior===x.date)&&
  !deadlineScopeConflict({previous,proposed},x,y)).map(y=>({old:x.quote,next:y.quote,from:x.date,to:y.date})));
 const includes=(label,quote)=>typeof label==='string'&&!!label&&typeof quote==='string'&&label.includes(quote);
 const labels=gold.abstain_expected?[]:gold.changes;
 const deadline=labels.filter(c=>c.kind==='deadline').map(c=>({
  scope:c.scope,oldQuote:c.old_quote,newQuote:c.new_quote,
  candidatePair:candidates.some(x=>includes(c.old_quote,x.old)&&includes(c.new_quote,x.next))
 }));
 const removed=result.exceptionReview||[],added=result.addedExceptionReview||[];
 const exceptions=labels.filter(c=>['exception_removed','exception_changed'].includes(c.kind)).map(c=>({
  kind:c.kind,scope:c.scope,
  previousFlag:removed.some(x=>includes(c.old_quote,x.quote)),
  proposedFlag:added.some(x=>includes(c.new_quote,x.quote))
 }));
 return {id:pair.id,deadlineCandidates:{previous:a.length,proposed:b.length,pairs:candidates.length},
  deadline,exceptions,flags:{previous:removed.length,proposed:added.length}};
}
export function summarizeDiagnostics(rows){
 const deadlines=rows.flatMap(r=>r.deadline),exceptions=rows.flatMap(r=>r.exceptions);
 return {deadlineLabels:deadlines.length,deadlineWithCandidatePair:deadlines.filter(x=>x.candidatePair).length,
  exceptionLabels:exceptions.length,exceptionWithAnyFlag:exceptions.filter(x=>x.previousFlag||x.proposedFlag).length,
  scope:'Gold-quote-assisted candidate coverage only. Scope and applicability still require human confirmation; flags are not findings.'};
}
