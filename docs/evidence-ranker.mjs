// Query-conditioned, local passage ranking. No network or dataset dependencies.
// Scores are logits for ordering, not probabilities or evidence of correctness.
export const FEATURE_VERSION = 'conditionalqa-linear-v1';
const STOP = new Set(('a an the and or but if then of to in on at by for from with as is are was were be been being ' +
 'it its this that these those i me my we our you your he she they their his her do does did can could would should ' +
 'will may have has had what which who whom when where why how any all also than into about there here s').split(' '));
const words = s => String(s || '').toLowerCase().normalize('NFKC').match(/[\p{L}\p{N}]+/gu) || [];
function stem(s) {
 if (s.length > 5 && s.endsWith('ies')) return s.slice(0,-3)+'y';
 if (s.length > 5 && s.endsWith('ing')) return s.slice(0,-3).replace(/([b-df-hj-np-tv-z])\1$/, '$1');
 if (s.length > 4 && s.endsWith('ed')) return s.slice(0,-2).replace(/([b-df-hj-np-tv-z])\1$/, '$1');
 if (s.length > 4 && s.endsWith('s') && !s.endsWith('ss')) return s.slice(0,-1);
 return s;
}
export const tokenize = s => words(s).filter(w=>!STOP.has(w)).map(stem);
const uniq = a => [...new Set(a)];
const cap = (x,n) => Math.min(1,x/n);
const textOf = p => typeof p === 'string' ? p : typeof p?.text === 'string' ? p.text : '';
const grams = a => new Set(a.slice(1).map((v,i)=>a[i]+' '+v));
const intersection = (a,b) => {let n=0;for(const x of a)if(b.has(x))n++;return n;};
const key = s => s.replace(/\s+/g,' ').trim();
function passageFeatures(query, passages) {
 const q=typeof query==='string'?{question:query}:query||{};
 const question=String(q.question||'').slice(0,2000), scenario=String(q.scenario||'').slice(0,4000);
 const qt=tokenize(question).slice(0,64), qs=new Set(qt), st=tokenize(scenario).slice(0,96), ss=new Set(st), qg=grams(qt);
 const texts=passages.map(textOf), tokens=texts.map(tokenize), sets=tokens.map(t=>new Set(t));
 const df=new Map();
 for(const set of sets)for(const t of set)df.set(t,(df.get(t)||0)+1);
 const n=texts.length, avg=tokens.reduce((a,t)=>a+t.length,0)/Math.max(1,n)||1;
 const idf=t=>Math.log(1+(n-(df.get(t)||0)+0.5)/((df.get(t)||0)+0.5));
 const qi=[...qs].reduce((a,t)=>a+idf(t),0)||1;
 const si=[...ss].reduce((a,t)=>a+idf(t),0)||1;
 const qlow=question.toLowerCase(), qKinds=[
  /\b(how much|cost|fee|pay|price)\b/.test(qlow), /\b(when|date|how long|deadline|time)\b/.test(qlow),
  /\b(who|person|people|eligible|qualify|qualifies)\b/.test(qlow), /\b(where|address|location)\b/.test(qlow),
  /\b(how|apply|application|submit)\b/.test(qlow), /\b(can|could|may|must|need|have to|required)\b/.test(qlow)
 ];
 return texts.map((text,i)=>{
  const t=tokens[i], set=sets[i], pg=grams(t), tf=new Map();
  for(const w of t)tf.set(w,(tf.get(w)||0)+1);
  let bm=0,qid=0,sid=0;
  for(const w of qs){const f=tf.get(w)||0;if(f){const d=idf(w);qid+=d;bm+=d*f*2.2/(f+1.2*(0.25+0.75*t.length/avg));}}
  for(const w of ss)if(set.has(w))sid+=idf(w);
  const oq=intersection(qs,set)/Math.max(1,qs.size), os=intersection(ss,set)/Math.max(1,ss.size);
  const bg=intersection(qg,pg)/Math.max(1,qg.size);
  let run=0,best=0;
  // Longest contiguous query-token match, bounded by the query length.
  let previous=new Array(qt.length+1).fill(0);
  for(const w of t){const current=new Array(qt.length+1).fill(0);for(let j=1;j<=qt.length;j++)if(w===qt[j-1]){current[j]=previous[j-1]+1;if(current[j]>best)best=current[j];}previous=current;}
  run=best/Math.max(1,qt.length);
  const money=/[£$€]|\b(?:pounds?|dollars?|fees?|costs?|paid|pay)\b/i.test(text);
  const date=/\b(?:days?|weeks?|months?|years?|monday|tuesday|wednesday|thursday|friday|january|february|march|april|june|july|august|september|october|november|december|\d{4})\b/i.test(text);
  const person=/\b(?:applicants?|children|parents?|people|persons?|partners?|citizens?|you|your|eligible|qualify)\b/i.test(text);
  const place=/\b(?:address|office|online|council|local|country|england|scotland|wales|ireland|postcode)\b/i.test(text);
  const action=/\b(?:apply|application|submit|send|provide|complete|contact|register|use|visit)\b/i.test(text);
  const condition=/\b(?:if|unless|except|only|must|need|cannot|not|eligible|required|should|may)\b/i.test(text);
  return [
   cap(bm,12), cap(qid/qi,1), oq, os, cap(sid/si,1), bg, run,
   cap(t.length,80), 1/(1+t.length/12), i/Math.max(1,n-1), 1/(1+i/5),
   +money,+date,+person,+place,+action,+condition,
   +qKinds[0]*+money,+qKinds[1]*+date,+qKinds[2]*+person,+qKinds[3]*+place,
   +qKinds[4]*+action,+qKinds[5]*+condition,
   oq*os,oq*bg,oq*run,cap(bm,12)*os,
   +/[.!?]$/.test(text.trim()),+/:\s*$/.test(text.trim()),+(/^\s*[-*•\d]/.test(text)),
   +/\b(?:more|further|related|contents|print|share|feedback)\b/i.test(text)
  ];
 });
}
function checkPassages(passages) {
 if(!Array.isArray(passages)||passages.length>2000)throw Error('Expected at most 2,000 passages.');
 let size=0;
 for(const p of passages){
  if(typeof p!=='string'&&typeof p?.text!=='string')throw Error('Each passage must contain text.');
  const n=textOf(p).length;size+=n;
  if(n>16000||size>500000)throw Error('Passage text exceeds the ranking limits.');
 }
}
export function features(query,passages) {
 checkPassages(passages);
 return passageFeatures(query,passages);
}
export function rank(query,passages,model) {
 if(!model||model.version!==FEATURE_VERSION||!Array.isArray(model.weights)||
  !model.weights.every(Number.isFinite)||!Number.isFinite(model.bias))throw Error('Invalid ranker model.');
 const rows=features(query,passages);
 if(rows.length&&rows[0].length!==model.weights.length)throw Error('Ranker dimension mismatch.');
 return rows.map((f,index)=>({index,score:f.reduce((s,v,j)=>s+v*model.weights[j],model.bias||0)}))
  .sort((a,b)=>b.score-a.score||a.index-b.index);
}
export function shouldAbstain(ranked,model) {
 return !ranked.length || !Number.isFinite(model?.threshold) || ranked[0].score<model.threshold;
}
// Independent, fixed lexical baselines over the same passages.
export function baseline(query,passages,kind='bm25') {
 checkPassages(passages);
 if(!['bm25','overlap'].includes(kind))throw Error('Unknown baseline.');
 const q=typeof query==='string'?{question:query}:query||{};
 const qt=tokenize(String(q.question||'')+' '+String(q.scenario||'')), qs=new Set(qt);
 const ts=passages.map(p=>tokenize(textOf(p))), n=ts.length, df=new Map();
 for(const t of ts)for(const w of new Set(t))df.set(w,(df.get(w)||0)+1);
 const avg=ts.reduce((a,t)=>a+t.length,0)/Math.max(1,n)||1;
 const idf=w=>Math.log(1+(n-(df.get(w)||0)+.5)/((df.get(w)||0)+.5));
 return ts.map((t,index)=>{
  const tf=new Map();for(const w of t)tf.set(w,(tf.get(w)||0)+1);
  let score=0;for(const w of qs){const f=tf.get(w)||0;if(f)score+=kind==='overlap'?1:idf(w)*f*2.2/(f+1.2*(.25+.75*t.length/avg));}
  if(kind==='overlap')score/=Math.sqrt(Math.max(1,qs.size)*Math.max(1,new Set(t).size));
  return {index,score};
 }).sort((a,b)=>b.score-a.score||a.index-b.index);
}
export const normalizePassage = key;
