import fs from 'node:fs';
import crypto from 'node:crypto';
const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
const pub=fs.readFileSync(new URL('../../claude-brief/blind-real-v1/public.json',import.meta.url),'utf8');
const goldText=fs.readFileSync(new URL('../../claude-brief/blind-real-v1/gold.json',import.meta.url),'utf8');
const frozen=fs.readFileSync(new URL('../../claude-brief/blind-real-v1/FROZEN.md',import.meta.url),'utf8');
if(!frozen.includes(sha(pub))||!frozen.includes(sha(goldText)))throw Error('development-exposed frozen hash mismatch');
const pairs=JSON.parse(pub),gold=JSON.parse(goldText),port=process.env.PORT||'4191';
const rows=[];
for(const p of pairs){
 const old=p.title+': '+p.old,next=p.title+': '+p.next;
 const response=await fetch(`http://127.0.0.1:${port}/api/analyze`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({old,next,mode:'rules'})});
 const j=await response.json();if(!response.ok||j.error)throw Error(`analysis failed ${p.id}: ${j.error||response.status}`);
 const structured=j.findings.length>0;
 const surfaced=structured||j.changedStatements.length>0||j.coverage.length>0||j.exemptionChanges.length>0||j.exceptionReview.length>0||j.addedExceptionReview.length>0||j.statedDeadlines.length>0;
 rows.push({id:p.id,kind:gold[p.id].kind,structured,surfaced,types:j.findings.map(f=>f.type)});
}
const inKinds=new Set(['fee','modal','date','threshold','exception_removed']),inScope=rows.filter(r=>inKinds.has(r.kind));
const controls=rows.filter(r=>r.kind==='control_unchanged'),wording=rows.filter(r=>r.kind==='wording_only');
const count=(a,f)=>a.filter(f).length;
const report={label:'development-exposed',source:'blind-real-v1 public.json + gold.json',pairs:rows.length,
 inScope:{n:inScope.length,structured:count(inScope,r=>r.structured),surfaced:count(inScope,r=>r.surfaced)},
 unchangedControls:{n:controls.length,structured:count(controls,r=>r.structured)},
 wordingOnly:{n:wording.length,structured:count(wording,r=>r.structured)},rows};
fs.writeFileSync(new URL('./results.json',import.meta.url),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({...report,rows:undefined},null,2));
