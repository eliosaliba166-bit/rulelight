import {STATIC_DEMO} from './static-config.mjs';
import {validateSourceCitations} from './source-citations.mjs';
import {analyzeStructured} from './analysis-engine.mjs';
import {samples} from './core.mjs';
import {resolveLinks,suggestLinks} from './linking.mjs';
import {buildManualClaim,buildCoverageExclusion} from './manual.mjs';
import {diffQuotes,quoteLocations,reviewWordingChanges} from './diff.mjs';
import {restoreFindingNotes,restoreDecisions,reconcileComparison} from './restore.mjs';
import {reviewReport} from './report.mjs';
import {scenarioFacts,restoreScenario} from './scenario.mjs';
import {findDocumentWitnesses,buildDocumentTestSuite} from './witness.mjs';
import {importNoticeHtml} from './html-import.mjs';
import {documentDeltas,contextualReviewHints} from './document-delta.mjs';
import {documentReviewPairs} from './document-alignment.mjs';
import {runDocumentSuite} from './regression-core.mjs';
import {assessReview} from './review-completion.mjs';
import {signalId,restoreSignalReviews} from './review-signals.mjs';
import {buildEvidenceLineage,verifyEvidenceLineage} from './evidence-lineage.mjs';
import {createPolicyCheck,runPolicyCheck} from './policy-regression.mjs';
import {buildSourcePair,buildSourcePairDraft,currentSourcePairs,restoreSourcePairs} from './source-pairs.mjs';
import {logicExample,semanticPreview,selectedSemanticPreview} from './semantic-review.mjs';
import {noticeNavigation,matchingSourceNavigation} from './notice-map.mjs';
import {indexSourceOccurrences,findSourceOccurrence} from './source-location.mjs';
import {restoreDecisionLabs} from './decision-lab.mjs';
import {decisionLabPanel} from './decision-lab-ui.mjs';
import {feeSchedulePreview} from './fee-schedule-review.mjs';
import {feeSchedulePanel} from './fee-schedule-ui.mjs';
import {registrationWindowPanel} from './registration-window-ui.mjs';
import {restoreRegistrationWindow} from './registration-window.mjs';
import {deadlineComparisonPanel} from './deadline-comparison-ui.mjs';
import {restoreDeadlineComparison} from './deadline-comparison.mjs';
import {restoreUpdateBrief} from './update-brief.mjs';
import {updateBriefPanel} from './update-brief-ui.mjs';
import {assessBriefContext} from './update-brief-context.mjs';
import {evidenceFinderPanel} from './evidence-finder-ui.mjs';
import {rank,baseline} from './evidence-ranker.mjs';
import {EVIDENCE_MODEL} from './evidence-ranker-model.mjs';
import {matchesEvidencePassage} from './evidence-passages.mjs';
import {sectionPickerPanel} from './section-picker-ui.mjs';
import {SECTION_FORMAT,EDITED_SECTION_FORMAT,markSectionEdited,restoreSectionSource} from './section-provenance.mjs';
const $=id=>document.getElementById(id);
let result=null, reviews={}, coverageReviews={}, acceptedLinks=[], rejectedLinks=[], manualClaims={}, excludedCoverage={};
let importedSources={};
let scenario={scope:'',available:[],budget:'',currency:''};
let queueOrder='suggested';
let lastFindings=[],lastSuggestions=[],comparisonNotice='';
let attestation=null;
let redlineCache=null,redlineOpen=false;
let signalReviews={};
let sourcePairs=[],sourcePairDraftEdits={},decisionLabs=[],updateBriefs={},labDraft=null;
let briefPanels=[],briefNeedsReview=new Set();
let evidenceSearch={};
let findingPage=0,showFindingPage=()=>{};
let manualFormDrafts={},exclusionFormDrafts={};
function revealFindingTarget(node){if(node?.dataset.findingPage!==undefined)showFindingPage(Number(node.dataset.findingPage));}
let windowReview=null;
let deadlineReview=null;
function refreshBriefPanels(){for(const panel of briefPanels)panel.refresh();}
const labels={conflict:'Conflicting current instructions','baseline-conflict':'Previous notice conflicts',changed:'Requirement changed',added:'Newly found requirement','not-found':'Absent from extracted notice','policy-review':'Document wording needs review'};
function clearCitation(id){for(const field of ['url','date'])$(id+'-source-'+field).value='';}
function readCitations(){return validateSourceCitations(Object.fromEntries([['old','previous'],['next','proposed']].map(([id,side])=>[side,{url:$(id+'-source-url').value,date:$(id+'-source-date').value}])));}
function setCitations(citations){for(const [id,side] of [['old','previous'],['next','proposed']])for(const field of ['url','date'])$(id+'-source-'+field).value=citations[side]?.[field]||'';}
function resetScenario(){scenario={scope:'',available:[],budget:'',currency:''};}
function invalidate(){manualFormDrafts={};exclusionFormDrafts={};findingPage=0;redlineCache=null;redlineOpen=false;signalReviews={};renderSampleSources();windowReview=null;deadlineReview=null;for(const id of ['old','next'])if(importedSources[id]&&importedSources[id].text!==$(id).value){
 const edited=markSectionEdited(importedSources[id],$(id).value);if(edited)importedSources[id]=edited;else delete importedSources[id];
}renderSectionStatus();result=null;attestation=null;sourcePairs=[];sourcePairDraftEdits={};decisionLabs=[];updateBriefs={};briefNeedsReview=new Set();briefPanels=[];evidenceSearch={};labDraft=null;reviews={};coverageReviews={};acceptedLinks=[];rejectedLinks=[];manualClaims={};excludedCoverage={};lastFindings=[];lastSuggestions=[];comparisonNotice='';queueOrder='suggested';resetScenario();$('export').disabled=true;$('report').disabled=true;$('findings').replaceChildren();$('status').textContent='Inputs changed. Analyze again to review current evidence.';}
function renderSectionStatus(){
 const box=$('section-status');if(!box)return;box.replaceChildren();
 for(const id of ['old','next']){
  const source=importedSources[id];if(![SECTION_FORMAT,EDITED_SECTION_FORMAT].includes(source?.format))continue;
  const row=el('div',undefined,'section-reference');const side=id==='old'?'Previous':'Proposed';
  row.append(el('p',side+' uses '+(source.format===EDITED_SECTION_FORMAT?'an edited section':'a selected section')+
   ' of '+source.name+' · original lines '+source.section.line+'–'+source.section.endLine+'. Surrounding context is excluded.','hint'));
  const clear=el('button','Remove '+side.toLowerCase()+' section reference','secondary');clear.type='button';
  clear.addEventListener('click',()=>{delete importedSources[id];invalidate();$('file-status').textContent='Section reference removed. The editor is now treated as independent text.';});
  row.append(clear);box.append(row);
 }
}
function sourceImportRecord(){
 const out={};for(const id of ['old','next'])if(importedSources[id]?.text===$(id).value){
  const {text,...metadata}=importedSources[id];out[id==='old'?'previous':'proposed']=metadata;
 }return out;
}
function matchingPublicSources(){
 const s=samples.publicGrant;
 return $('old').value===s.old&&$('next').value===s.next?s.sources:null;
}
function renderSampleSources(){
 const box=$('sample-source');if(!box)return;
 const sources=matchingPublicSources();box.replaceChildren();box.hidden=!sources;
 if(!sources)return;
 box.append(document.createTextNode('Public sources · '));
 for(const [i,s] of sources.entries()){
  if(i)box.append(document.createTextNode(' · '));
  const a=document.createElement('a');a.href=s.url;a.textContent=s.label;a.target='_blank';a.rel='noopener noreferrer';box.append(a);
 }
}
function load(){clearCitation('old');clearCitation('next');const s=$('sample').value==='logic'?logicExample:samples[$('sample').value];importedSources={};$('old').value=s.old;$('next').value=s.next;$('old-currency').value='';$('next-currency').value='';$('old-file').value='';$('next-file').value='';$('file-status').textContent='';invalidate();}
$('sample').addEventListener('change',load);
$('load-change-table').addEventListener('click',()=>{
 const text=$('change-table').value.trim();
 if(!text||text.length>16000){$('file-status').textContent='Enter a table of at most 16,000 characters.';return;}
 importedSources={};clearCitation('old');clearCitation('next');$('old').value=text;$('next').value=text;$('old-currency').value='';$('next-currency').value='';invalidate();
 $('file-status').textContent='Table loaded into both notices. Analyze to compare the current and dated fee columns.';
});
for(const id of ['old','next'])$(id+'-file').addEventListener('change',async event=>{
 const file=event.target.files[0];if(!file)return;
 const initial=$(id).value;
 try{
  const html=/\.html?$/i.test(file.name);
  if((!html&&!/\.txt$/i.test(file.name))||file.size>(html?256000:64000))throw Error('Choose a .txt under 64 KB or .html under 256 KB.');
  const bytes=await file.arrayBuffer();
  let text=new TextDecoder().decode(bytes).replace(/^\uFEFF/,'');let warnings=[],sha256=null;
  if(html){const converted=importNoticeHtml(text);text=converted.text;warnings=converted.warnings;}
  if(html&&globalThis.crypto?.subtle)try{
   const digest=await crypto.subtle.digest('SHA-256',bytes);
   sha256=[...new Uint8Array(digest)].map(b=>b.toString(16).padStart(2,'0')).join('');
  }catch{}
  if(text.length>16000)throw Error('Notice exceeds 16,000 characters.');
  if($(id).value!==initial)throw Error('Notice changed while loading. Load the file again.');
  delete importedSources[id];clearCitation(id);$(id).value=text;$(id+'-currency').value='';invalidate();$('file-status').textContent='Loaded '+file.name+' into the '+(id==='old'?'previous':'proposed')+' notice.'+(html?' HTML was converted to editable text. Check headings, footnotes and tables. '+warnings.join(' '):'');
  if(html)importedSources[id]={text,name:file.name,sha256,format:'HTML converted to editable text',warnings};
 }catch(e){event.target.value='';$('file-status').textContent=e.message;}
});
for(const id of ['old','next','model','mode','old-currency','next-currency'])$(id).addEventListener('input',()=>{if(id==='old'||id==='next'){$(id+'-currency').value='';clearCitation(id);}invalidate();$('modelwrap').hidden=$('mode').value!=='local-ai';});
for(const id of ['old','next'])for(const field of ['url','date'])$(id+'-source-'+field).addEventListener('input',invalidate);
function el(tag,text,cls){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;}
const countLabel=(n,singular,plural=singular+'s')=>n+' '+(n===1?singular:plural);
const sourceIndexes={};
function sourceIndex(version){
 const text=$(version==='old'?'old':'next').value;
 if(sourceIndexes[version]?.text!==text)sourceIndexes[version]={text,index:indexSourceOccurrences(text,version)};
 return sourceIndexes[version].index;
}
function sourceOccurrence(version,id,quote){
 return findSourceOccurrence(sourceIndex(version),id,quote);
}
function sourceDescription(version,id,quote){
 const item=sourceOccurrence(version,id,quote);
 return item?['Line '+item.line,...item.headingPath].join(' · '):'Source location unavailable';
}
function sourceLocator(version,quote,id){
 const editor=$(version==='old'?'old':'next'),locations=quoteLocations(editor.value,quote);
 if(id){
  const occurrence=sourceOccurrence(version,id,quote);if(!occurrence)return null;
  const button=el('button','Locate line '+occurrence.line+' in '+(version==='old'?'previous':'proposed')+' notice','secondary');
  button.type='button';button.addEventListener('click',()=>{
   const current=sourceOccurrence(version,id,quote);if(!current)return;
   editor.focus();editor.setSelectionRange(current.start,current.end);
  });return button;
 }
 if(!locations.length)return null;
 let index=0;const name=version==='old'?'previous':'proposed';
 const button=el('button',locations.length===1?'Locate in '+name+' notice':'Locate next occurrence (1 of '+locations.length+')','secondary');
 button.type='button';button.addEventListener('click',()=>{
  const current=quoteLocations(editor.value,quote);if(!current.length)return;
  const at=current[index%current.length];editor.focus();editor.setSelectionRange(at.start,at.end);
  index++;if(current.length>1)button.textContent='Locate next occurrence ('+(index%current.length+1)+' of '+current.length+')';
 });return button;
}
function scheduleLocator(side,span){
 const editor=$(side==='previous'?'old':'next');
 if(editor.value.slice(span.start,span.end)!==span.quote)return null;
 const button=el('button','Locate line '+span.line+' in '+side+' notice','secondary');button.type='button';
 button.addEventListener('click',()=>{
  if(editor.value.slice(span.start,span.end)!==span.quote)return;
  editor.focus();editor.setSelectionRange(span.start,span.end);
 });return button;
}
function reviewControl(store,id,options){
 const wrap=el('div',undefined,'review-controls'),label=el('label','Human disposition','review'),sel=el('select');
 for(const [v,t] of options){const o=el('option',t);o.value=v;sel.append(o);}
 const noteLabel=el('label','Review note','review'),note=el('textarea');note.rows=2;note.maxLength=1000;
 if(!store[id])store[id]={disposition:options[0][0],note:''};
 sel.value=store[id].disposition;note.value=store[id].note;
 sel.addEventListener('change',()=>{store[id].disposition=sel.value;refreshReadiness();refreshBriefPanels();});
 note.addEventListener('input',()=>{store[id].note=note.value;refreshReadiness();refreshBriefPanels();});
 label.append(sel);noteLabel.append(note);wrap.append(label,noteLabel);return wrap;
}
function prepare(data){
 const claims=[...data.claims,...Object.values(manualClaims)];
 const coverage=data.coverage.filter(item=>!manualClaims[item.id]&&!excludedCoverage[item.id]);
 return {...data,claims,coverage,suggestions:suggestLinks(claims)};
}
function currentReview(){
 const data=prepare(result);
 return {...data,sourceCitations:result.sourceCitations||{},...resolveLinks(data.claims,data.coverage,data.suggestions,acceptedLinks,rejectedLinks),
  semanticPreview:semanticPreview(result.notices.previous,result.notices.proposed),
  feeSchedulePreview:feeSchedulePreview(result.notices.previous,result.notices.proposed)};
}
// Retain older editorial text for recovery, clearly separated from current drafts.
function briefExport(data){
 const active={},stale={};
 for(const [id,brief] of Object.entries(updateBriefs)){
  const finding=data.findings.find(f=>f.id===id);
  const current=!briefNeedsReview.has(id)&&finding&&assessBriefContext(finding,{...data,reviews,sourcePairs}).ready?
   restoreUpdateBrief(brief,finding,reviews[id],result.notices):null;
  if(current)active[id]=current;
  else if(restoreUpdateBrief(brief,brief.findingSnapshot,brief.reviewSnapshot,result.notices))stale[id]=brief;
 }
 return {updateBriefs:active,staleUpdateBriefs:stale};
}
function completionSnapshot(data){
 return JSON.stringify([result.notices,result.mode,result.model,result.currencyContexts,result.sourceImports,result.sourceCitations,data.changedStatements,data.claims,data.coverage,
  data.suggestions,data.links,data.rejectedLinks,data.findings,reviews,coverageReviews,signalReviews,manualClaims,excludedCoverage,sourcePairs,decisionLabs,windowReview,deadlineReview,updateBriefs,[...briefNeedsReview].sort()]);
}
function completionRecord(data){
 const assessment=assessReview({...data,reviews,sourcePairs,signalReviews,deadlineReview,registrationWindowReview:windowReview}),signature=completionSnapshot(data);
 if(attestation&&attestation.signature!==signature)attestation=null;
 const sections=Object.values(result.sourceImports||{}).some(s=>[SECTION_FORMAT,EDITED_SECTION_FORMAT].includes(s.format));
 return {status:attestation&&assessment.canAttest?'completed':assessment.canAttest?'awaiting-attestation':'draft',
  blockers:assessment.blockers,followUp:assessment.followUp,attestedAt:attestation&&assessment.canAttest?attestation.at:null,
  ...(sections?{scope:'selected-excerpts'}:{})};
}
function refreshReadiness(){
 const panel=$('review-completion');if(!panel||!result)return;
 const data=currentReview(),record=completionRecord(data);panel.replaceChildren();
 panel.append(el('p','REVIEW RECORD','eyebrow'),el('h3',record.status==='completed'?'Review record completed':record.status==='awaiting-attestation'?'Ready for human attestation':'Review still open'));
 panel.append(el('p',record.followUp+' confirmed finding'+(record.followUp===1?'':'s')+' for follow-up. Completing this record does not authorize publication.','hint'));
 const selectedScope=Object.values(result.sourceImports||{}).some(s=>[SECTION_FORMAT,EDITED_SECTION_FORMAT].includes(s.format));
 if(selectedScope)panel.append(el('p','This record covers selected excerpts. Check the complete original notices and all surrounding exceptions.','effect'));
 if(record.blockers.length){
  panel.append(el('p',countLabel(record.blockers.length,'item')+' to resolve before completing the record.','effect'));
  const disclosure=el('details'),list=el('ul');disclosure.append(el('summary','Show items to resolve'));
  for(const b of record.blockers){
   const row=el('li'),target=b.type==='source'?'coverage-'+b.id:b.type==='terminology'?'link-'+b.id:b.type==='signal'?'signal-'+b.id:b.type==='evidence'?null:'finding-'+b.id;
   if(target){
    const finding=['finding','note'].includes(b.type)?data.findings.find(f=>f.id===b.id):null;
    const context=finding?finding.scope+' · '+finding.field:b.type==='source'?sourceDescription(
     data.coverage.find(c=>c.id===b.id)?.version,b.id,data.coverage.find(c=>c.id===b.id)?.quote):'';
    const jump=el('button',b.label+(context?' · '+context:''),'secondary');jump.type='button';jump.addEventListener('click',()=>{
    const node=$(target);if(!node)return;revealFindingTarget(node);for(let p=node.parentElement;p;p=p.parentElement)if(p.tagName==='DETAILS')p.open=true;
    node.scrollIntoView({block:'center'});node.focus();
   });row.append(jump);}else row.textContent=b.label;
   list.append(row);
  }disclosure.append(list);panel.append(disclosure);return;
 }
 if(record.status==='completed'){
  panel.append(el('p','Attested '+record.attestedAt+'. Export the record to retain this decision.','effect'));return;
 }
 const label=el('label','','check-label'),check=el('input');check.type='checkbox';
 label.append(check,document.createTextNode(selectedScope?'I reviewed the selected excerpts and checked both complete original notices, including exceptions and follow-up items.':'I reviewed both complete notices, including exceptions and follow-up items.'));
 const button=el('button','Complete review record','secondary');button.type='button';button.disabled=true;
 check.addEventListener('change',()=>button.disabled=!check.checked);
 button.addEventListener('click',()=>{
  if(!check.checked)return;const current=currentReview();if(!assessReview({...current,reviews,signalReviews,deadlineReview,registrationWindowReview:windowReview}).canAttest)return;
  attestation={signature:completionSnapshot(current),at:new Date().toISOString()};refreshReadiness();
 });panel.append(label,button);
}
function resetComparison(){
 const current=prepare(result);
 const kept=reconcileComparison({findings:lastFindings,suggestions:lastSuggestions,reviews,
  accepted:acceptedLinks,rejected:rejectedLinks},current,resolveLinks);
 reviews=kept.reviews;acceptedLinks=kept.accepted;rejectedLinks=kept.rejected;
 comparisonNotice=kept.dropped?kept.dropped+' decision(s) need review again because the source evidence changed.':'';
 resetScenario();
}
function scenarioPanel(data){
 const scopes=[...new Set(data.claims.map(c=>c.scope))].sort();if(!scopes.length)return null;
 const panel=el('details',undefined,'scenario-panel');panel.append(el('summary','Explore a fictional applicant'));
 panel.open=!!scenario.used;
 panel.addEventListener('toggle',()=>{if(panel.open)scenario.used=true;});
 const body=el('div',undefined,'scenario-body');panel.append(body);
 panel.append(el('p','Illustration uses extracted statements only. Unreviewed or conditional wording may change the result. This does not determine eligibility.','hint'));
 if(data.coverage.length||data.withheldForTerminology){
  const warning=el('p','Incomplete evidence. Review '+data.coverage.length+' source excerpts and resolve '+(data.withheldForTerminology||0)+' withheld findings before relying on this illustration.','effect');
  warning.setAttribute('role','status');panel.append(warning);
 }
 if(!scopes.includes(scenario.scope))scenario.scope=scopes[0];
 function draw(){
  body.replaceChildren();
  const scopeLabel=el('label','Service or scope','review'),select=el('select');
  for(const scope of scopes){const opt=el('option',scope);opt.value=scope;select.append(opt);}select.value=scenario.scope;
  select.addEventListener('change',()=>{resetScenario();scenario.scope=select.value;draw();});scopeLabel.append(select);body.append(scopeLabel);
  let facts=scenarioFacts(data.claims,data.links,scenario.scope,scenario.available);
  const checks=el('fieldset',undefined,'scenario-docs');checks.append(el('legend','Documents the fictional applicant has'));
  if(!facts.documents.length)checks.append(el('p','No document claims extracted for this scope.'));
  const output=el('div',undefined,'scenario-output');
  const update=()=>{
   output.replaceChildren();
   if(data.withheldForSource?.some(h=>h.scope===scenario.scope)){
    output.append(el('p','This scope has a qualifying source statement. Resolve it before interpreting a fictional applicant.','effect'));return;
   }
   const budget=scenario.budget===''?null:Number(scenario.budget);
   facts=scenarioFacts(data.claims,data.links,scenario.scope,scenario.available,budget,scenario.currency,data.coverage);
   for(const [version,title] of [['old','Previous notice'],['new','Proposed notice']]){
    const side=facts.sides[version],card=el('article',undefined,'scenario-side');card.append(el('strong',title));
    if(!side.known)card.append(el('p','No supported statements for this scope.'));
    else{
     if(side.documentBlocked||side.uncertain.length)card.append(el('p','Document comparison withheld until unresolved wording or limits are reviewed.','hint'));
     else if(!side.documentKnown)card.append(el('p','No document statements extracted.','hint'));
     else{
      card.append(el('p',side.missing.length+' extracted required document'+(side.missing.length===1?'':'s')+' unavailable'));
      if(side.missing.length)card.append(el('p',side.missing.map(x=>x.field).join(', '),'hint'));
     }
     if(side.uncertain.length)card.append(el('p','Document conflicts, quantities or date limits need review.','hint'));
     card.append(el('p',side.feeAmbiguous?'Multiple fee types need review':side.feeConflict?'Conflicting fee statements':side.fee?'Extracted fee '+side.fee.value+' '+side.fee.currency+(side.fee.basis?' per '+side.fee.basis:''):'Fee not extracted'));
     if(side.fee?.basis&&side.fee.basis!=='application')card.append(el('p','Budget comparison needs a matching unit.','hint'));
     if(side.budgetBlocked)card.append(el('p','Budget comparison withheld while source excerpts remain unresolved.','hint'));
     if(side.budgetGap!==null)card.append(el('p',side.budgetGap?'Extracted fee shortfall '+side.budgetGap+' '+scenario.currency:'Extracted fee is within the example budget','effect'));
     const quotes=el('details',undefined,'scenario-quotes');quotes.append(el('summary','Source evidence'));
     for(const q of [...side.required.flatMap(r=>r.quotes),...side.uncertainQuotes,...(side.fee?.quotes||[])])quotes.append(el('p',q));
     card.append(quotes);
    }
    output.append(card);
   }
  };
  for(const field of facts.documents){
   const label=el('label','', 'check-label'),input=el('input');input.type='checkbox';input.checked=scenario.available.includes(field);
   input.addEventListener('change',()=>{scenario.available=input.checked?[...scenario.available,field]:scenario.available.filter(x=>x!==field);update();});
   label.append(input,document.createTextNode(field));checks.append(label);
  }
  body.append(checks);
  if(facts.currencies.length){
   const money=el('div',undefined,'scenario-budget'),label=el('label','Example budget','review'),input=el('input');
   input.type='number';input.min='0';input.step='0.01';input.value=scenario.budget;input.placeholder='Optional';
   input.addEventListener('input',()=>{scenario.budget=input.value;update();});label.append(input);
   const currencyLabel=el('label','Currency','review'),currency=el('select');
   if(!facts.currencies.includes(scenario.currency))scenario.currency=facts.currencies[0];
   for(const code of facts.currencies){const opt=el('option',code);opt.value=code;currency.append(opt);}currency.value=scenario.currency;
   currency.addEventListener('change',()=>{scenario.currency=currency.value;update();});currencyLabel.append(currency);money.append(label,currencyLabel);body.append(money);
  }
  const witnessPanel=el('section',undefined,'witness-panel');
  const find=el('button','Find contrasting document sets','secondary');
  const results=el('div',undefined,'witness-results');
  const suiteButton=el('button','Build document regression tests','secondary');
  const suiteResults=el('div',undefined,'suite-results');
  const unresolved=()=>data.coverage.length>0||data.suggestions.some(s=>!acceptedLinks.includes(s.id)&&!rejectedLinks.includes(s.id)&&!data.links.some(l=>l.scope===s.scope&&(l.oldField===s.oldField||l.newField===s.newField)));
  suiteButton.addEventListener('click',()=>{
   const suite=buildDocumentTestSuite(data.claims,data.links,scenario.scope,{unresolved:unresolved()});
   suiteResults.replaceChildren();
   if(suite.status!=='ok'){
    suiteResults.append(el('p',suite.status==='unsupported-limits'?'Document quantities or age limits need separate review.':'Resolve source and terminology uncertainty, and check the document limits before generating tests.','hint'));return;
   }
   suiteResults.append(el('p',suite.cases.length+' fictional test cases · '+suite.coverage.length+' covered checks · '+suite.pairwise.covered+'/'+suite.pairwise.total+' document pairs covered. Review each expected result against the source.','effect'));
   for(const c of suite.cases){
    const card=el('article',undefined,'witness-card');card.append(el('strong',c.id),el('p','Documents: '+(c.available.join(', ')||'None')),
     el('p','Previous missing: '+(c.oldMissing.join(', ')||'None'),'hint'),el('p','Proposed missing: '+(c.newMissing.join(', ')||'None'),'hint'));
    const checks=suite.coverage.filter(x=>x.caseId===c.id).map(x=>x.label);if(suite.pairwise.caseIds.includes(c.id))checks.push('Pairwise coverage');
    card.append(el('p',checks.join(' · '),'hint'));suiteResults.append(card);
   }
   if(suite.unisolated.length)suiteResults.append(el('p','Checks that could not be isolated: '+suite.unisolated.join(' · '),'hint'));
   const save=el('button','Download test suite JSON','secondary');
   save.addEventListener('click',()=>{
    const url=URL.createObjectURL(new Blob([JSON.stringify(suite,null,2)],{type:'application/json'})),a=el('a');
    a.href=url;a.download='rulelight-document-tests.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
   });suiteResults.append(save);
   const checkLabel=el('label','Revised notice for local test run','review'),revision=el('textarea');
   revision.rows=5;revision.maxLength=16000;revision.value=$('next').value;checkLabel.append(revision);
   const run=el('button','Run tests on revision','secondary'),report=el('div','','suite-run-result');report.setAttribute('role','status');
   run.addEventListener('click',()=>{
    report.replaceChildren();
    try{
     const outcome=runDocumentSuite(suite,revision.value);
     if(outcome.status==='inconclusive'){report.append(el('p','Inconclusive: '+outcome.reason,'hint'));return;}
     const failed=outcome.results.filter(r=>!r.passed);
     report.append(el('p',outcome.status==='passed'?'All extracted expectations match.':failed.length+' test cases differ.','effect'));
     for(const r of failed)report.append(el('p',r.id+' · expected missing: '+(r.expected.join(', ')||'None')+' · observed missing: '+(r.actual.join(', ')||'None'),'hint'));
    }catch(e){report.append(el('p',e.message,'hint'));}
   });suiteResults.append(checkLabel,run,report);
  });
  function showWitnesses(){
   scenario.witnessRequested=true;results.replaceChildren();
   const pending=data.suggestions.some(s=>!acceptedLinks.includes(s.id)&&!rejectedLinks.includes(s.id)&&!data.links.some(l=>l.scope===s.scope&&(l.oldField===s.oldField||l.newField===s.newField)));
   const result=findDocumentWitnesses(data.claims,data.links,scenario.scope,{unresolved:data.coverage.length>0||pending});
  const messages={unresolved:'Review unresolved source excerpts and terminology suggestions first.',insufficient:'Both notices need supported document statements for this scope.',conflict:'Conflicting document statements need review first.','unsupported-limits':'Document quantities or date limits need review before comparing fictional sets.',limit:'This scope has too many documents for the bounded comparison.'};
   if(result.status!=='ok'){results.append(el('p',messages[result.status],'hint'));return;}
   if(!result.witnesses.length)results.append(el('p','No contrasting document sets were found in the extracted statements.','hint'));
   for(const w of result.witnesses){
    const card=el('article',undefined,'witness-card');
    card.append(el('strong',w.direction==='previous-only'?'Previous list only':'Proposed list only'));
    card.append(el('p',w.available.length?w.available.join(', '):'No documents'));
    card.append(el('p','The other list still requires: '+(w.direction==='previous-only'?w.newMissing:w.oldMissing).join(', '),'hint'));
    const use=el('button','Use this document set','secondary');use.addEventListener('click',()=>{scenario.available=[...w.available];draw();});card.append(use);
    const source=el('details',undefined,'scenario-quotes');source.append(el('summary','Source evidence'));
    for(const v of ['old','new'])for(const quote of result.evidence[v])source.append(el('p',(v==='old'?'Previous: ':'Proposed: ')+quote));
    card.append(source);results.append(card);
   }
  }
  find.addEventListener('click',showWitnesses);witnessPanel.append(find,results,suiteButton,suiteResults);body.append(witnessPanel,output);
  if(scenario.witnessRequested)showWitnesses();update();
 }
 draw();return panel;
}
function semanticView(preview){
 if(!preview)return null;
 const panel=el('section',undefined,'logic-panel');
 panel.append(el('h3','Document logic preview'),
  el('p','A bounded comparison of document labels in the supplied instructions. It does not establish eligibility or legal effect.','hint'));
 if(preview.status==='inconclusive'){
  panel.append(el('p','Inconclusive. '+preview.reason+' Check the complete notices.','hint'));return panel;
 }
 for(const service of preview.services){
  const card=el('article',undefined,'logic-card');card.append(el('strong',service.scope));
  if(service.status!=='compared'){card.append(el('p','Inconclusive. '+service.reason));panel.append(card);continue;}
  const names={same:'Same symbolic document combinations',narrowed:'Fewer combinations in the proposed instruction',
   broadened:'More combinations in the proposed instruction',incompatible:'No shared combination',
   overlap:'Each instruction permits some different combinations'};
  card.append(el('p',names[service.relation],'logic-result'));
  for(const [key,w] of Object.entries(service.witnesses)){
   const row=el('div',undefined,'logic-witness');
   row.append(el('strong',key==='previousOnly'?'Previous-only example':'Proposed-only example'),
    el('p','Document facts present: '+(w.documents.join(', ')||'none of the listed facts')),
    el('p','Document facts absent: '+(service.domain.documents.filter(d=>!w.documents.includes(d)).join(', ')||'none')));
   if(service.domain.conditions.length)row.append(el('p','Conditions present: '+(w.conditions.join(', ')||'none')+
    ' · absent: '+(service.domain.conditions.filter(c=>!w.conditions.includes(c)).join(', ')||'none')));
   card.append(row);
  }
  card.append(el('p',service.caveat,'hint'));
  const evidence=el('details');evidence.append(el('summary','Inspect source instructions'));
  for(const [side,version] of [['previous','old'],['proposed','new']])for(const source of service.evidence[side]){
   evidence.append(el('p',side+' · '+source.quote));
   const locate=sourceLocator(version,source.quote);if(locate)evidence.append(locate);
  }
  card.append(evidence);panel.append(card);
 }
 return panel;
}
function sourcePairPanel(data){
 const old=data.coverage.filter(c=>c.version==='old'),next=data.coverage.filter(c=>c.version==='new');
 if(!old.length||!next.length)return null;
 const panel=el('details',undefined,'link-panel source-pairs');panel.open=sourcePairs.length>0;
 panel.append(el('summary','Compare two unresolved excerpts'),
  el('p','Choose passages from the same service and scope. Record your interpretation and its reason. These decisions remain human judgments and do not change the extracted claims.','hint'));
 const form=el('form'),makeSelect=(title,items)=>{
  const label=el('label',title,'review'),select=el('select'),empty=el('option','Choose an excerpt');empty.value='';select.append(empty);
  for(const c of items){const option=el('option',sourceDescription(c.version,c.id,c.quote)+' · '+c.quote.slice(0,110));option.value=c.id;select.append(option);}
  label.append(select);form.append(label);return select;
 };
 const a=makeSelect('Previous excerpt',old),b=makeSelect('Proposed excerpt',next);
 const preview=el('div',undefined,'quotes');
 const show=()=>{
  preview.replaceChildren();
  for(const [title,items,id] of [['Previous',old,a.value],['Proposed',next,b.value]]){
   const c=items.find(x=>x.id===id),box=el('div',undefined,'quote');box.append(el('strong',title));
   if(c){box.append(el('small',sourceDescription(c.version,c.id,c.quote)));for(const q of [c.scopeQuote,c.contextQuote,c.quote].filter(Boolean))box.append(el('p',q));
    const locate=sourceLocator(c.version,c.quote,c.id);if(locate)box.append(locate);}
   else box.append(el('p','Select an excerpt.'));
   preview.append(box);
  }
 };
 a.addEventListener('change',show);b.addEventListener('change',show);
 const matching=matchingSourceNavigation(result.notices.previous,result.notices.proposed,data.coverage)
  .filter(p=>!sourcePairs.some(s=>s.old.id===p.old.id||s.next.id===p.next.id));
 if(matching.length){
  const shortcuts=el('details',undefined,'manual-editor');shortcuts.append(el('summary','Find identical unresolved wording'),
   el('p','These passages have identical text in a matching heading. Check both contexts and record your own assessment.','hint'));
  for(const p of matching){
   const select=el('button',p.section+' · '+p.old.quote.slice(0,90),'secondary');select.type='button';
   select.addEventListener('click',()=>{a.value=p.old.id;b.value=p.next.id;relationReset();confirmReset();noteReset();a.dispatchEvent(new Event('change'));b.dispatchEvent(new Event('change'));});
   shortcuts.append(select);
  }
  form.append(shortcuts);
 }
 function relationReset(){const r=form.querySelector('select[data-relation]');if(r)r.value='';}
 function confirmReset(){const c=form.querySelector('input[type=checkbox]');if(c)c.checked=false;}
 function noteReset(){const n=form.querySelector('textarea');if(n)n.value='';}
 form.append(preview);show();
 const label=el('label','Your assessment','review'),relation=el('select');relation.dataset.relation='yes';
 for(const [value,title] of [['','Choose an outcome'],['same','Same effect in this scope'],['changed','Effect changed in this scope'],['unclear','Needs specialist review']]){
  const option=el('option',title);option.value=value;relation.append(option);
 }label.append(relation);form.append(label);
 const noteLabel=el('label','Reason and remaining conditions','review'),note=el('textarea');note.rows=3;note.maxLength=1000;noteLabel.append(note);form.append(noteLabel);
 const confirmLabel=el('label',undefined,'check-label'),confirm=el('input');confirm.type='checkbox';
 confirmLabel.append(confirm,document.createTextNode('I checked that both excerpts concern the same service and scope.'));form.append(confirmLabel);
 const logic=el('div',undefined,'selected-logic'),tryLogic=el('button','Preview document logic','secondary');tryLogic.type='button';
 const clearLogic=()=>logic.replaceChildren();
 for(const control of [a,b,confirm])control.addEventListener('change',clearLogic);
 tryLogic.addEventListener('click',()=>{
  const previous=old.find(c=>c.id===a.value),proposed=next.find(c=>c.id===b.value);
  logic.replaceChildren();
  if(!previous||!proposed){logic.append(el('p','Choose both excerpts first.','hint'));return;}
  const view=semanticView(selectedSemanticPreview(previous.quote,proposed.quote,confirm.checked));
  if(view)logic.append(view);
 });
 form.append(tryLogic,logic);
 const save=el('button','Record source comparison','secondary'),status=el('p','','hint');status.setAttribute('role','status');form.append(save,status);
 form.addEventListener('submit',event=>{
  event.preventDefault();
  try{
   const pair=buildSourcePair(data.coverage,{oldId:a.value,newId:b.value,relation:relation.value,note:note.value,scopeConfirmed:confirm.checked});
   if(sourcePairs.some(p=>p.old.id===pair.old.id||p.next.id===pair.next.id))throw Error('An excerpt is already paired. Remove its earlier comparison first.');
   sourcePairs.push(pair);attestation=null;render(result);$('status').textContent='Human source comparison recorded.';
  }catch(e){status.textContent=e.message;}
 });
 panel.append(form);
 for(const pair of sourcePairs){
  const row=el('article',undefined,'link-item');row.append(el('strong',{same:'Same effect',changed:'Effect changed',unclear:'Needs specialist review'}[pair.relation]),
   el('p','Previous: '+pair.old.quote),el('p','Proposed: '+pair.next.quote),el('p','Reason: '+pair.note));
  const remove=el('button','Remove source comparison','secondary');remove.type='button';
  remove.addEventListener('click',()=>{delete sourcePairDraftEdits[pair.old.id+'|'+pair.next.id];sourcePairs=sourcePairs.filter(p=>p!==pair);attestation=null;render(result);});row.append(remove);
  if(pair.relation==='changed'){
   const draft=el('details',undefined,'manual-editor');draft.append(el('summary',pair.draft?'Edit guidance draft':'Draft guidance from this comparison'),
    el('p','Write guidance after checking both excerpts and their full context. This remains a local draft.','hint'));
   const inputs={},editKey=pair.old.id+'|'+pair.next.id,edits=sourcePairDraftEdits[editKey];
   if(edits)draft.open=true;
   for(const [key,label,max,initial] of [['title','Draft title',120,''],['replacement','Replacement guidance',3000,pair.next.quote],
    ['ownerRole','Owner role (optional)',120,''],['acceptanceCheck','Acceptance check (optional)',500,'']]){
    const wrap=el('label',label,'review'),input=el(key==='replacement'?'textarea':'input');
    input.maxLength=max;input.value=edits?.[key]??pair.draft?.[key]??initial;if(key==='replacement')input.rows=4;
    wrap.append(input);draft.append(wrap);inputs[key]=input;
   }
   for(const input of Object.values(inputs))input.addEventListener('input',()=>{sourcePairDraftEdits[editKey]=Object.fromEntries(Object.entries(inputs).map(([k,v])=>[k,v.value]));});
   const save=el('button','Save guidance draft','secondary'),message=el('p','','hint');save.type='button';message.setAttribute('role','status');
   if(edits)message.textContent='Unsaved changes. Save the draft to include it in exports.';
   for(const input of Object.values(inputs))input.addEventListener('input',()=>{message.textContent='Unsaved changes. Save the draft to include it in exports.';});
   save.addEventListener('click',()=>{
    try{
     if(!currentSourcePairs([pair],data.coverage).length)throw Error('The source comparison changed. Review it again.');
     const value=buildSourcePairDraft(pair,Object.fromEntries(Object.entries(inputs).map(([k,v])=>[k,v.value])));
     delete sourcePairDraftEdits[editKey];sourcePairs=sourcePairs.map(p=>p===pair?{...p,draft:value}:p);attestation=null;render(result);
     $('status').textContent='Guidance draft saved with its source comparison.';
    }catch(e){message.textContent=e.message;}
   });
   draft.append(save,message);
   if(pair.draft){
    const clear=el('button','Remove guidance draft','secondary');clear.type='button';
    clear.addEventListener('click',()=>{delete sourcePairDraftEdits[editKey];sourcePairs=sourcePairs.map(p=>{if(p!==pair)return p;const {draft,...rest}=p;return rest;});attestation=null;render(result);});
    draft.append(clear);
   }
   row.append(draft);
  }
  panel.append(row);
 }
 return {element:panel,select:(oldId,newId)=>{panel.open=true;a.value=oldId;b.value=newId;confirm.checked=false;relation.value='';note.value='';clearLogic();show();panel.scrollIntoView({block:'start'});a.focus();}};
}
function manualEditor(item){
 const details=el('details',undefined,'manual-editor');details.append(el('summary','Annotate a statement'));
 const form=el('form'),makeInput=(labelText,value,placeholder)=>{
  const label=el('label',labelText,'review'),input=el('input');input.value=value||'';input.placeholder=placeholder||'';input.required=true;input.maxLength=100;label.append(input);form.append(label);return {label,input};
 };
 const scope=makeInput('Service or scope',item.scopeHint,'e.g. housing renewal');
 const kindLabel=el('label','Statement type','review'),kind=el('select');
 for(const [value,title] of [['required','Document required'],['optional','Document optional'],['amount','Fee amount']]){const option=el('option',title);option.value=value;kind.append(option);}
 if(item.annotationSuggestion)kind.value=item.annotationSuggestion.kind;
 if(item.contextHint)kind.value=item.contextHint.kind;
 if(item.feeTypeHint)kind.value='amount';
 kindLabel.append(kind);form.append(kindLabel);
 const field=makeInput('Document name',item.contextHint?.field||item.annotationSuggestion?.field,'e.g. proof of address');
 if(!STATIC_DEMO&&$('mode').value!=='rules'){
  const providers=[['ollama','Suggest with local Ollama'],['llama','Suggest with llama.cpp']];
  const buttons=providers.map(([provider,title])=>{const button=el('button',title,'secondary');button.type='button';return {provider,button};});
  const status=el('p','','hint');status.setAttribute('role','status');
  form.append(...buttons.map(x=>x.button),status);
  for(const {provider,button} of buttons)button.addEventListener('click',async()=>{
   const before=JSON.stringify([field.input.value,kind.value]);buttons.forEach(x=>x.button.disabled=true);status.textContent='Requesting a local suggestion…';
   try{
    const response=await fetch('/api/suggest-review',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({quote:item.quote,model:provider==='llama'?'qwen-local':$('model').value,provider})});
    const data=await response.json();if(!response.ok)throw Error(data.error);
    if(!data.suggestion){status.textContent='The local model could not identify a source-matched document. Review manually.';return;}
    if(before!==JSON.stringify([field.input.value,kind.value])){status.textContent='Your edits were kept. Request again if needed.';return;}
    field.input.value=data.suggestion.field;kind.value=data.suggestion.kind;kind.dispatchEvent(new Event('change',{bubbles:true}));check.checked=false;
    status.textContent='Local model suggestion filled in. Verify the document, statement type and service before confirming.';
   }catch(e){status.textContent='Local suggestion unavailable. Check that '+(provider==='llama'?'llama.cpp is running on port 49322':'Ollama and the selected model are running')+'. '+e.message;}
   finally{buttons.forEach(x=>x.button.disabled=false);}
  });
 }
 if(item.contextHint)form.append(el('p','Possible scope from another statement. Verify both excerpts before adding a claim.','hint'));
 if(item.annotationSuggestion)form.append(el('p','AI suggested the document and statement type. Check both against the source and enter the service before adding the claim.','hint'));
 const typeLabel=el('label','Fee type','review'),type=el('select');
 for(const name of ['application fee','total filing fee','execution fee']){const opt=el('option',name);opt.value=name;type.append(opt);}
 if(item.feeTypeHint)type.value=item.feeTypeHint;typeLabel.append(type);form.append(typeLabel);
 const currency=makeInput('Currency code',item.currencyHint,'e.g. USD'),value=makeInput('Amount',item.valueHint??'','e.g. 25.00');
 const update=()=>{const amount=kind.value==='amount';field.label.hidden=amount;field.input.disabled=amount;typeLabel.hidden=!amount;type.disabled=!amount;currency.label.hidden=!amount;currency.input.disabled=!amount;value.label.hidden=!amount;value.input.disabled=!amount;};
 kind.addEventListener('change',update);update();
 const checkLabel=el('label','', 'check-label'),check=el('input');check.type='checkbox';check.required=true;
 checkLabel.append(check,document.createTextNode('I checked this interpretation and it covers the relevant statement in this excerpt.'));
 const submit=el('button','Add reviewed claim','secondary');submit.type='submit';const error=el('p','','hint');error.setAttribute('role','alert');
 form.append(checkLabel,submit,error);details.append(form);
 const draft=manualFormDrafts[item.id];
 if(draft){scope.input.value=draft.scope;kind.value=draft.kind;field.input.value=draft.field;
  type.value=draft.type;currency.input.value=draft.currency;value.input.value=draft.value;update();}
 const remember=()=>{manualFormDrafts[item.id]={scope:scope.input.value,kind:kind.value,field:field.input.value,
  type:type.value,currency:currency.input.value,value:value.input.value};};
 const changed=event=>{if(event.target===check)return;check.checked=false;remember();};
 form.addEventListener('input',changed);form.addEventListener('change',changed);
 form.append(el('p','Unsubmitted edits stay in this open review only.','hint'));
 form.addEventListener('submit',event=>{
  event.preventDefault();
  try{
   manualClaims[item.id]=buildManualClaim(item,{scope:scope.input.value,kind:kind.value,field:field.input.value,feeType:type.value,currency:currency.input.value,value:value.input.value});
   delete manualFormDrafts[item.id];
   coverageReviews[item.id]={disposition:'annotated',note:coverageReviews[item.id]?.note||''};
   resetComparison();render(result);
  }catch(e){error.textContent=e.message;}
 });
 return details;
}
function exclusionEditor(item){
 const details=el('details',undefined,'manual-editor');details.append(el('summary','Exclude an irrelevant excerpt'));
 const form=el('form'),label=el('label','Reason for exclusion','review'),note=el('textarea');note.required=true;note.minLength=5;note.maxLength=1000;note.rows=2;label.append(note);
 const checkLabel=el('label','','check-label'),check=el('input');check.type='checkbox';check.required=true;
 checkLabel.append(check,document.createTextNode('I checked that this excerpt contains no relevant document or fee statement.'));
 const submit=el('button','Record exclusion','secondary');submit.type='submit';const error=el('p','','hint');error.setAttribute('role','alert');
 form.append(label,checkLabel,submit,error);details.append(form);
 if(exclusionFormDrafts[item.id]!==undefined)note.value=exclusionFormDrafts[item.id];
 note.addEventListener('input',()=>{exclusionFormDrafts[item.id]=note.value;check.checked=false;});
 form.append(el('p','Unsubmitted edits stay in this open review only.','hint'));
 form.addEventListener('submit',event=>{
  event.preventDefault();
  try{
   excludedCoverage[item.id]=buildCoverageExclusion(item,{confirmed:check.checked,note:note.value});
   delete exclusionFormDrafts[item.id];
   coverageReviews[item.id]={disposition:'excluded',note:note.value.trim()};resetComparison();render(result);
   $('status').textContent='Exclusion recorded. Comparison updated. Review the findings again.';
  }catch(e){error.textContent=e.message;}
 });
 return details;
}
function signalControl(kind,item){
 const id=signalId(kind,item),box=el('div',undefined,'signal-review');box.id='signal-'+id;box.tabIndex=-1;
 const label=el('label','Prompt review','review'),select=el('select');
 for(const [value,title] of [['pending','Pending review'],['checked','Checked in full source'],['follow-up','Checked, follow-up needed']]){
  const option=el('option',title);option.value=value;select.append(option);
 }
 const saved=signalReviews[id]||{disposition:'pending',note:''};select.value=saved.disposition;
 label.append(select);
 const noteLabel=el('label','Reason after checking both notices','review'),note=el('textarea');
 note.rows=2;note.maxLength=1000;note.value=saved.note;noteLabel.append(note);
 const update=()=>{signalReviews[id]={disposition:select.value,note:note.value};attestation=null;refreshReadiness();};
 select.addEventListener('change',update);note.addEventListener('input',update);
 box.append(label,noteLabel);return box;
}
function fullNoticeRedline(notices){
 const panel=el('details',undefined,'link-panel full-redline');
 panel.open=redlineOpen;
 panel.append(el('summary','Inspect full notice redline'),
  el('p','Highlighted text shows wording changes only. Check headings, conditions and the complete notices before interpreting an effect.','hint'));
 const content=el('div',undefined,'quotes');panel.append(content);
 const populate=()=>{
  if(content.childNodes.length)return;
  const {previous,proposed}=notices;
  if(!redlineCache||redlineCache.previous!==previous||redlineCache.proposed!==proposed){
   let diff=diffQuotes(previous,proposed);
   if(!diff||diff.old.map(p=>p.text).join('')!==previous||diff.next.map(p=>p.text).join('')!==proposed)
    diff={old:[{text:previous,changed:true}],next:[{text:proposed,changed:true}]};
   redlineCache={previous,proposed,diff};
  }
  for(const [label,parts,tag,cls] of [['Previous',redlineCache.diff.old,'del','diff-old'],['Proposed',redlineCache.diff.next,'ins','diff-new']]){
   const box=el('div',undefined,'quote'),body=el('div',undefined,'redline-text');
   box.append(el('strong',label));
   for(const part of parts)body.append(part.changed?el(tag,part.text,cls):document.createTextNode(part.text));
   box.append(body);content.append(box);
  }
 };
 panel.addEventListener('toggle',()=>{if(!panel.isConnected)return;redlineOpen=panel.open;if(panel.open)populate();});
 if(panel.open)populate();
 return panel;
}
function render(data){
 const existingFinder=document.querySelector('.evidence-finder');
 if(existingFinder)evidenceSearch.open=existingFinder.open;
 briefPanels=[];
 data=prepare(data);
 sourcePairs=currentSourcePairs(sourcePairs,data.coverage);
 const resolved=resolveLinks(data.claims,data.coverage,data.suggestions,acceptedLinks,rejectedLinks);
 data={...data,...resolved};
 updateBriefs=Object.fromEntries(Object.entries(updateBriefs).filter(([,brief])=>
  restoreUpdateBrief(brief,brief.findingSnapshot,brief.reviewSnapshot,result.notices)));
 for(const [id,brief] of Object.entries(updateBriefs)){
  const finding=data.findings.find(f=>f.id===id);
  if(!finding||!assessBriefContext(finding,{...data,reviews,sourcePairs}).ready||
   !restoreUpdateBrief(brief,finding,reviews[id],result.notices))briefNeedsReview.add(id);
 }
 lastFindings=data.findings;lastSuggestions=data.suggestions;
 $('findings').replaceChildren();
 $('status').textContent=countLabel(data.findings.length,'finding')+' · '+countLabel(data.claims.length,'extracted claim')+
  (data.exemptionChanges?.length?' · '+countLabel(data.exemptionChanges.length,'exemption comparison'):'')+
  ' · '+(['local-ai','llama'].includes(data.mode)?'local AI extraction':data.mode==='hybrid'?'offline ML + source rules':'structured rules')+'. Review every finding.';
 const summary=el('div',undefined,'review-summary');
 for(const [value,title,style] of [
  [data.findings.length,'Findings',''],
  [data.findings.filter(f=>f.type==='conflict'||f.type==='baseline-conflict').length,'Conflicts','conflict'],
  [data.coverage.length,'Source excerpts to review','queue']
 ]){
  const stat=el('div',undefined,'summary-stat '+style);stat.append(el('strong',String(value)),el('span',title));summary.append(stat);
 }
 $('findings').append(summary,fullNoticeRedline(result.notices));
 const changedPanel=el('section',undefined,'changed-statements');changedPanel.setAttribute('aria-labelledby','changed-statements-title');
 const changedTitle=el('h2','Changed statements');changedTitle.id='changed-statements-title';
 changedPanel.append(changedTitle,el('p','Surfacing is not interpretation. Review both notices and surrounding context.','hint'));
 for(const item of data.changedStatements||[]){
  const card=el('article',undefined,'changed-statement');card.tabIndex=0;
  const head=el('h3',(item.kind[0].toUpperCase()+item.kind.slice(1))+' · Priority '+item.priority);
  const oldBox=el('p'),nextBox=el('p');oldBox.append(el('strong','Previous: '));nextBox.append(el('strong','Proposed: '));
  const parts=item.old&&item.next?diffQuotes(item.old.quote,item.next.quote):null;
  const appendQuote=(box,side,quote)=>{if(!quote){box.append(el('span','No statement'));return;}const segments=parts?.[side]||[{text:quote,changed:true}];for(const p of segments){const n=p.changed?document.createElement('mark'):document.createTextNode(p.text);if(p.changed)n.textContent=p.text;box.append(n);}};
  appendQuote(oldBox,'old',item.old?.quote);appendQuote(nextBox,'next',item.next?.quote);
  const chips=el('ul',undefined,'feature-chips');chips.setAttribute('aria-label','Surfacing features');for(const feature of item.features){const li=el('li',feature);chips.append(li);}
  card.append(head,oldBox,nextBox,chips);changedPanel.append(card);
 }
 $('findings').append(changedPanel);
 const reviewNav=el('nav',undefined,'review-navigation');reviewNav.setAttribute('aria-label','Review sections');
 const addJump=(label,find)=>{
  const button=el('button',label,'secondary');button.type='button';
  button.addEventListener('click',()=>{
   const target=find();if(!target)return;
   revealFindingTarget(target);
   for(let p=target.parentElement;p;p=p.parentElement)if(p.tagName==='DETAILS')p.open=true;
   if(target.tagName==='SUMMARY')target.parentElement.open=true;
   if(target.tagName!=='SUMMARY')target.tabIndex=-1;
   target.scrollIntoView({block:'start'});target.focus();
  });reviewNav.append(button);
 };
 if(data.findings.length)addJump('Go to findings',()=>$('findings').querySelector('.finding'));
 if(data.coverage.length)addJump('Go to source queue',()=>$('findings').querySelector('details.coverage > summary'));
 addJump('Go to review record',()=>$('review-completion'));
 summary.after(reviewNav);
 $('findings').append(evidenceFinderPanel(result.notices,evidenceSearch,{rank,baseline,model:EVIDENCE_MODEL,
  locate:(version,passage)=>{
   const editor=$(version==='old'?'old':'next');
   if(!matchesEvidencePassage(editor.value,passage))return;
   editor.focus();editor.setSelectionRange(passage.start,passage.end);
  }}));
 const feePanel=feeSchedulePanel(feeSchedulePreview(result.notices.previous,result.notices.proposed),scheduleLocator);
 if(feePanel)$('findings').append(feePanel);
 const windowPanel=registrationWindowPanel(result.notices,{record:windowReview,locate:scheduleLocator,onChange:record=>{
  windowReview=record;attestation=null;refreshReadiness();
 }});
 if(windowPanel)$('findings').append(windowPanel);
 const deadlinePanel=deadlineComparisonPanel(result.notices,{record:deadlineReview,locate:scheduleLocator,onChange:record=>{
  deadlineReview=record;attestation=null;refreshReadiness();
 }});
 if(deadlinePanel)$('findings').append(deadlinePanel);
 const lab=decisionLabPanel(result.notices,decisionLabs,{locate:sourceLocator,draft:labDraft,onDraft:d=>{labDraft=d;},onChange:(next,clearDraft=false)=>{
  decisionLabs=next;if(clearDraft)labDraft=null;attestation=null;render(result);$('status').textContent='Document test record updated.';
 }});$('findings').append(lab);
 if(data.coverage.length||data.withheldForSource?.length||data.withheldForTerminology){
  const warning=el('section',undefined,'review-warning');
  warning.append(el('strong','Some evidence still needs review.'),
   el('p','The findings may be incomplete. Check the source excerpts and terminology decisions before relying on them.'));
  const go=el('button','Open review queue','secondary');go.type='button';
  go.addEventListener('click',()=>{
   const details=document.querySelector('details.coverage'),target=details||document.querySelector('.link-panel');
   if(!target)return;if(details)details.open=true;target.tabIndex=-1;target.scrollIntoView({block:'center'});target.focus();
  });warning.append(go);$('findings').append(warning);
 }
 const completion=el('section',undefined,'review-completion');completion.id='review-completion';$('findings').append(completion);
 if(comparisonNotice){const notice=el('p',comparisonNotice,'effect');notice.setAttribute('role','status');$('findings').append(notice);}
 if(data.statedDeadlines?.length||data.relativeWindowChanges?.length){
  const panel=el('section',undefined,'link-panel');
  panel.append(el('h3','Deadline changes stated in a notice'),
   el('p','Check the full source and cohort. Date transitions may use an inferred year. Period changes do not establish a calendar date.','hint'));
  for(const item of data.statedDeadlines||[]){
   const row=el('article',undefined,'link-item');
   row.append(el('strong',(item.side==='previous'?'Previous notice':'Proposed notice')+' · '+item.from+' → '+item.to),
    el('p',item.context),el('p',item.calendarDays+' calendar days · Earlier date '+item.fromYearSource+' · Later date '+item.toYearSource,'hint'));
   const locate=sourceLocator(item.side==='previous'?'old':'new',item.quote);if(locate)row.append(locate);
   row.append(signalControl('deadline',item));
   panel.append(row);
  }
  for(const item of data.relativeWindowChanges||[]){
   const row=el('article',undefined,'link-item');
   row.append(el('strong','Possible change to a stated period · '+item.old.value+' → '+item.next.value+' '+item.old.unit+'s'),
    el('p','Previous: '+item.old.quote),el('p','Proposed: '+item.next.quote),
    el('p','Check the same service, cohort and surrounding qualifications. No calendar date is inferred.','hint'));
   for(const [side,quote] of [['old',item.old.quote],['new',item.next.quote]]){
    const locate=sourceLocator(side,quote);if(locate)row.append(locate);
   }
   row.append(signalControl('relative-window',item));panel.append(row);
  }
  $('findings').append(panel);
 }
 if(data.exemptionChanges?.length){
  const panel=el('section',undefined,'link-panel');
  panel.append(el('h3','Submission exemption changes'),
   el('p','These explicit age limits or groups differ for the same named service and document. Check the full notices before applying a change.','hint'));
  for(const item of data.exemptionChanges){
   const row=el('article',undefined,'link-item');
   row.append(el('strong',item.scope+' · '+item.population+' · '+item.document),
    el('p',item.previousBoundary+' → '+item.proposedBoundary),
    el('p','Previous: '+item.old.quote),el('p','Proposed: '+item.next.quote));
   for(const [side,quote] of [['old',item.old.quote],['new',item.next.quote]]){
    const locate=sourceLocator(side,quote);if(locate)row.append(locate);
   }
   row.append(signalControl('exemption',item));
   panel.append(row);
  }
  $('findings').append(panel);
 }
 if(data.exceptionReview?.length){
  const panel=el('section',undefined,'link-panel');
  panel.append(el('h3','Possible missing exceptions'),el('p','Check the proposed notice for reworded or relocated exceptions. These prompts do not establish removal.','hint'));
  for(const item of data.exceptionReview){const row=el('article',undefined,'link-item');
   row.append(el('strong','Previous notice'),el('p',item.quote),el('p',item.reason,'hint'));
   const locate=sourceLocator('old',item.quote,item.id);if(locate)row.append(locate);
   row.append(signalControl('missing-exception',item));panel.append(row);}
  $('findings').append(panel);
 }
 if(data.addedExceptionReview?.length){
  const panel=el('section',undefined,'link-panel');
  panel.append(el('h3','Possible added exceptions'),el('p','Check the previous notice for reworded or relocated exceptions.','hint'));
  for(const item of data.addedExceptionReview){const row=el('article',undefined,'link-item');
   row.append(el('strong','Proposed notice'),el('p',item.quote),el('p',item.reason,'hint'));
   const locate=sourceLocator('new',item.quote,item.id);if(locate)row.append(locate);
   row.append(signalControl('added-exception',item));panel.append(row);}
  $('findings').append(panel);
 }
 if(data.withheldForSource?.length){
  const panel=el('section',undefined,'link-panel');
  panel.append(el('h3','Findings awaiting source review'),el('p','Unresolved wording may qualify these changes. Check the linked excerpts before relying on them.','hint'));
  for(const h of data.withheldForSource){
   const row=el('article',undefined,'link-item');row.append(el('strong',h.scope+' · '+h.field),el('p',h.reason));
   for(const id of h.coverageIds){
    const item=data.coverage.find(c=>c.id===id);if(!item)continue;
    row.append(el('p',item.quote,'hint'));
    const button=el('button','Review qualifying excerpt','secondary');
    button.addEventListener('click',()=>{const target=$('coverage-'+id);if(target){target.closest('details.coverage').open=true;target.scrollIntoView({block:'center'});target.focus();}});
    row.append(button);
   }
   panel.append(row);
  }
  $('findings').append(panel);
 }
 const contextHints=contextualReviewHints(data.claims,data.coverage);
 if(contextHints.length){
  const panel=el('section',undefined,'link-panel context-hints');
  panel.append(el('h3','Possible checklist contradictions'),
   el('p','These excerpts name the same document. Verify that they refer to the same service before annotating.','hint'));
  for(const h of contextHints){
   const row=el('article',undefined,'link-item');
   row.append(el('strong',h.scope+' · '+h.field),el('p','Checklist: '+h.quote));
   for(const quote of h.relatedQuotes)row.append(el('p','Other statement: '+quote,'hint'));
   const button=el('button','Review checklist excerpt','secondary');
   button.addEventListener('click',()=>{
    const target=$('coverage-'+h.id);if(!target)return;
    target.closest('details.coverage').open=true;target.scrollIntoView({block:'center'});target.focus();
   });
   row.append(button);panel.append(row);
  }
  $('findings').append(panel);
 }
 const documentPairs=documentReviewPairs(data.findings,data);
 if(documentPairs.length){
  const panel=el('section',undefined,'link-panel');
  panel.append(el('h3','Document differences to review together'),
   el('p','These statements share a service. Check whether they concern the same requirement. The pair does not establish a replacement.','hint'));
  for(const pair of documentPairs){
   const row=el('article',undefined,'link-item');row.append(el('strong',pair.scope));
   const columns=el('div',undefined,'quotes');
   for(const [title,f,side] of [['Previous only',pair.old,'old'],['Proposed only',pair.next,'next']]){
    const box=el('div',undefined,'quote');box.append(el('strong',title),el('p',f.field));
    for(const c of f[side]){box.append(el('p',c.quote));for(const q of c.scopeEvidence||[])box.append(el('small',q));}
    const button=el('button','Review '+title.toLowerCase(),'secondary');
    button.addEventListener('click',()=>{const target=$('finding-'+f.id);if(target){revealFindingTarget(target);target.scrollIntoView({block:'center'});target.focus();}});
    box.append(button);columns.append(box);
   }
   row.append(columns);panel.append(row);
  }
  $('findings').append(panel);
 }
 const deltas=documentDeltas(data.claims,data);
 if(deltas.length){
  const panel=el('details',undefined,'document-deltas');panel.append(el('summary','Document changes by service'));
  panel.append(el('p','This summary uses extracted statements only. A missing statement does not establish that a requirement was removed.','hint'));
  for(const d of deltas){
   const row=el('article',undefined,'link-item');row.append(el('strong',d.scope));
   if(d.incomplete)row.append(el('p','Incomplete evidence or unresolved terminology. Check the source before relying on this summary.','hint'));
   for(const change of d.changes){
    const label={ 'proposed-only':'Only in proposed extraction','previous-only':'Only in previous extraction',
     status:'Statement type changed',limit:'Document limit changed',conflict:'Conflicting statements'}[change.type];
    const detail=el('details'),heading=el('summary',label+' · '+change.label);detail.append(heading);
    for(const [title,items] of [['Previous',change.old],['Proposed',change.next]])
     for(const c of items)detail.append(el('p',title+' · '+c.quote,'hint'));
    row.append(detail);
   }
   panel.append(row);
  }
  $('findings').append(panel);
 }
 const wording=reviewWordingChanges(data.coverage);
 const pairPanel=sourcePairPanel(data);
 const logic=semanticView(semanticPreview(result.notices.previous,result.notices.proposed));
 if(logic)$('findings').append(logic);
 if(pairPanel)$('findings').append(pairPanel.element);
 const navigation=noticeNavigation(result.notices.previous,result.notices.proposed,data.coverage);
 const navigationIds=new Set();
 if(navigation.pairs.length&&pairPanel){
  const panel=el('details',undefined,'link-panel notice-navigation');
  panel.append(el('summary','Section-guided passage navigation · '+navigation.pairs.length+' suggestions'),
   el('p','Possible source pairs from matching sections and passage order. Check both passages and their scope before recording a comparison.','hint'));
  for(const pair of navigation.pairs){
   navigationIds.add(pair.old.id);navigationIds.add(pair.next.id);
   const row=el('article',undefined,'link-item');row.append(el('strong',pair.section));
   const quotes=el('div',undefined,'quotes'),diff=diffQuotes(pair.old.quote,pair.next.quote);
   for(const [title,item] of [['Previous',pair.old],['Proposed',pair.next]]){
    const box=el('div',undefined,'quote'),text=el('p'),parts=title==='Previous'?diff?.old:diff?.next;
    box.append(el('strong',title));
    if(parts)for(const part of parts)text.append(part.changed?el('mark',part.text,title==='Previous'?'diff-old':'diff-new'):document.createTextNode(part.text));
    else text.textContent=item.quote;
    box.append(text);quotes.append(box);
   }
   const choose=el('button','Review these passages','secondary');choose.type='button';
   choose.addEventListener('click',()=>pairPanel.select(pair.old.id,pair.next.id));row.append(quotes,choose);panel.append(row);
  }
  if(navigation.skippedSections||navigation.omittedPairs)panel.append(el('p','Some sections or suggestions were omitted. Review remaining excerpts manually.','hint'));
  $('findings').append(panel);
 }
 const remainingWording=wording.filter(p=>!navigationIds.has(p.old.id)&&!navigationIds.has(p.next.id));
 if(remainingWording.length){
  const panel=el('section',undefined,'link-panel');
  panel.append(el('h3','Similar source excerpts to review'),
   el('p','These text matches may have different meanings. Both excerpts remain in the source review queue.','hint'));
  for(const pair of remainingWording){
   const row=el('article',undefined,'link-item'),diff=diffQuotes(pair.old.quote,pair.next.quote);
   for(const [label,item,parts] of [['Previous',pair.old,diff?.old],['Proposed',pair.next,diff?.next]]){
    row.append(el('strong',label));const p=el('p');
    if(parts)for(const part of parts)p.append(part.changed?el('mark',part.text,label==='Previous'?'diff-old':'diff-new'):document.createTextNode(part.text));
    else p.textContent=item.quote;
    row.append(p);const locate=sourceLocator(item.version,item.quote,item.id);if(locate)row.append(locate);
    const review=el('button','Review '+label.toLowerCase()+' excerpt','secondary');review.type='button';
    review.addEventListener('click',()=>{const target=$('coverage-'+item.id);if(target){
     target.closest('details.coverage').open=true;target.scrollIntoView({block:'center'});target.focus();
    }});row.append(review);
   }
   if(pairPanel){
    const compare=el('button','Record a comparison of these excerpts','secondary');compare.type='button';
    compare.addEventListener('click',()=>pairPanel.select(pair.old.id,pair.next.id));row.append(compare);
   }
   panel.append(row);
  }
  $('findings').append(panel);
 }
 if(data.coverage.length||data.withheldForTerminology){
  const action=el('p','Review needed. Check unresolved source excerpts and terminology before using the findings.','effect');
  action.setAttribute('role','status');$('findings').append(action);
 }
 const scenarioView=scenarioPanel(data);if(scenarioView)$('findings').append(scenarioView);
 if(!data.claims.length) $('findings').append(el('p','No supported claims were extracted. Check the source manually or use the supported formats.'));
 if(data.abstentions?.length) $('findings').append(el('p',countLabel(data.abstentions.length,'claim')+' withheld for manual review.'));
 if(data.suppressedFindings) $('findings').append(el('p',countLabel(data.suppressedFindings,'possible finding')+' withheld because source excerpts need review.','effect'));
 if(data.withheldForTerminology) $('findings').append(el('p',countLabel(data.withheldForTerminology,'possible addition or omission','possible additions or omissions')+' awaiting a terminology decision.','effect'));
 if(Object.keys(manualClaims).length){
  const panel=el('section',undefined,'link-panel');panel.append(el('h3','Human annotations'));
  for(const [id,c] of Object.entries(manualClaims)){
   const row=el('article',undefined,'link-item');row.append(el('strong',c.scope+' · '+c.field+' · '+c.kind),el('p',c.quote));
   for(const quote of c.scopeEvidence||[])row.append(el('p','Supporting scope statement · '+quote,'hint'));
   const remove=el('button','Remove annotation','secondary');remove.addEventListener('click',()=>{delete manualClaims[id];if(coverageReviews[id])coverageReviews[id].disposition='pending';resetComparison();render(result);});row.append(remove);panel.append(row);
  }
  $('findings').append(panel);
 }
 if(Object.keys(excludedCoverage).length){
  const panel=el('section',undefined,'link-panel');panel.append(el('h3','Excluded source excerpts'));
  for(const [id,item] of Object.entries(excludedCoverage)){
   const row=el('article',undefined,'link-item');row.append(el('strong',item.version==='old'?'Previous notice':'Proposed notice'),el('p',item.quote),el('p','Reason: '+item.reason));
   const undo=el('button','Undo exclusion','secondary');undo.addEventListener('click',()=>{delete excludedCoverage[id];coverageReviews[id]={disposition:'pending',note:''};resetComparison();render(result);$('status').textContent='Exclusion undone. Comparison updated.';});row.append(undo);panel.append(row);
  }
  $('findings').append(panel);
 }
 if(data.coverage?.length){
  const details=el('details',undefined,'coverage');details.open=Object.keys(manualClaims).length>0;details.append(el('summary',countLabel(data.coverage.length,'source excerpt')+(data.coverage.length===1?' needs':' need')+' manual review'));
  details.append(el('p','Checking records your review. To resolve an excerpt, add a supported interpretation or exclude it with a reason. Unresolved qualifiers continue to withhold affected findings.','hint'));
  const list=el('div'),rows=[];
  const order=()=>{
   const sorted=[...rows];
   if(queueOrder==='suggested')sorted.sort((a,b)=>(b.item.priority?.tier||0)-(a.item.priority?.tier||0)||(b.item.priority?.score||0)-(a.item.priority?.score||0)||a.index-b.index);
   list.replaceChildren(...sorted.map(r=>r.row));
  };
  if(data.mode==='hybrid'){
   const label=el('label','Review queue order','review'),select=el('select');
   for(const [value,title] of [['suggested','Suggested priority'],['source','Source order']]){const opt=el('option',title);opt.value=value;select.append(opt);}
   select.value=queueOrder;select.addEventListener('change',()=>{queueOrder=select.value;order();});label.append(select);details.append(label);
   details.append(el('p','Possible conditions appear first, followed by classifier hints. Every excerpt still needs review.','hint'));
  }
  for(const [index,item] of data.coverage.entries()){
   const row=el('article',undefined,'coverage-item');row.append(el('strong',item.version==='old'?'Previous notice':'Proposed notice'),el('p',item.quote));
   row.id='coverage-'+item.id;row.tabIndex=-1;
   if(item.scopeQuote)row.append(el('p','Service heading · '+item.scopeQuote,'hint'));
   if(item.contextQuote)row.append(el('p',(item.scopeQuote?'Document heading · ':'Table heading · ')+item.contextQuote,'hint'));
   row.append(el('p',item.reason,'hint'));
   if(item.qualifiesPreviousQuote){
    row.append(el('p','Nearby fee statement · '+item.qualifiesPreviousQuote,'hint'));
    const nearby=sourceLocator(item.version,item.qualifiesPreviousQuote);if(nearby)row.append(nearby);
   }
   const locate=sourceLocator(item.version,item.quote,item.id);if(locate)row.append(locate);
   if(item.triage)row.append(el('p','Possible '+item.triage.label+' statement · classifier score '+item.triage.score.toFixed(2)+' · unverified','hint'));
   const hint=contextHints.find(h=>h.id===item.id);
   const policy=data.findings.find(f=>f.type==='policy-review'&&f.sourceIds.includes(item.id));
   if(policy){
    const jump=el('button','Review paired document wording','secondary');jump.type='button';
    jump.addEventListener('click',()=>{const target=$('finding-'+policy.id);if(target){revealFindingTarget(target);target.scrollIntoView({block:'center'});target.focus();}});
    row.append(jump);
   }else row.append(reviewControl(coverageReviews,item.id,[['pending','Pending review'],['checked','Checked manually'],['escalated','Needs specialist review']]));
   row.append(manualEditor(hint?{...item,scopeHint:hint.scope,contextHint:hint}:item),exclusionEditor(item));rows.push({item,row,index});
  }
  order();details.append(list);
  $('findings').append(details);
 }
 if(data.suggestions?.length){
  const panel=el('section',undefined,'link-panel');panel.append(el('h3','Possible matching terms'),el('p','Review each suggestion before linking. Decisions are kept when their source evidence still matches.'));
  const returnToLink=(id,message)=>{
   const target=$('link-'+id)?.querySelector('button');
   if(target)target.focus();
   $('status').textContent=message;
  };
  for(const s of data.suggestions){
   const row=el('article',undefined,'link-item'),linked=acceptedLinks.includes(s.id),rejected=rejectedLinks.includes(s.id);
   row.id='link-'+s.id;row.tabIndex=-1;
   row.append(el('strong',s.scope+' · '+s.oldField+' ↔ '+s.newField),el('p','Previous: '+s.oldQuote),el('p','Proposed: '+s.newQuote),el('small',(s.reason?s.reason+' · ':'')+(Number.isFinite(s.modelScore)?'Model score '+s.modelScore.toFixed(2)+' · ':'')+'text similarity '+Math.round(s.score*100)+'% · suggestion only'));
   const button=el('button',linked?'Remove link':rejected?'Undo decision':'Link as same item','secondary');
   button.disabled=!linked&&!rejected&&data.suggestions.some(other=>acceptedLinks.includes(other.id)&&other.scope===s.scope&&(other.oldField===s.oldField||other.newField===s.newField));
   button.addEventListener('click',()=>{
    if(rejected)rejectedLinks=rejectedLinks.filter(id=>id!==s.id);
    else acceptedLinks=linked?acceptedLinks.filter(id=>id!==s.id):[...acceptedLinks,s.id];
    resetComparison();render(result);returnToLink(s.id,linked||rejected?'Link decision removed. Comparison updated.':'Items linked. Comparison updated.');
   });
   row.append(button);
   if(!linked&&!rejected){
    const different=el('button','Different items','secondary');
    different.addEventListener('click',()=>{rejectedLinks.push(s.id);resetComparison();render(result);returnToLink(s.id,'Items kept separate. Comparison updated.');});row.append(different);
   }
   panel.append(row);
  }
  $('findings').append(panel);
 }
 const findingCards=[],pageSize=20,pageCount=Math.ceil(data.findings.length/pageSize),pagers=[];
 const makePager=()=>{
  const nav=el('nav',undefined,'finding-pager');nav.setAttribute('aria-label','Finding pages');
  const previous=el('button','Previous findings','secondary'),next=el('button','Next findings','secondary'),status=el('span');
  status.tabIndex=-1;
  previous.type=next.type='button';status.setAttribute('role','status');
  const changePage=(button,page)=>{showFindingPage(page);if(button.disabled)status.focus();};
  previous.addEventListener('click',()=>changePage(previous,findingPage-1));
  next.addEventListener('click',()=>changePage(next,findingPage+1));
  nav.append(previous,status,next);pagers.push({previous,next,status});return nav;
 };
 if(pageCount>1){$('findings').append(el('h3','Findings by page'),makePager());}
 showFindingPage=page=>{
  findingPage=Math.max(0,Math.min(page,Math.max(0,pageCount-1)));
  for(const [i,card] of findingCards.entries())card.hidden=Math.floor(i/pageSize)!==findingPage;
  for(const {previous,next,status} of pagers){
   previous.disabled=findingPage===0;next.disabled=findingPage===pageCount-1;
   status.textContent='Findings '+(findingPage*pageSize+1)+'–'+Math.min((findingPage+1)*pageSize,data.findings.length)+' of '+data.findings.length;
  }
 };
 for(const f of data.findings){
  const card=el('article',undefined,'finding '+f.type),amount=[...f.old,...f.next].some(c=>c.kind==='amount');
  card.id='finding-'+f.id;card.tabIndex=-1;card.dataset.findingPage=String(Math.floor(findingCards.length/pageSize));findingCards.push(card);
  card.append(el('span',f.type==='changed'&&amount?'Fee changed':labels[f.type],'badge'),el('h3',f.scope+' · '+f.field));
  const quotes=el('div',undefined,'quotes');
  const diff=['changed','policy-review'].includes(f.type)&&f.old.length===1&&f.next.length===1&&!f.old[0].sourceColumn&&!f.next[0].sourceColumn?diffQuotes(f.old[0].quote,f.next[0].quote):null;
  for(const [title,list] of [['Previous',f.old],['Proposed',f.next]]){
   const box=el('div',undefined,'quote');box.append(el('strong',title));
   if(!list.length)box.append(el('p','No matching claim extracted.'));
   for(const c of list){
    if(c.scopeQuote)box.append(el('small','Service heading · '+c.scopeQuote));
    for(const quote of c.scopeEvidence||[])box.append(el('small','Supporting scope statement · '+quote));
    if(c.contextQuote)box.append(el('small',(c.scopeQuote?'Document heading · ':'Table heading · ')+c.contextQuote));
    if(c.sourceColumn)box.append(el('small',c.sourceColumn+' · '+c.value+' '+c.field.split(' ').at(-1)));
    if(c.currencySource)box.append(el('small','Currency supplied by reviewer · '+c.field.split(' ').at(-1)));
    const p=el('p'),parts=diff&&!c.sourceColumn?(title==='Previous'?diff.old:diff.next):null;
    if(parts)for(const part of parts)p.append(part.changed?el('mark',part.text,title==='Previous'?'diff-old':'diff-new'):document.createTextNode(part.text));
    else p.textContent=c.quote;
    box.append(p);
    const locate=sourceLocator(title==='Previous'?'old':'new',c.quote);if(locate)box.append(locate);
   }
   quotes.append(box);
  }
  card.append(el('p',f.effect,'effect'),quotes);
  if(f.impact){
   const preview=el('aside',undefined,'impact-preview');preview.append(el('strong','Impact preview'),el('p',f.impact.summary),
    el('small','This compares the cited wording only. Review the full notices before deciding.'));
   if(f.impact.rows?.length){
    const table=el('table',undefined,'option-table'),head=el('thead'),heading=el('tr'),body=el('tbody');
    table.append(el('caption','Evidence options in the cited wording'));
    for(const title of ['Option','Previous','Proposed']){const th=el('th',title);th.scope='col';heading.append(th);}
    head.append(heading);table.append(head);
    for(const row of f.impact.rows){const tr=el('tr'),th=el('th',row.option);th.scope='row';tr.append(th,el('td',row.previous),el('td',row.proposed));body.append(tr);}
    table.append(body);preview.append(table);
   }
   card.append(preview);
  }
  if(diff)card.append(el('p','Highlighted words show the text change.','diff-legend'));
  const controls=reviewControl(reviews,f.id,[['pending','Pending review'],['confirmed','Confirmed for follow-up'],['dismissed','Dismissed after review']]);
  card.append(controls);
  if(f.type==='changed'&&f.old.length&&f.next.length===1){
   const brief=updateBriefPanel(f,{notices:result.notices,getReview:()=>reviews[f.id],
    getContext:()=>assessBriefContext(f,{...data,reviews,sourcePairs}),
    getNeedsReview:()=>briefNeedsReview.has(f.id),markNeedsReview:()=>briefNeedsReview.add(f.id),
    getBrief:()=>updateBriefs[f.id],saveBrief:value=>{
     if(value)updateBriefs[f.id]=value;else delete updateBriefs[f.id];briefNeedsReview.delete(f.id);
     refreshReadiness();
    }});
   briefPanels.push(brief);
   card.append(brief.element);
  }
  if(f.type==='policy-review'&&f.policyTarget){
   const build=el('button','Check a later revision','secondary'),panel=el('section','','policy-check-panel');
   build.type='button';panel.hidden=true;
   const update=()=>{const r=reviews[f.id];build.disabled=!(r?.disposition==='confirmed'&&r.note.trim().length>=5);
    if(!panel.hidden){panel.hidden=true;panel.replaceChildren();}};
   controls.addEventListener('input',update);controls.addEventListener('change',update);update();
   build.addEventListener('click',()=>{
    let check;try{check=createPolicyCheck(f,reviews[f.id]);}catch{return;}
    panel.replaceChildren(el('p','Compare the confirmed wording against a later notice. Other conditions still require review.','hint'));
    const label=el('label','Later notice','review'),revision=el('textarea');revision.rows=5;revision.maxLength=16000;revision.value=$('next').value;label.append(revision);
    const run=el('button','Run wording check','secondary'),save=el('button','Download check JSON','secondary'),out=el('p','','effect');
    run.type=save.type='button';out.setAttribute('role','status');
    run.addEventListener('click',()=>{try{const r=runPolicyCheck(check,revision.value);
     const label={passed:'Target wording matches',failed:'Target wording differs',inconclusive:'Target wording needs review'}[r.status];
     out.textContent=label+' · '+(r.observed?'Expected '+r.expected+' · observed '+r.observed+'. ':'')+r.reason;
    }catch(e){out.textContent=e.message;}});
    save.addEventListener('click',()=>{const url=URL.createObjectURL(new Blob([JSON.stringify(check,null,2)],{type:'application/json'})),a=el('a');
     a.href=url;a.download='rulelight-policy-check.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);});
    panel.append(label,run,save,out);panel.hidden=false;
   });
   card.append(build,panel);
  }
  $('findings').append(card);
 }
 if(pageCount>1)$('findings').append(makePager());
 showFindingPage(findingPage);
 if(!data.findings.length)$('findings').append(el('p',data.withheldForTerminology?'Resolve the terminology suggestions to finish the comparison.':'No differences found in extracted claims. This does not establish equivalence.'));
 refreshReadiness();
}
async function analyze(){
 manualFormDrafts={};exclusionFormDrafts={};findingPage=0;signalReviews={};
 $('report').disabled=true;
 $('analyze').disabled=true;$('export').disabled=true;result=null;attestation=null;sourcePairs=[];sourcePairDraftEdits={};decisionLabs=[];updateBriefs={};briefNeedsReview=new Set();briefPanels=[];evidenceSearch={};labDraft=null;reviews={};coverageReviews={};acceptedLinks=[];rejectedLinks=[];manualClaims={};excludedCoverage={};queueOrder='suggested';resetScenario();$('findings').replaceChildren();$('status').textContent='Analyzing…';
 const modelInput=$('model').value;
 const currencyContexts={old:$('old-currency').value,new:$('next-currency').value};
 const input={old:$('old').value,next:$('next').value,mode:$('mode').value,model:$('mode').value==='llama'?'qwen-local':modelInput,currencyContexts};
 try{
  const sourceCitations=readCitations();
  let data;
  if(STATIC_DEMO)data=analyzeStructured(input);
  else {const r=await fetch('/api/analyze',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(input)});data=await r.json();if(!r.ok)throw Error(data.error);}
  if(input.old!==$('old').value||input.next!==$('next').value||input.mode!==$('mode').value||modelInput!==$('model').value||currencyContexts.old!==$('old-currency').value||currencyContexts.new!==$('next-currency').value||JSON.stringify(sourceCitations)!==JSON.stringify(readCitations())){invalidate();return;}
  const exampleSources=matchingPublicSources();
  result={...data,sourceCitations,...(exampleSources?{exampleSources}:{}),model:input.mode==='local-ai'||input.mode==='llama'?input.model:null,currencyContexts,notices:{previous:input.old,proposed:input.next},sourceImports:sourceImportRecord()};render(result);$('export').disabled=false;$('report').disabled=false;
 }catch(e){$('status').textContent='Analysis failed: '+e.message+'. For local AI, start the selected local server and model.';}
 finally{$('analyze').disabled=false;}
}
$('analyze').addEventListener('click',analyze);
$('restore-file').addEventListener('change',async event=>{
 const file=event.target.files[0];if(!file)return;
 try{
  if(file.size>16000000)throw Error('Review record exceeds 16 MB.');
  const saved=JSON.parse(await file.text());restoreFindingNotes(saved,[]);
  if(Array.isArray(saved.changedStatements)&&!saved.lineage)throw Error('Changed statement records require an evidence trail.');
  if(saved.lineage){const checked=await verifyEvidenceLineage(saved);if(!checked.valid)throw Error(checked.reason);}
  if($('analyze').disabled)throw Error('Wait for the current analysis to finish.');
  if(!['rules','hybrid','local-ai','llama'].includes(saved.mode))throw Error('Unknown analysis mode in saved record.');
  if(STATIC_DEMO&&['local-ai','llama'].includes(saved.mode))
   throw Error('This record requires the local app and its original language model. Your current workspace has been kept.');
  if(saved.mode==='local-ai'&&(typeof saved.model!=='string'||!/^[a-zA-Z0-9_.:-]{1,100}$/.test(saved.model)))
   throw Error('This local-AI record does not identify its model. Select the original model and analyze the notices manually.');
  const savedCitations=validateSourceCitations(saved.sourceCitations||{});
  const restoredSections={};
  for(const [side,id] of [['previous','old'],['proposed','next']]){
   const meta=saved.sourceImports?.[side];
   if([SECTION_FORMAT,EDITED_SECTION_FORMAT].includes(meta?.format)){
    const restored=restoreSectionSource(meta,saved.notices?.[side]);
    if(!restored)throw Error('Invalid '+side+' section provenance. Restore the original record or load the notice again.');
    restoredSections[id]=restored;
   }
  }
  for(const [side,id] of [['old','old-currency'],['new','next-currency']]){
   const value=saved.currencyContexts?.[side]||'';
   if(![...$(id).options].some(o=>o.value===value))throw Error('The saved record contains an unsupported currency context.');
  }
  $('old').value=saved.notices.previous;$('next').value=saved.notices.proposed;setCitations(savedCitations);
  for(const [side,id] of [['old','old-currency'],['new','next-currency']]){
   $(id).value=saved.currencyContexts?.[side]||'';
  }
  importedSources={};
  for(const [side,id,notice] of [['previous','old','previous'],['proposed','next','proposed']]){
   const meta=saved.sourceImports?.[side];
   if(restoredSections[id]){importedSources[id]=restoredSections[id];continue;}
   if(meta&&typeof meta.name==='string'&&meta.name.length<=255&&
    (meta.sha256===null||typeof meta.sha256==='string'&&/^[a-f0-9]{64}$/.test(meta.sha256))){
    importedSources[id]={text:saved.notices[notice],name:meta.name,sha256:meta.sha256,
     format:'HTML converted to editable text',origin:'Saved record, original file not rechecked',
     warnings:Array.isArray(meta.warnings)?meta.warnings.filter(x=>typeof x==='string').slice(0,10).map(x=>x.slice(0,200)):[]};
   }
  }
  $('mode').value=saved.mode;if(saved.mode==='local-ai')$('model').value=saved.model;
  $('modelwrap').hidden=$('mode').value!=='local-ai';
  invalidate();await analyze();
  if(!result)throw Error('Reanalysis failed. Review notes were not restored.');
  const decisions=restoreDecisions(saved,result,{buildManualClaim,buildCoverageExclusion,suggestLinks,resolveLinks});
  manualClaims=decisions.manualClaims;excludedCoverage=decisions.excludedCoverage;
  coverageReviews=decisions.coverageReviews;acceptedLinks=decisions.accepted;rejectedLinks=decisions.rejected;
  const data=prepare(result);
  signalReviews=restoreSignalReviews(saved.signalReviews,result);
  const resolved=resolveLinks(data.claims,data.coverage,data.suggestions,acceptedLinks,rejectedLinks);
  const restored=restoreFindingNotes(saved,resolved.findings);reviews=restored.reviews;
  const restoredPairs=restoreSourcePairs(saved.sourcePairs,data.coverage);sourcePairs=restoredPairs.pairs;
  const restoredLabs=restoreDecisionLabs(saved.decisionLabs,result.notices);decisionLabs=restoredLabs.labs;
  windowReview=restoreRegistrationWindow(saved.registrationWindowReview,result.notices);
  deadlineReview=restoreDeadlineComparison(saved.deadlineComparisonReview,result.notices);
  updateBriefs=Object.fromEntries(Object.entries({...saved.staleUpdateBriefs,...saved.updateBriefs}).flatMap(([id,brief])=>{
   const restored=brief?.findingId===id&&restoreUpdateBrief(brief,brief.findingSnapshot,brief.reviewSnapshot,result.notices);
   return restored?[[id,restored]]:[];
  }));
  briefNeedsReview=new Set(Object.keys(saved.staleUpdateBriefs||{}).filter(id=>updateBriefs[id]));
  const restoredScenario=restoreScenario(saved.fictionalScenario,data.claims,resolved.links);
  if(restoredScenario)scenario=restoredScenario;
  render(result);
  $('file-status').textContent='Restored matching review decisions and '+Object.keys(reviews).length+' finding notes. '+(restored.skipped+decisions.skipped+restoredPairs.skipped+restoredLabs.skipped)+' unmatched items skipped.'+(saved.lineage?' Evidence trail checked.':' No evidence trail was supplied.')+(saved.fictionalScenario&&!restoredScenario?' Fictional scenario could not be restored.':'')+' Confirm the review record again before marking it completed.';
 }catch(e){$('file-status').textContent='Restore failed: '+e.message;}
 finally{event.target.value='';}
});
let exportAcknowledgement='';
// Any edit after the warning requires a fresh acknowledgement.
for(const event of ['input','change'])document.addEventListener(event,()=>{exportAcknowledgement='';},true);
function confirmSavedExport(kind){
 const pending=Object.keys(sourcePairDraftEdits).length>0||!!labDraft||briefPanels.some(p=>p.hasUnsaved());
 if(!pending){exportAcknowledgement='';return true;}
 const signature=JSON.stringify([kind,sourcePairDraftEdits,labDraft,briefPanels.map(p=>p.hasUnsaved())]);
 if(exportAcknowledgement===signature){exportAcknowledgement='';return true;}
 exportAcknowledgement=signature;
 $('status').textContent='Unsaved draft edits will be excluded. Save them first, or select '+(kind==='report'?'Download report':'Export review')+' again to download saved items only.';
 return false;
}
$('report').addEventListener('click',()=>{
 if(!result||!confirmSavedExport('report'))return;
 const data=currentReview();
 const blob=new Blob([reviewReport({...data,registrationWindowReview:windowReview,deadlineComparisonReview:deadlineReview,reviewCompletion:completionRecord(data),documentChanges:documentDeltas(data.claims,data),manualAnnotations:manualClaims,reviews,coverageReviews,signalReviews,sourcePairs,decisionLabs,...briefExport(data),wordingChanges:reviewWordingChanges(data.coverage),excludedSourceExcerpts:excludedCoverage})],{type:'text/plain'});
 const url=URL.createObjectURL(blob),a=el('a');a.href=url;a.download='rulelight-review.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
});
$('export').addEventListener('click',async()=>{
 if(!result||!confirmSavedExport('review'))return;const data=currentReview();
 const record=JSON.parse(JSON.stringify({formatVersion:1,exportedAt:new Date().toISOString(),...data,
  reviewCompletion:completionRecord(data),documentChanges:documentDeltas(data.claims,data),manualAnnotations:manualClaims,
  excludedSourceExcerpts:excludedCoverage,fictionalScenario:scenario.used?scenario:null,reviews,coverageReviews,signalReviews,sourcePairs,decisionLabs,registrationWindowReview:windowReview,deadlineComparisonReview:deadlineReview,...briefExport(data)}));
 try{record.lineage=await buildEvidenceLineage(record);}
 catch(e){record.lineageUnavailable=e.message;$('status').textContent='Evidence trail unavailable. The export will lack an integrity check.';}
 const blob=new Blob([JSON.stringify(record,null,2)],{type:'application/json'});
 const url=URL.createObjectURL(blob),a=el('a');a.href=url;a.download='rulelight-review.json';a.click();
 setTimeout(()=>URL.revokeObjectURL(url),1000);
});
$('section-picker').append(sectionPickerPanel({getTarget:id=>$(id).value,onApply:(id,record)=>{
 if(!['old','next'].includes(id))return;
 delete importedSources[id];clearCitation(id);$(id).value=record.text;$(id+'-currency').value='';invalidate();
 importedSources[id]=record;renderSectionStatus();
 $('file-status').textContent='Selected excerpt loaded into the '+(id==='old'?'previous':'proposed')+' notice.';
}}));
load();




if(STATIC_DEMO){
 for(const value of ['local-ai','llama'])$('mode').querySelector('option[value="'+value+'"]')?.remove();
 document.querySelector('.privacy').innerHTML='<i></i> Browser workspace';
 $('modehint').textContent='Analysis runs in this browser using structured rules and the bundled trained classifier. Local language-model modes are available in the downloadable local app.';
}
