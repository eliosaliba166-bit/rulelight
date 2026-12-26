import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseNotice,compareNotices,compareServices} from './semantic-engine.mjs';
const notice=body=>'For housing renewal, applicants '+body+'.';
const compare=(a,b)=>compareNotices(notice(a),notice(b));

test('alternatives, conjunctions and explicit parentheses use document-set logic',()=>{
 const cases=[
  ['must provide a passport or a driving licence','must provide a passport and a driving licence','narrowed'],
  ['must provide a passport and a driving licence','must provide a passport or a driving licence','broadened'],
  ['must provide a passport or a driving licence','must provide a driving licence or a passport','same'],
  ['must provide (a passport and a driving licence) or a birth certificate','must provide a birth certificate','narrowed'],
  ['must provide a passport','must not provide a passport','incompatible'],
  ['must provide a passport','must provide a driving licence','overlap'],
  ['must provide a passport. For housing renewal, applicants must provide a bank statement',
   'must provide a passport and a bank statement','same']
 ];
 for(const [a,b,relation] of cases){const r=compare(a,b);assert.equal(r.status,'compared',JSON.stringify(r));assert.equal(r.relation,relation,a);}
});
test('conditional exceptions are evaluated for the same named condition',()=>{
 const r=compare('must provide a passport unless you are exempt','must provide a passport if you are exempt');
 assert.equal(r.status,'compared');assert.equal(r.relation,'overlap');
 assert.deepEqual(r.witnesses.previousOnly.conditions,['you are exempt']);
 assert.deepEqual(r.witnesses.proposedOnly.conditions,[]);
 assert.equal(compare('must provide a passport except when you are exempt','must provide a passport unless you are exempt').relation,'same');
 assert.equal(compare('must provide a passport if you apply online','must provide a passport if you apply by post').status,'inconclusive');
});
test('source offsets reproduce original scope, sentence, expression and each leaf',()=>{
 const source='  For housing renewal, applicants must provide a passport unless you are exempt.\n';
 const result=parseNotice(source);assert.equal(result.issues.length,0);
 const rule=result.rules[0];
 const verify=s=>assert.equal(source.slice(s.start,s.end),s.quote);
 for(const s of [rule.source,rule.scopeSource,rule.expressionSource,rule.conditionSource])verify(s);
 const visit=n=>n.type==='document'?verify(n.source):n.children.forEach(visit);
 visit(rule.expression);
});
test('service scopes and all source text must be supported',()=>{
 const a=notice('must provide a passport');
 for(const b of ['For parking permits, applicants must provide a passport.',
  a+'\nAn additional fee may apply.', 'Applicants must provide a passport.',
  'For housing renewal, applicants must provide a passport or a licence and a bank statement.',
  'For housing renewal, applicants must provide a passport if you are exempt or you apply online.',
  'For housing renewal, applicants must not provide a passport and a licence.']){
  assert.equal(compareNotices(a,b).status,'inconclusive',b);
 }
});
test('supported qualifiers imply the base document, while unknown overlaps abstain',()=>{
 const r=compare('must provide a passport','must provide a valid passport');
 assert.equal(r.relation,'narrowed');assert.equal(r.domain.assignments,3);
 assert.deepEqual(r.witnesses.previousOnly.documents,['passport']);
 assert.equal(compare('must provide a passport and a valid passport','must provide a valid passport').relation,'same');
 assert.equal(compare('must provide a digital photograph','must provide a printed photograph').relation,'overlap');
 assert.equal(compare('must provide a passport','must provide a copy of a passport').status,'inconclusive');
 assert.equal(compare('must provide a passport','must provide a passport issued within six months').status,'inconclusive');
});

