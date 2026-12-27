import {reviewSignals} from './review-signals.mjs';
// Plain-text report for sharing a review with a colleague.
export function reviewReport(data){
 const line=v=>String(v??'').replace(/[\r\n]+/g,' ').trim();
 const out=['RULELIGHT — NOTICE REVIEW','Decision support only. Verify the complete notices and exceptions.',''];
 for(const [side,c] of Object.entries(data.sourceCitations||{}))out.push('Reviewer-supplied source: '+line(side)+' · '+line(c.url||'URL not supplied')+' · publication date '+line(c.date||'not supplied'));
 for(const s of data.exampleSources||[])out.push('Public example source: '+line(s.label)+' · '+line(s.url));
 if(data.reviewCompletion){const r=data.reviewCompletion;
  out.push('Review record: '+line(r.status),'Confirmed findings for follow-up: '+line(r.followUp));
  if(r.scope==='selected-excerpts')out.push('Scope: selected excerpts. Check the complete original notices and surrounding exceptions.');
  if(r.attestedAt)out.push('Human attestation: '+line(r.attestedAt));
  for(const b of r.blockers||[])out.push('Open '+line(b.type)+': '+line(b.label));
  out.push('Completion does not authorize publication.','');
 }
 for(const [side,source] of Object.entries(data.sourceImports||{})){
  out.push('Imported '+line(side)+': '+line(source.name),line(source.format),
   (source.section?'Normalized source text SHA-256: ':'Original file SHA-256: ')+line(source.sha256||'Unavailable'),
   ...(source.section?['Original selection lines '+line(source.section.line)+'–'+line(source.section.endLine)+
    ' · UTF-16 offsets '+line(source.section.start)+'–'+line(source.section.end)+' (end exclusive)',line(source.section.coordinateSystem)]:[]),
   ...(source.origin?[line(source.origin)]:[]),...(source.warnings||[]).map(line),'');
 }
 out.push('Findings: '+data.findings.length,'Unresolved source excerpts: '+data.coverage.length,
  'Unresolved terminology suggestions: '+(data.withheldForTerminology||0),'');
 out.push('Changed statements: '+(data.changedStatements||[]).length,'Surfacing is not interpretation.');
 for(const item of data.changedStatements||[])out.push('Statement '+line(item.kind)+' | priority '+item.priority+' | '+line(item.features.join(', ')),
  'Previous: '+line(item.old?.quote||'(none)'),'Proposed: '+line(item.next?.quote||'(none)'),
  'Review both notices and surrounding context.');
 for(const item of data.statedDeadlines||[]){out.push('Stated deadline transition | '+item.side+' | '+item.from+' → '+item.to,
  'Source: '+line(item.context),'Year basis: '+item.fromYearSource+' / '+item.toYearSource,
  'Check the full notice and scope. This is a single-source statement.');}
 for(const item of data.exemptionChanges||[]){out.push('Submission exemption '+line(item.changeKind)+' | '+line(item.scope),
  line(item.previousBoundary)+' → '+line(item.proposedBoundary),'Previous: '+line(item.old.quote),
  'Proposed: '+line(item.next.quote),'Verify the full notices.');}
 for(const item of data.exceptionReview||[]){out.push('Possible missing exception: '+line(item.quote),line(item.reason));}
 for(const item of data.addedExceptionReview||[]){out.push('Possible added exception: '+line(item.quote),line(item.reason));}
 for(const signal of reviewSignals(data)){
  const decision=data.signalReviews?.[signal.id];
  out.push('Prompt review | '+signal.kind+' | '+line(decision?.disposition||'pending'),
   ...signal.quotes.map(([side,quote])=>line(side)+': '+line(quote)),'Reason: '+line(decision?.note),'');
 }
 for(const h of data.withheldForSource||[]){
  out.push('Finding withheld | '+line(h.scope)+' | '+line(h.field),line(h.reason));
  for(const id of h.coverageIds||[]){const c=data.coverage.find(x=>x.id===id);if(c)out.push('Qualifying source: '+line(c.quote));}
  out.push('');
 }
 for(const d of data.documentChanges||[]){
  out.push('Document summary | '+line(d.scope)+(d.incomplete?' | Incomplete evidence':''));
  for(const c of d.changes)out.push(line(c.type)+' | '+line(c.label),
   ...c.old.map(x=>'Previous: '+line(x.quote)),...c.next.map(x=>'Proposed: '+line(x.quote)));
  out.push('');
 }
 for(const f of data.findings){
  const review=data.reviews?.[f.id];
  out.push(line(f.type)+' | '+line(f.scope)+' | '+line(f.field),line(f.effect),
   'Disposition: '+line(review?.disposition||'pending'),'Note: '+line(review?.note));
  if(f.impact)out.push('Impact preview: '+line(f.impact.summary)+' | Check the full notices.');
  for(const row of f.impact?.rows||[])out.push('Option: '+line(row.option)+' | Previous: '+line(row.previous)+' | Proposed: '+line(row.proposed));
  for(const [label,claims] of [['Previous',f.old],['Proposed',f.next]]){
   for(const c of claims||[]){
    out.push(label+' evidence: '+[c.scopeQuote,c.contextQuote,c.sourceColumn?c.sourceColumn+' · '+c.value+' '+c.field.split(' ').at(-1):null,c.quote].filter(Boolean).map(line).join(' | '));
    if(c.currencySource)out.push(label+' currency: '+line(c.field.split(' ').at(-1))+' supplied by reviewer');
    for(const q of c.scopeEvidence||[])out.push(label+' supporting scope statement: '+line(q));
   }
  }
  out.push('');
 }
 for(const brief of Object.values(data.updateBriefs||{})){
  out.push('Guidance update brief | Draft only',line(brief.title),'Scope: '+line(brief.scope),
   'Review reason: '+line(brief.reviewNote),'Editable replacement: '+line(brief.replacement));
  if(brief.changeNote)out.push('Draft change note: '+line(brief.changeNote));
  if(brief.userImpact)out.push('Reviewer-described user impact: '+line(brief.userImpact));
  out.push('Owner role: '+line(brief.ownerRole||'Unassigned'),'Acceptance check: '+line(brief.acceptanceCheck||'Pending'));
  for(const claim of brief.previous||[])out.push('Previous source: '+[claim.scopeQuote,claim.contextQuote,claim.sourceColumn,claim.quote,...(claim.scopeEvidence||[])].filter(Boolean).map(line).join(' | '));
  const proposed=brief.proposed||{};
  out.push('Proposed source: '+[proposed.scopeQuote,proposed.contextQuote,proposed.sourceColumn,proposed.quote,...(proposed.scopeEvidence||[])].filter(Boolean).map(line).join(' | '));
  for(const question of brief.questions||[])out.push('Open question: '+line(question));
  out.push('Publication authorized: no','');
 }
 for(const brief of Object.values(data.staleUpdateBriefs||{}))
  out.push('Earlier guidance draft | Needs reconfirmation',line(brief.title),
   'Retained for recovery only. '+line(brief.replacement),'');
 for(const item of data.coverage){
  const review=data.coverageReviews?.[item.id];
  out.push('Source review | '+line(item.version),line(item.quote),
   ...(item.qualifiesPreviousQuote?['Nearby fee statement: '+line(item.qualifiesPreviousQuote)]:[]),
   'Disposition: '+line(review?.disposition||'pending'),'Note: '+line(review?.note),'');
 }
 for(const pair of data.wordingChanges||[])
  out.push('Unverified wording comparison', 'Previous: '+line(pair.old.quote),
   'Proposed: '+line(pair.next.quote),'');
 if(data.semanticPreview){
  const preview=data.semanticPreview;
  out.push('Document logic preview | Bounded symbolic comparison only');
  if(preview.status==='inconclusive')out.push('Inconclusive: '+line(preview.reason));
  for(const service of preview.services||[]){
   out.push(line(service.scope)+' | '+line(service.relation||service.status));
   if(service.reason)out.push(line(service.reason));
   if(service.caveat)out.push(line(service.caveat));
   for(const [side,sources] of Object.entries(service.evidence||{}))
    for(const source of sources)out.push(line(side)+' source: '+line(source.quote));
   for(const [direction,w] of Object.entries(service.witnesses||{}))
    out.push(line(direction)+' | Present: '+line(w.documents.join(', ')||'none')+' | Conditions: '+line(w.conditions.join(', ')||'none'));
  }
  out.push('');
 }
 for(const pair of data.sourcePairs||[]){
  out.push('Human source comparison | '+line(pair.relation),'Scope confirmed by reviewer',
   'Previous: '+line(pair.old.quote),'Proposed: '+line(pair.next.quote),'Reason: '+line(pair.note));
  if(pair.draft)out.push('Guidance draft | '+line(pair.draft.title),line(pair.draft.replacement),
   'Owner role: '+line(pair.draft.ownerRole||'Unassigned'),'Acceptance check: '+line(pair.draft.acceptanceCheck||'Pending'),'Publication authorized: no');
  for(const [side,item] of [['Previous',pair.old],['Proposed',pair.next]])
   for(const q of [item.scopeQuote,item.contextQuote].filter(Boolean))out.push(side+' context: '+line(q));
  out.push('');
 }
 if(data.feeSchedulePreview){
  const p=data.feeSchedulePreview;
  out.push('Fee schedule evidence preview | Unreviewed',line(p.caveat));
  for(const pair of p.pairs){
   out.push(line(pair.proposed.scope)+' | '+line(pair.proposed.channel)+' | £'+pair.previous.amount.toFixed(2)+' → £'+pair.proposed.amount.toFixed(2));
   for(const side of ['previous','proposed']){
    const e=pair[side].evidence;
    for(const s of [...e.headingPath,e.header,e.row,...e.notes].filter(Boolean))out.push(line(side)+' line '+s.line+' | '+line(s.quote));
   }
  }
  out.push('Unmatched cells: '+p.unmatched.length,'Withheld cells: '+(p.withheld.previous.length+p.withheld.proposed.length));
  for(const [label,side,cell] of [...p.unmatched.map(u=>['Unmatched',u.side,u.cell]),
   ...['previous','proposed'].flatMap(side=>p.withheld[side].map(cell=>['Withheld',side,cell]))]){
   out.push(label+' | '+line(side)+' | '+line(cell.scope)+' | '+line(cell.channel)+' | £'+cell.amount.toFixed(2));
   for(const s of [...cell.evidence.headingPath,cell.evidence.header,cell.evidence.row,...cell.evidence.notes].filter(Boolean))
    out.push('Line '+s.line+' | '+line(s.quote));
   if(cell.missingNotes.length)out.push('Missing note markers: '+line(cell.missingNotes.join(', ')));
  }
  for(const side of ['previous','proposed'])for(const issue of p.issues[side])out.push(line(side)+' | '+line(issue));
  out.push('No fee applicability decision was recorded.','');
 }
 if(data.deadlineComparisonReview){
  const d=data.deadlineComparisonReview;
  out.push('Deadline comparison | Reviewer-confirmed scope',line(d.scope),
   line(d.previous.date)+' → '+line(d.proposed.date)+' | '+line(d.calendarDays)+' calendar days',
   'Time comparison unresolved. Check full notices, exceptions and time zones.');
  for(const side of ['previous','proposed']){
   out.push(line(side)+' line '+line(d[side].line)+' | '+line(d[side].context));
   if(d[side].yearSource==='reviewer-declared')out.push('Year supplied by reviewer from full source: '+line(d[side].date.slice(0,4)));
  }
  out.push('');
 }
 if(data.registrationWindowReview){
  const w=data.registrationWindowReview;
  out.push('Registration window | Reviewer-confirmed scope',line(w.scope));
  for(const [role,pair] of Object.entries(w.events)){
   out.push(line(role)+' | '+line(pair.previous.date)+' → '+line(pair.proposed.date)+
    ' | '+line(pair.calendarDays)+' calendar days | Time: '+line(pair.timeComparison));
   for(const side of ['previous','proposed']){
    out.push(line(side)+' line '+line(pair[side].line)+' | '+line(pair[side].context.quote));
    if(pair[side].yearSource)out.push(line(side)+' year: '+line(w.years?.[role]?.[side])+' supplied by reviewer');
   }
  }
  out.push('Check complete notices and time zones. This comparison creates no policy finding.','');
 }
 for(const lab of data.decisionLabs||[]){
  out.push('Reviewer-authored document test | '+line(lab.scope),'Reason: '+line(lab.note),
   'Symbolic result: '+line(lab.result.relation),line(lab.result.caveat));
  for(const side of ['previous','proposed']){
   const model=lab.model[side];
   for(const m of model.rules||[model]){
    out.push(line(side)+' model: '+line(m.mode)+' '+line(m.operator)+' | '+m.documents.map(line).join(', '));
    if(m.condition)out.push('Condition: '+line(m.condition.negated?'not ':'')+line(m.condition.name));
   }
   for(const source of lab.sources[side])out.push('Line '+source.line+' | '+source.headingPath.map(line).join(' / ')+' | '+line(source.quote));
  }
  for(const [direction,w] of Object.entries(lab.result.witnesses))
   out.push(line(direction)+' | Present: '+line(w.documents.join(', ')||'none')+' | Conditions: '+line(w.conditions.join(', ')||'none'));
  out.push('');
 }
 for(const item of Object.values(data.excludedSourceExcerpts||{}))
  out.push('Excluded | '+line(item.version),line(item.quote),'Reason: '+line(item.reason),'');
 for(const c of Object.values(data.manualAnnotations||{})){
  out.push('Human annotation | '+line(c.version)+' | '+line(c.scope)+' | '+line(c.field),
   'Interpretation: '+line(c.kind)+(c.kind==='amount'?' '+line(c.value):''),'Source: '+line(c.quote));
  for(const q of c.scopeEvidence||[])out.push('Supporting scope statement: '+line(q));
  if(c.scopeQuote)out.push('Service heading: '+line(c.scopeQuote));
  if(c.contextQuote)out.push('Context: '+line(c.contextQuote));
  out.push('');
 }
 for(const s of data.suggestions||[]){
  const decision=(data.links||[]).some(l=>l.id===s.id)?'Linked':(data.rejectedLinks||[]).includes(s.id)?'Different items':null;
  out.push((decision?'Terminology decision | '+decision:'Terminology candidate')+' | '+line(s.scope),line(s.oldField)+' / '+line(s.newField),
   'Previous evidence: '+line(s.oldQuote),'Proposed evidence: '+line(s.newQuote),'');
 }
 out.push('Review the original notices for context. This report does not determine eligibility.');
 return out.join('\n')+'\n';
}
