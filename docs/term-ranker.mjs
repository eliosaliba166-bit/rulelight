// Small supervised model for suggesting terminology links. Scores are uncalibrated.
const aliases={residence:'address',residency:'address',evidence:'proof',verification:'proof',photograph:'photo',identification:'identity',id:'identity'};
const words=s=>(s.toLowerCase().match(/[a-z0-9]+/g)||[]).filter(w=>!['of','the','a','an','for'].includes(w)).map(w=>aliases[w]||w);
const grams=s=>{const t=s.toLowerCase().replace(/[^a-z0-9]/g,'');return new Set(Array.from({length:Math.max(0,t.length-2)},(_,i)=>t.slice(i,i+3)));};
const overlap=(a,b)=>[...a].filter(x=>b.has(x)).length;
const qualifiers=[['original','copy'],['current','expired'],['adult','child'],['temporary','permanent'],['income','address'],['birth','death']];
function features(a,b){
 const x=new Set(words(a)),y=new Set(words(b)),g=grams(a),h=grams(b),n=overlap(x,y),m=overlap(g,h);
 const number=s=>(s.match(/\d+/g)||[]).join('|');
 const mismatch=qualifiers.some(([p,q])=>(x.has(p)&&y.has(q)&&!x.has(q)&&!y.has(p))||(x.has(q)&&y.has(p)&&!x.has(p)&&!y.has(q)));
 return [1,n/Math.max(1,new Set([...x,...y]).size),n/Math.max(1,Math.min(x.size,y.size)),2*m/Math.max(1,g.size+h.size),Math.min(a.length,b.length)/Math.max(1,a.length,b.length),Number(mismatch),Number(number(a)!==number(b))];
}
const sigmoid=x=>1/(1+Math.exp(-Math.max(-30,Math.min(30,x))));
export function trainTermRanker(pairs){
 const data=pairs.map(([a,b,label])=>[features(a,b),Number(label)]),w=Array(7).fill(0);
 for(let step=0;step<700;step++){
  const grad=Array(7).fill(0);
  for(const [x,y] of data){const p=sigmoid(x.reduce((s,v,i)=>s+v*w[i],0));for(let i=0;i<w.length;i++)grad[i]+=(p-y)*x[i];}
  for(let i=0;i<w.length;i++)w[i]-=.15*(grad[i]/data.length+(i ? .025*w[i] : 0));
 }
 return (a,b)=>{const x=features(a,b),raw=sigmoid(x.reduce((s,v,i)=>s+v*w[i],0));return x[5]||x[6]?Math.min(raw,.25):raw;};
}
export const termTraining=[
 ['tax return','tax returns',1],['passport photo','passport photograph',1],['bank statement','bank statements',1],
 ['birth certificate','certificate of birth',1],['residence proof','proof of residence',1],['employment letter','letter of employment',1],
 ['utility bill','utility bills',1],['identity card','identification card',1],['signed declaration','declaration signed',1],
 ['income statement','statement of income',1],['driving licence','driving license',1],['recent photo','recent photograph',1],
 ['marriage certificate','certificate of marriage',1],['proof of income','income evidence',1],['address evidence','evidence of address',1],
 ['passport','passprt',1],['pay slip','payslip',1],['permit copy','copy of permit',1],
 ['proof of address','proof of income',0],['birth certificate','death certificate',0],['original passport','copy of passport',0],
 ['current permit','expired permit',0],['adult identity card','child identity card',0],['temporary licence','permanent licence',0],
 ['bank statement','tax return',0],['utility bill','electricity account',0],['photo ID','income statement',0],
 ['proof of age','proof of address',0],['permit form 1','permit form 2',0],['first application','renewal application',0]
];
export const termThreshold=.68;
export const termScore=trainTermRanker(termTraining);
export function termCompatible(a,b){
 const x=features(a,b);if(x[5]||x[6])return false;
 // A one-sided modifier can change the document burden even when the base
 // noun matches. Leave such pairs unlinked for source review.
 const important=['original','copy','copies','current','expired','recent','valid','invalid','adult','child','temporary','permanent','certified','uncertified','signed','unsigned','digital','paper','online','postal'];
 const wa=new Set(words(a)),wb=new Set(words(b));
 if(important.some(w=>wa.has(w)!==wb.has(w)))return false;
 if(wa.has('identity')&&wb.has('identity')&&wa.has('photo')!==wb.has('photo'))return false;
 return true;
}
