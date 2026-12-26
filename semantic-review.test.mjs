import {test} from 'node:test';
import assert from 'node:assert/strict';
import {compareSelectedClauses,parseNotice} from './semantic-engine.mjs';
import {semanticPreview,selectedSemanticPreview,logicExample} from './semantic-review.mjs';
import {reviewReport} from './report.mjs';
test('guided example produces source-linked symbolic witnesses',()=>{
 const p=semanticPreview(logicExample.old,logicExample.next),s=p.services[0];
 assert.equal(s.relation,'narrowed');assert.ok(s.witnesses.previousOnly);
 for(const [side,text] of [['previous',logicExample.old],['proposed',logicExample.next]])
  for(const span of s.evidence[side])assert.equal(text.slice(span.start,span.end),span.quote);
 const report=reviewReport({findings:[],coverage:[],semanticPreview:p});
 assert.match(report,/Document logic preview/);assert.match(report,/Previous-only|previousOnly/);
});
test('standalone clauses require explicit reviewer scope confirmation',()=>{
 const a='Send a passport or a driving licence.',b='Send a passport and a driving licence.';
 assert.equal(compareSelectedClauses(a,b).status,'inconclusive');
 const p=selectedSemanticPreview(a,b,true);
 assert.equal(p.services[0].relation,'narrowed');
 const source=p.services[0].evidence.previous[0];
 assert.equal(a.slice(source.start,source.end),source.quote);
 assert.equal(parseNotice(a).rules.length,0);
 assert.equal(selectedSemanticPreview(a,b,false).status,'inconclusive');
});
test('ambiguous, mixed-scope and multiple selected instructions abstain',()=>{
 for(const [a,b] of [
  ['Send a passport only.','Send a passport.'],
  ['Send a passport. Send a licence.','Send a passport.'],
  ['For housing, applicants must provide a passport.','For parking, applicants must provide a passport.'],
  ['Send a passport or a licence and a certificate.','Send a passport.']])
  assert.equal(compareSelectedClauses(a,b,true).status,'inconclusive',a);
 assert.equal(semanticPreview('Contact us.','Contact the office.'),null);
});

test('preview separates a supported service from a service with unsupported text',()=>{
 const a='For housing renewal, bring a passport. For parking permits, fees are refundable.';
 const b='For housing renewal, bring a passport or a bank statement. For parking permits, bring a driving licence.';
 const preview=semanticPreview(a,b);
 assert.equal(preview.status,'grouped');
 assert.equal(preview.services.find(s=>s.scope==='housing renewal').relation,'broadened');
 assert.equal(preview.services.find(s=>s.scope==='parking permits').status,'inconclusive');
 assert.equal(semanticPreview(a+' Unless a waiver applies.',b).status,'inconclusive');
});
test('quantities, channels, broad labels and compound qualifiers remain manual',()=>{
 for(const [a,b] of [
  ['Send one passport photo.','Send two passport photos.'],
  ['Send a passport photo.','Send a passport photograph.'],
  ['Send a passport for children.','Send a passport for adults.'],
  ['Send a passport by post.','Send a passport online.'],
  ['Send evidence of the legal name change.','Send a document proving the legal name change.'],
  ['Send a passport and a passport.','Send a passport.'],
  ['Send a passport and a driving licence if you are a minor.','Send a passport.']
 ])assert.equal(compareSelectedClauses(a,b,true).status,'inconclusive',a);
 assert.equal(compareSelectedClauses('Send a driving license.','Send a driving licence.',true).relation,'same');
 assert.equal(compareSelectedClauses('Send a passport if a parent is present.',
  'Send a passport if the parent is present.',true).status,'inconclusive');
 const q='Send a passport unless less.';
 const parsed=parseNotice(q,{allowStandalone:true}).rules[0];
 assert.equal(q.slice(parsed.conditionSource.start,parsed.conditionSource.end),'less');
});
