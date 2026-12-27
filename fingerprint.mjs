import fs from 'node:fs/promises';
import crypto from 'node:crypto';
export const productFiles=['core.mjs','fee-phrasing.mjs','document-list.mjs','ml.mjs','model.mjs','linking.mjs','term-ranker.mjs','manual.mjs','diff.mjs','scenario.mjs','witness.mjs','server.mjs','app.mjs','index.html','style.css'];
productFiles.push('scoped-fee-sentence.mjs','application-cost-predicate.mjs');
productFiles.push('relative-fees.mjs','relative-window.mjs','fee-qualification.mjs');
productFiles.push('analysis-engine.mjs','static-config.mjs','exception-review.mjs','deadline-transitions.mjs','deadline-comparison.mjs','deadline-comparison-ui.mjs','deadline-phrasing.mjs','calendar-date.mjs','deadline-scope.mjs');
productFiles.push('exemption-transitions.mjs');
productFiles.push('restore.mjs');
productFiles.push('report.mjs');
productFiles.push('html-import.mjs');
productFiles.push('document-delta.mjs');
productFiles.push('document-alignment.mjs');
productFiles.push('regression-core.mjs');
productFiles.push('review-completion.mjs');
productFiles.push('review-signals.mjs','source-citations.mjs');
productFiles.push('policy-review.mjs');
productFiles.push('vendor/diff-match-patch.mjs','vendor/LICENSE.diff-match-patch');
productFiles.push('evidence-lineage.mjs','verify-lineage.mjs');
productFiles.push('policy-regression.mjs','policy-regression-runner.mjs');
productFiles.push('source-pairs.mjs');
productFiles.push('semantic-engine.mjs','semantic-review.mjs','notice-map.mjs','source-location.mjs',
 'reviewer-model.mjs','decision-lab.mjs','decision-lab-ui.mjs','document-model-check.mjs','lab-draft.mjs','lab-draft-parser.mjs',
 'fee-schedule-review.mjs','fee-schedule-ui.mjs','update-brief.mjs','update-brief-ui.mjs','update-brief-context.mjs');
