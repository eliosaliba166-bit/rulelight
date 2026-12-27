import fs from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {listBlindScores} from './blind-score-store.mjs';
import {fingerprint} from './fingerprint.mjs';

const read=async name=>JSON.parse(await fs.readFile(new URL(name,import.meta.url),'utf8'));
const pct=x=>(100*x).toFixed(1)+'%';
const interval=x=>x.map(pct).join('–');
export async function renderClaims(){
 const [mutation,mutation2,mutation3,guidance,login,section,uswds,loginRevisions,qualifiers,pairs,retrieval,queue,pairwise,modal,surfacing,slots,ablation,blindBaseline,verifier,heldout]=await Promise.all([
  read('experiments/real-sentence-mutation-v1/results.json'),
  read('experiments/real-sentence-mutation-v2/results.json'),
  read('experiments/real-sentence-mutation-v3/results.json'),
  read('experiments/real-guidance-mutation-v4/results.json'),
  read('experiments/real-login-mutation-v5/results.json'),
  read('experiments/section508-mutation-v6/results.json'),
  read('experiments/uswds-mutation-v7/results.json'),
  read('experiments/login-help-revisions/after.json'),
  read('experiments/document-qualifiers/results.json'),
  read('experiments/public-notice-pairs/results.json'),
  read('experiments/public-pair-retrieval/results.json'),
  read('experiments/queue-evidence-proxy-v2/results.json'),
  read('experiments/pairwise-retrieval-v1/results.json'),
  read('experiments/modal-prose-v1/results.json'),
  read('experiments/surfacing-dev-v1/results.json'),
  read('experiments/slots-dev-v1/results.json'),
  read('claude-brief/ai-ablation-results-model.json'),
  fs.readFile(new URL('claude-brief/blind-real-v1/RESULTS.txt',import.meta.url),'utf8'),
  fs.readFile(new URL('experiments/ai-verifier-v3/RESULTS.md',import.meta.url),'utf8'),
  read('claude-brief/heldout-v2-results.json')]);
 const rows=['| Evidence | Result | Interpretation |','| --- | --- | --- |'];
 for(const [version,result] of [['v1',mutation],['v2',mutation2],['v3',mutation3]])for(const mode of ['rules','hybrid']){
  const m=result.modes[mode];
  rows.push('| Public-sentence mutations '+version+', '+mode+' | '+m.found+'/'+m.mutations+' changes, '+pct(m.recall)+' (bootstrap 95% '+interval(m.recall95)+'); '+m.falseControls.length+'/'+m.sentences+' false controls observed | Development-exposed synthetic edits, not real policy changes. |');
 }
 for(const mode of ['rules','hybrid']){const m=guidance.modes[mode];rows.push('| GSA guidance mutations v4, '+mode+' | '+m.found+'/'+m.mutations+' structured changes; '+m.extractedBoth+'/'+m.mutations+' extracted on both sides; '+m.falseControls.length+'/'+m.sentences+' false controls | Synthetic modality changes in general guidance, outside the supported document-list scope. |');}
 for(const mode of ['rules','hybrid']){const m=login.modes[mode];rows.push('| Login.gov help mutations v5, '+mode+' | '+m.found+'/'+m.mutations+' structured changes; '+m.falseControls.length+'/'+m.sentences+' false controls | Synthetic edits to general help prose. |');}
 for(const mode of ['rules','hybrid']){const m=section.modes[mode];rows.push('| Section508 guidance v6, '+mode+' | '+m.detected+'/'+m.mutations+' structured changes; '+m.falseControls.length+'/'+(m.sentences-m.mutations)+' false controls | Hypothetical modality edits outside the supported document-list scope. |');}
 for(const mode of ['rules','hybrid']){const m=uswds.modes[mode];rows.push('| USWDS guidance v7, '+mode+' | '+m.detected+'/'+m.mutations+' structured changes; '+m.falseControls.length+'/'+(m.sentences-m.mutations)+' false controls | Synthetic modality edits to design guidance, outside document-list scope. |');}
 rows.push('| Selected Login.gov revisions | '+loginRevisions.modes.rules.durationDetected+'/'+loginRevisions.modes.rules.durationExpected+' duration prompts | Developer-selected, gold-assisted excerpts. No independent accuracy claim. |');
 rows.push('| Document qualifiers | '+qualifiers.comparedCorrect+' correct comparisons, '+qualifiers.safeAbstentions+' correct abstentions, '+qualifiers.incorrect+' incorrect / '+qualifiers.total+' cases | Authored development challenge. |');
 rows.push('| Public notice dates | '+pairs.comparisonExact+'/'+pairs.pairs+' exact, '+pairs.reviewerYearExact+'/'+pairs.pairs+' with supplied years | Gold-assisted endpoints and scope. |');
 rows.push('| Public-pair retrieval | Learned '+retrieval.learned.top1+'/'+retrieval.learned.queries+', BM25 '+retrieval.bm25.top1+'/'+retrieval.bm25.queries+' | Authored queries, repeated orderings of the same pairs. |');
 rows.push('| Review queue evidence proxy | Suggested MRR '+queue.metrics.suggested.mrr.toFixed(3)+', condition-only '+queue.metrics.condition.mrr.toFixed(3)+'; '+queue.scored+' questions | Development-exposed ConditionalQA overlap proxy. Query-independent queue, no editor outcomes. |');
 rows.push('| Pairwise retrieval experiment | MRR '+pairwise.aggregate.pairwise.reciprocalRank.toFixed(3)+' pairwise, '+pairwise.aggregate.pointwise.reciprocalRank.toFixed(3)+' current ranker, '+pairwise.aggregate.bm25.reciprocalRank.toFixed(3)+' BM25; '+pairwise.evaluated+' questions | Development-exposed. Pairwise model was not integrated. |');
 rows.push('| Literal modal wording, rules | '+modal.modes.rules.detected+'/'+modal.modes.rules.changes+' review prompts; '+modal.modes.rules.falseControls+'/'+modal.modes.rules.controls+' false modal prompts | Development-exposed synthetic word substitutions in ConditionalQA excerpts. Not legal effects. |');
 rows.push('| Changed-statement surfacing, surfacing-dev-v1 | '+surfacing.substantivePairs.surfaced+'/'+surfacing.substantivePairs.total+' substantive pairs surfaced; '+surfacing.unchangedControls.surfaced+'/'+surfacing.unchangedControls.total+' unchanged controls; '+surfacing.wordingOnlyPairs.surfaced+'/'+surfacing.wordingOnlyPairs.total+' wording-only pairs surfaced | '+surfacing.label+' GOV.UK development data; surfaced statements are not structured interpretations. |');
 rows.push('| Typed slots, slots-dev-v1 | '+slots.inScope.structured+'/'+slots.inScope.n+' in-scope structured; '+slots.inScope.surfaced+'/'+slots.inScope.n+' structured or surfaced; controls '+slots.unchangedControls.structured+'/'+slots.unchangedControls.n+'; wording-only '+slots.wordingOnly.structured+'/'+slots.wordingOnly.n+' structured | '+slots.label+' AI-labelled GOV.UK data; not independently adjudicated. |');
 rows.push('| AI numeric verifier, ai-verifier-v3 | '+verifier.match(/Correct fee-kind accepts: (\d+)/)?.[1]+'/'+verifier.match(/Accepted: (\d+)/)?.[1]+' accepted proposals correct; '+verifier.match(/Wrong accepts: (\d+)/)?.[1]+' wrong accepts | Development-exposed replay; '+ablation.metrics.model.found+'/'+ablation.metrics.model.total+' detected and no measured gain. |');
 const baseline=blindBaseline.match(/all substantive structured (\d+\/\d+)/)?.[1]||'not available';
 rows.push('| blind-real-v1 baseline on previous build | '+baseline+' structured | AI-labelled real GOV.UK sentences; development data from now on. No human adjudication. |');
 rows.push('| Held-out real GOV.UK set scored by an independent reviewer | Surfaced '+heldout.pairLevel.substantiveSurfaced+'/'+heldout.pairLevel.substantiveChanges+' substantive changes; '+heldout.pairLevel.unchangedControlsSurfaced+'/'+heldout.pairLevel.unchangedControls+' unchanged controls surfaced; structured findings '+heldout.pairLevel.substantiveStructuredFindings+'/'+heldout.pairLevel.substantiveChanges+'; notice level changed '+heldout.noticeLevel.changedSurfaced+' and unchanged '+heldout.noticeLevel.unchangedSurfaced+' | AI-labelled, no human check; mostly tax and benefit rates outside the interpreted grammar. |');
 const product=await fingerprint(),score=(await listBlindScores()).find(s=>s.report.productFingerprint===product);
 if(score){
  const m=score.report.conditions['rules-none'].summary;
  rows.push('| Real-notice evaluation | '+m.found+'/'+m.expected+' labelled changes; '+m.controlsWithFalseAlert+'/'+m.controls+' controls with false alerts | '+score.report.exposure+'; AI labels, strict scope and quote matching. [Result](experiments/rulelight-blind-scores/'+score.name+') |');
 }else rows.push('| Blind real-notice evaluation | No score for this build | Independent labels and scoring are still needed. |');
 rows.push('| Editor outcomes | None collected | No measured time savings or user benefit. |');
 const table=rows.join('\n');
 const summary=['| Evidence | Result |','| --- | --- |',
  '| surfacing-dev-v1 | '+surfacing.substantivePairs.surfaced+'/'+surfacing.substantivePairs.total+' substantive surfaced; '+surfacing.unchangedControls.surfaced+'/'+surfacing.unchangedControls.total+' unchanged surfaced; '+surfacing.wordingOnlyPairs.surfaced+'/'+surfacing.wordingOnlyPairs.total+' wording-only surfaced |',
  '| slots-dev-v1 | '+slots.inScope.structured+'/'+slots.inScope.n+' structured; '+slots.inScope.surfaced+'/'+slots.inScope.n+' structured or surfaced |',
  '| ai-verifier-v3 | 5/20 accepted fee-kind proposals correct; 15 wrong; no measured gain |',
  '| blind-real-v1 baseline, previous build | '+baseline+' structured; AI-labelled real GOV.UK sentences, development data from now on |',
  '| Held-out real GOV.UK set, independent reviewer | Surfaced '+heldout.pairLevel.substantiveSurfaced+'/'+heldout.pairLevel.substantiveChanges+' substantive changes; '+heldout.pairLevel.unchangedControlsSurfaced+'/'+heldout.pairLevel.unchangedControls+' unchanged controls surfaced; structured findings '+heldout.pairLevel.substantiveStructuredFindings+'/'+heldout.pairLevel.substantiveChanges+'; notice level changed '+heldout.noticeLevel.changedSurfaced+' and unchanged '+heldout.noticeLevel.unchangedSurfaced+' |',
  '| Editor outcomes | None collected; no user outcomes measured |'].join('\n');
 const contribution='# AI contribution\n\nRulelight combines deterministic extraction with a trained passage ranker and review prioritisation; the optional local model has no measured gain on the cited run. These results describe separate tasks, not a combined accuracy score.\n\n'+table+'\n\nThe development runs use AI-labelled exposed data without independent adjudication. The held-out set is also AI-labelled with no human or expert check; most substantive changes are tax or benefit rates outside the interpreted grammar. Surfacing is not interpretation. Selection was reviewer-biased, and pairing used token overlap rather than Rulelight. The separate unseen-wording check found 9 of 15 new fee wordings. No editor outcomes measured. AI coding assistance was used during development; see [build chronology](BUILD-CHRONOLOGY.md) for the recorded account.\n';
 return {block:'<!-- EVIDENCE:START -->\n'+summary+'\n<!-- EVIDENCE:END -->',contribution,
  table:'# Evidence table\n\nGenerated by `node make-claims.mjs --write`. Each row measures a different task.\n\n'+table+'\n\nThe mutation intervals resample source sentences with their trials together. Zero-event bootstrap intervals can collapse and cannot bound failures on unseen sources. The convenience sample does not support population accuracy claims. [Login.gov v5 protocol](experiments/real-login-mutation-v5/PLAN.md) and [misses](experiments/real-login-mutation-v5/results.json) record the new source-family check. [USWDS v7 protocol](experiments/uswds-mutation-v7/PLAN.md) and [misses](experiments/uswds-mutation-v7/results.json). [Section508 v6 protocol](experiments/section508-mutation-v6/PLAN.md) and [misses](experiments/section508-mutation-v6/results.json) record a further guidance check. [Selected real revisions](experiments/login-help-revisions/PLAN.md) include before/after results. The [GSA guidance protocol](experiments/real-guidance-mutation-v4/PLAN.md) and [v4 misses](experiments/real-guidance-mutation-v4/results.json) cover a different genre, with overlapping US federal context. See the [v1 protocol](experiments/real-sentence-mutation-v1/PLAN.md), [v1 misses](experiments/real-sentence-mutation-v1/results.json), [v2 frozen hashes](experiments/real-sentence-mutation-v2/FROZEN.md) and [v2 misses](experiments/real-sentence-mutation-v2/results.json), [v3 protocol](experiments/real-sentence-mutation-v3/PLAN.md) and [v3 misses](experiments/real-sentence-mutation-v3/results.json).\n'};
}
export async function checkClaims(write=false){
 const {block,table,contribution}=await renderClaims(),readText=async n=>fs.readFile(new URL(n,import.meta.url),'utf8');
 const readme=await readText('README.md'),pattern=/<!-- EVIDENCE:START -->[\s\S]*?<!-- EVIDENCE:END -->/;
 if(!pattern.test(readme))throw Error('README evidence markers missing');
 const expected=readme.replace(pattern,()=>block);
 const repo=await readText('README-REPO.md').catch(()=>null);
 if(repo!==null&&!pattern.test(repo))throw Error('Repository README evidence markers missing');
 if(write){if(repo!==null)await fs.writeFile(new URL('README-REPO.md',import.meta.url),repo.replace(pattern,()=>block));await fs.writeFile(new URL('README.md',import.meta.url),expected);await fs.writeFile(new URL('EVIDENCE-TABLE.md',import.meta.url),table);await fs.writeFile(new URL('AI-CONTRIBUTION.md',import.meta.url),contribution);}
 else if(expected!==readme||readme.split('\n').length>81||(repo!==null&&(repo!==repo.replace(pattern,()=>block)||repo.split('\n').length>81))||await readText('EVIDENCE-TABLE.md')!==table||await readText('AI-CONTRIBUTION.md')!==contribution)throw Error('Generated evidence is stale');
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)await checkClaims(process.argv.includes('--write'));