test('qualified expressions agree with an independent constrained truth table',()=>{
 const labels=['passport','valid passport','birth certificate','original birth certificate'];
 const worlds=Array.from({length:16},(_,i)=>i).filter(i=>(!(i&2)||(i&1))&&(!(i&8)||(i&4)));
 const expressions=[];
 for(let i=0;i<labels.length;i++)for(let j=i;j<labels.length;j++)for(const op of ['and','or']){
  const text=i===j?'a '+labels[i]:'a '+labels[i]+' '+op+' a '+labels[j];
  const accepted=worlds.filter(w=>op==='and'?!!(w&(1<<i))&&!!(w&(1<<j)):!!(w&((1<<i)|(1<<j))));
  expressions.push({text,accepted});
 }
 for(const a of expressions)for(const b of expressions){
  const shared=a.accepted.filter(w=>b.accepted.includes(w)).length;
  const expected=shared===a.accepted.length&&shared===b.accepted.length?'same':
   shared===b.accepted.length?'narrowed':shared===a.accepted.length?'broadened':!shared?'incompatible':'overlap';
  assert.equal(compare('must provide '+a.text,'must provide '+b.text).relation,expected,a.text+' / '+b.text);
 }
});
test('contradictions and oversized domains abstain',()=>{
 const a=notice('must provide a passport')+' '+notice('must not provide a passport');
 assert.equal(compareNotices(a,notice('must provide a passport')).status,'inconclusive');
 const docs=['passport','driving licence','birth certificate','bank statement','rent bill','tax record',
  'school letter','medical report','consent form','marriage certificate','insurance card'];
 assert.equal(compare('must provide '+docs.join(' or '),'must provide a passport').status,'inconclusive');
});
test('alternate scope prefixes preserve meaning',()=>{
 const r=compareNotices('Applicants for housing renewal must provide a passport.',
  'To apply for housing renewal, you must submit a passport.');
 assert.equal(r.relation,'same');
 const list=compareNotices('For age verification, bring a birth certificate, a passport, or a baptism record.',
  'Bring a passport or a birth certificate for age verification.');
 assert.equal(list.relation,'narrowed');
 assert.equal(list.previous.rules[0].expression.children[2].source.quote,'a baptism record');
});
test('unconditional and conditional requirements can be compared for one named fact',()=>{
 assert.equal(compare('must provide a passport','must provide a passport unless you are exempt').relation,'broadened');
 assert.equal(compareNotices(notice('must provide a passport if you apply online')+' '+notice('must provide a bank statement if you apply by post'),
  notice('must provide a passport if you apply online')+' '+notice('must provide a bank statement if you apply by post')).status,'inconclusive');
});
test('multiple services retain original offsets and missing services remain unknown',()=>{
 const a='For housing renewal, bring a passport. For parking permits, bring a driving licence.';
 const b='For housing renewal, bring a passport or a bank statement.';
 const r=compareServices(a,b);
 assert.equal(r.status,'grouped');
 assert.equal(r.services.find(x=>x.scope==='housing renewal').result.relation,'broadened');
 assert.equal(r.services.find(x=>x.scope==='parking permits').result.status,'inconclusive');
 const s=r.services[1].result.previous.rules[0].source;
 assert.equal(a.slice(s.start,s.end),s.quote);
});

test('unsupported scoped text blocks only its named service, while unscoped caveats block all',()=>{
 const a='For housing renewal, bring a passport. For parking permits, the fee is refundable.';
 const b='For housing renewal, bring a passport or a bank statement. For parking permits, bring a driving licence.';
 const r=compareServices(a,b);
 assert.equal(r.status,'grouped');
 assert.equal(r.services.find(s=>s.scope==='housing renewal').result.relation,'broadened');
 assert.equal(r.services.find(s=>s.scope==='parking permits').result.status,'inconclusive');
 assert.equal(compareServices(a+' Unless you are exempt.',b).status,'inconclusive');
 assert.equal(compareServices(a+' For parking permits, this waiver also applies to all services.',b).status,'inconclusive');
 const sameScope=compareServices(a+' For housing renewal, a waiver may apply.',b);
 assert.equal(sameScope.services.find(s=>s.scope==='housing renewal').result.status,'inconclusive');
});
test('repeated scope text and stray punctuation cannot misattribute source evidence',()=>{
 const s='For a passport, applicants must provide a passport.';
 const p=parseNotice(s).rules[0];
 assert.equal(p.expressionSource.start,s.lastIndexOf('a passport'));
 assert.equal(compareNotices(s,s+' !').status,'inconclusive');
});
test('exhaustive small expression pairs agree with an independent set oracle',()=>{
 const docs=['passport','driving licence','birth certificate'];
 const expressions=[];
 for(let mask=1;mask<8;mask++)for(const op of ['and','or']){
  const selected=docs.filter((_,i)=>mask&(1<<i));
  const text=selected.map(d=>'a '+d).join(' '+op+' ');
  const sets=Array.from({length:8},(_,x)=>x).filter(x=>op==='and'?(x&mask)===mask:(x&mask)!==0);
  expressions.push({text,sets});
 }
 for(const a of expressions)for(const b of expressions){
  const intersection=a.sets.filter(x=>b.sets.includes(x)).length;
  const expected=intersection===a.sets.length&&intersection===b.sets.length?'same':
   intersection===b.sets.length?'narrowed':intersection===a.sets.length?'broadened':
   !intersection?'incompatible':'overlap';
  const result=compare('must provide '+a.text,'must provide '+b.text);
  assert.equal(result.relation,expected,a.text+' / '+b.text);
 }
});