productFiles.push('evidence-passages.mjs','evidence-finder-ui.mjs','evidence-ranker.mjs','evidence-ranker-model.mjs');
productFiles.push('notice-sections.mjs','section-provenance.mjs','section-picker-ui.mjs','notice-search.mjs');
productFiles.push('registration-window.mjs','registration-window-ui.mjs');
export async function fingerprint(){
 const hashes={};
 for(const name of productFiles)hashes[name]=crypto.createHash('sha256').update(await fs.readFile(new URL(name,import.meta.url))).digest('hex');
 return crypto.createHash('sha256').update(JSON.stringify(hashes)).digest('hex');
}
export async function fileHash(name){
 return crypto.createHash('sha256').update(await fs.readFile(new URL(name,import.meta.url))).digest('hex');
}
export async function suiteFingerprint(){
 const tests=(await fs.readdir(new URL('.',import.meta.url))).filter(n=>n.endsWith('.test.mjs')).sort();
 const files=[...tests,'fingerprint.mjs','verify.mjs','browser-check.mjs','browser-target.mjs','local-listen.mjs','demo-snapshot.mjs','record-demo.mjs','record-cli.mjs','preview.mjs','video-check.mjs','judge.mjs','judge-rubric.mjs','judge-assessments.json','ranked-assessments.json','study.mjs','study-cases.mjs','source-benchmark.mjs','historical-fees.mjs','stress-evaluate.mjs','triage-evaluate.mjs','triage-holdout.mjs','property-check.mjs','visual-check.mjs','us-fees-benchmark.mjs','uk-fees-benchmark.mjs','review-ranking.mjs','term-ranker-evaluate.mjs'];
 files.push('term-source-benchmark.mjs','source-list-probe.mjs','live-browser-cli.mjs','judge-evidence.mjs','desk-study.mjs','desk-study.html','desk-study.css','desk-study-client.mjs','desk-study-browser.mjs');
 files.push('probe-recheck.mjs','independent-probe/doc-fee/cases.json','independent-probe/doc-fee/results.json');
 files.push('annotation-benchmark.mjs','change-table-benchmark.mjs');
 files.push('second-review-evaluate.mjs','independent-probe/second-review/cases.json','study-report.mjs');
 files.push('benchmark-runner.mjs');
 files.push('regression-runner.mjs');
 files.push('passport-history-probe.mjs');
 files.push('simulated-review-cases.mjs','simulated-reviewers.mjs');
 files.push('public-fee-probe.mjs','term-ablation-probe.mjs','local-model-benchmark.mjs');
 files.push('model-trial-check.mjs','model-trial-manifest.json','local-model-benchmark.json');
 files.push('public-holdout-evaluate.mjs',...['v1','v2','v3'].map(v=>'independent-probe/public-holdout-'+v+'/cases.json'));
 files.push('document-holdout-evaluate.mjs','independent-probe/document-holdout-v4/cases.json');
 files.push('document-transfer-evaluate.mjs','independent-probe/document-holdout-v5/cases.json');
 files.push('document-transfer-v6.mjs','independent-probe/document-holdout-v6/cases.json');
 files.push('document-transfer-v7.mjs','independent-probe/document-holdout-v7/cases.json');
 files.push('document-transfer-v8.mjs','independent-probe/document-holdout-v8/cases.json',
  'document-transfer-v9.mjs','independent-probe/document-holdout-v9/cases.json','logic-navigation-evaluate.mjs');
 files.push('document-qualifier-evaluate.mjs','experiments/document-qualifiers/cases.json',
  'experiments/document-qualifiers/baseline.json');
 files.push('make-claims.mjs','video-exemption-example.mjs',
  'experiments/real-sentence-mutation-v1/corpus.json','experiments/real-sentence-mutation-v1/PLAN.md',
  'experiments/real-sentence-mutation-v1/FROZEN.md','experiments/real-sentence-mutation-v1/evaluate.mjs');
 files.push(...['corpus.json','PLAN.md','FROZEN.md','evaluate.mjs'].map(n=>'experiments/real-sentence-mutation-v3/'+n),
  ...['corpus.json','PLAN.md','FROZEN.md','evaluate.mjs'].map(n=>'experiments/real-sentence-mutation-v2/'+n),
  ...['PLAN.md','FROZEN.md','run.mjs','verifier.mjs','verifier.test.mjs'].map(n=>'experiments/ai-ablation-v1/'+n));
 files.push(...['ranker.mjs','model.json','train.mjs','evaluate.mjs','product-transfer.mjs',
  'export-model.mjs','audit-index.mjs','audit-conditionalqa.mjs','ui-flow/driver.mjs','ui-flow/run.mjs',
  'data/dev.json','data/train-subset.json','data/documents-subset.json']
  .map(n=>'experiments/conditionalqa/'+n));
 files.push(...['cases.json','prepare.mjs','evaluate.mjs'].map(n=>'experiments/real-version-transfer/'+n));
 files.push(...['driver.mjs','run.mjs'].map(n=>'experiments/section-picker-flow/'+n));
 files.push(...['case.json','evaluate.mjs','registration-window-evaluate.mjs'].map(n=>'experiments/dated-notice-transfer/'+n));
 files.push(...['clean-cases.json','evaluate.mjs'].map(n=>'experiments/alea-redline-transfer/'+n));
 files.push(...['driver.mjs','run.mjs'].map(n=>'experiments/registration-window-flow/'+n));
 files.push(...['cases.json','evaluate.mjs','post-change.mjs'].map(n=>'experiments/registration-external-check/'+n));
 files.push('experiments/evidence-scope-probe/evaluate.mjs','experiments/evidence-scope-probe/PROTOCOL.md');
 files.push('experiments/evidence-scope-flow/driver.mjs','experiments/evidence-scope-flow/run.mjs');
 files.push('record-story.mjs','story-scenes.mjs','story-video-check.mjs','record-judge.mjs',
  'judge-scenes.mjs','judge-opening.mjs','record-evidence.mjs','assemble-judge.mjs','check-judge-video.mjs');
 files.push('build-chronology.mjs');
 files.push('model-trial-core-snapshot.txt');
 files.push(...['run.mjs','manual-topk.mjs','PROTOCOL.md'].map(n=>'experiments/ranker-cross-notice/'+n));
 files.push('build-static.mjs','static-browser-check.mjs','experiments/deadline-transfer/cases.json','experiments/deadline-transfer/evaluate.mjs');
 files.push(...['cases.json','evaluate.mjs','PROTOCOL.md'].map(n=>'experiments/blind-fee-exemption/'+n),
  ...['cases.json','evaluate.mjs','PROTOCOL.md'].map(n=>'experiments/public-fee-pairs/'+n));
 files.push('experiments/blind-fee-exemption/pre-scoped-price-results.json',
  ...['driver.mjs','run.mjs'].map(n=>'experiments/exemption-flow/'+n));
 files.push(...['driver.mjs','run.mjs'].map(n=>'experiments/deadline-comparison-flow/'+n),
  'experiments/paired-deadline-transfer/prior-sources.json','experiments/paired-deadline-transfer/evaluate.mjs',
  'experiments/scripted-review-check/run.mjs','experiments/deadline-novel-phrasing/cases.json',
  'experiments/deadline-novel-phrasing/evaluate.mjs');
 files.push('experiments/public-amendments/cases.json','experiments/public-amendments/evaluate.mjs');
 files.push('experiments/fee-language-challenge/cases.json','experiments/fee-language-challenge/evaluate.mjs');
 files.push('experiments/public-notice-pairs/cases.json','experiments/public-notice-pairs/evaluate.mjs');
 files.push('experiments/public-pair-retrieval/run.mjs');
 files.push('blind-score-store.mjs','score-blind-lib.mjs','score-blind-real.mjs','score-review-diagnostics.mjs',
  'blind-source-audit.mjs','blind-excluded-sources.json','build-blind-exclusions.mjs');
 files.push(...['PLAN.md','FROZEN.md','run.mjs','verifier.mjs','verifier.test.mjs'].map(n=>'experiments/ai-pair-verifier-v2/'+n));
 files.push('experiments/source-pair-draft-flow/driver.mjs','experiments/source-pair-draft-flow/run.mjs');
 files.push('experiments/update-brief-flow/driver.mjs','experiments/update-brief-flow/run.mjs','winner-source-audit.json','make-handoff.mjs','make-comparison.mjs');
 files.push('experiments/finding-pages-flow/driver.mjs','experiments/finding-pages-flow/run.mjs');
 files.push(...['corpus.json','PLAN.md','FROZEN.md','evaluate.mjs'].map(n=>'experiments/real-guidance-mutation-v4/'+n));
 files.push('make-video-excerpt.mjs','video-public-excerpt.json');
 files.push(...['cases.json','PLAN.md','FROZEN.md','evaluate.mjs','before.json'].map(n=>'experiments/login-help-revisions/'+n),
  ...['corpus.json','PLAN.md','FROZEN.md','evaluate.mjs'].map(n=>'experiments/real-login-mutation-v5/'+n));
 files.push(...['corpus.json','PLAN.md','FROZEN.md','evaluate.mjs'].map(n=>'experiments/section508-mutation-v6/'+n));
 files.push(...['corpus.json','PLAN.md','FROZEN.md','evaluate.mjs'].map(n=>'experiments/uswds-mutation-v7/'+n));
 files.push('prepare-video-evidence.mjs','release-gates.mjs',...['PLAN.md','FROZEN.md','run.mjs','features.mjs','model.json','results.json'].map(n=>'experiments/pairwise-ranker-v1/'+n));
 files.push('fee-link-review.test.mjs',...['driver.mjs','run.mjs'].map(n=>'experiments/fee-link-flow/'+n));
 files.push(...['queue-evidence-proxy','queue-evidence-proxy-v2'].flatMap(v=>
  ['PLAN.md','FROZEN.json','run.mjs'].map(n=>'experiments/'+v+'/'+n)));
 files.push(...['PLAN.md','FROZEN.json','run.mjs','model.json','results.json'].map(n=>'experiments/pairwise-retrieval-v1/'+n));
 files.push(...['PLAN.md','FROZEN.json','prepare.mjs','evaluate.mjs','compare-pre.mjs','corpus.json','results.json','pre-change/manifest.json',
  ...['real-sentence-mutation-v1','real-sentence-mutation-v2','real-sentence-mutation-v3','real-guidance-mutation-v4',
   'real-login-mutation-v5','section508-mutation-v6','uswds-mutation-v7'].map(n=>'pre-change/'+n+'.json')]
  .map(n=>'experiments/modal-prose-v1/'+n));
 const hashes={product:await fingerprint()};
 for(const name of files)hashes[name]=await fileHash(name);
 return crypto.createHash('sha256').update(JSON.stringify(hashes)).digest('hex');
}
