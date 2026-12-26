import {extractRules} from './core.mjs';
// Original, synthetic training examples. No external model or private data.
export const training={
 required:[
 'Applicants must provide proof of address.','Applicants must provide a passport.',
 'Applicants must provide a signed form.','Applicants must provide income evidence.',
 'Applicants must submit a photograph.','Applicants must submit a tax statement.',
 'Applicants are required to provide identification.','Applicants are required to provide a permit.',
 'Applicants must provide a birth certificate.','Applicants must submit a residency letter.',
 'Bring your current passport to the appointment.','A recent photograph is mandatory for the applicant.',
 'The renewal form must include proof of address.','Applicants need to bring a signed declaration.',
 'A copy of the certificate is required for renewal.','Please supply a current bank statement.',
 'The application requires a signed income declaration.','You must include a birth certificate with the form.',
 'A residency document must accompany the request.','The applicant is required to bring a photograph.',
 'Enclose the original permit with your request.','A signed form is necessary to apply.'
 ],
 optional:[
 'Applicants do not need to provide proof of address.','Applicants do not need to provide a passport.',
 'Applicants do not need to provide a signed form.','Applicants do not need to provide income evidence.',
 'Applicants may provide a photograph.','Applicants may submit a tax statement.',
 'Applicants are not required to provide identification.','Applicants are not required to provide a permit.',
 'Applicants may provide a birth certificate.','Applicants may submit a residency letter.',
 'You can choose to include a photo.','A second copy is not required for renewal.',
 'There is no need to submit a passport.','The applicant may choose to bring a letter.',
 'A photograph is optional for this application.','You do not need to provide income evidence.',
 'The form can be submitted without a photo.','No additional certificate is necessary.',
 'Applicants are not obliged to bring a second copy.','You may include a residency statement.',
 'A signed declaration is not necessary.','It is optional to submit a copy of the permit.'
 ],
 other:[
 'The office opens on Monday.','The application fee is 25 USD.',
 'Contact the office for more information.','The website contains a guide.',
 'Staff must review the application.','The building closes at five.',
 'Applicants can contact the office.','The guide describes available services.',
 'The applicant has received a letter.','Applicants should read the instructions.',
 'The service desk opens at nine each morning.','Staff review the form after it arrives.',
 'Contact the office if you have questions.','The fee is shown on the next page.',
 'The website provides a guide to renewal.','A letter will be sent after review.',
 'The office must check the submitted form.','The clerk needs to record the application.',
 'The applicant can contact the service desk.','An appointment is available on Tuesday.',
 'The form is available in the online portal.','Your application number appears on the receipt.'
 ]
};
const features=s=>{
 const words=s.toLowerCase().match(/[a-z]+/g)||[];
 return [...words,...words.slice(1).map((w,i)=>words[i]+'_'+w)];
};
export function train(data=training) {
 const counts={}, totals={}, vocabulary=new Set();
 for(const [label,examples] of Object.entries(data)){
  counts[label]=new Map();totals[label]=0;
  for(const example of examples)for(const f of features(example)){
   vocabulary.add(f);counts[label].set(f,(counts[label].get(f)||0)+1);totals[label]++;
  }
 }
 return s=>{
  const fs=features(s).filter(f=>vocabulary.has(f));
  const scores=Object.entries(counts).map(([label,map])=>[label,fs.reduce((a,f)=>a+Math.log(((map.get(f)||0)+1)/(totals[label]+vocabulary.size)),0)]);
  scores.sort((a,b)=>b[1]-a[1]);
  const sum=scores.reduce((a,x)=>a+Math.exp(x[1]-scores[0][1]),0);
  return {label:scores[0][0],confidence:fs.length?1/sum:0,features:fs.length};
 };
}
const classify=train();
export function triageLine(line){
 // Mixed, conditional and prohibited instructions need a person to interpret them.
 if(/\b(unless|except|if|must not|may not|not permitted|prohibited)\b/i.test(line))return null;
 const prediction=classify(line.slice(0,400));
 if(prediction.features<3||prediction.confidence<0.8||prediction.label==='other')return null;
 const optional=/\b(may|optional|not required|not necessary|no need|do not need|can choose)\b/i.test(line);
 const required=/\b(must|required|mandatory|necessary|requires)\b/i.test(line)&&!optional;
 if((optional&&prediction.label==='required')||(required&&prediction.label==='optional'))return null;
 return {label:prediction.label,score:prediction.confidence,method:'synthetic naive Bayes'};
}
// Queue ordering only. Every excerpt remains visible and requires human review.
export function reviewPriority(line,blocked=false){
 const hint=blocked?null:triageLine(line);
 if(blocked)return {tier:2,score:0,reason:'Possible condition or exception',hint};
 if(hint)return {tier:1,score:hint.score,reason:'Possible document statement',hint};
 return {tier:0,score:0,reason:'Unclassified excerpt',hint};
}
// Suggestions prefill the human annotation form only. They never become claims.
// Restrict the span grammar to single explicit document phrases.
export function parseAnnotationPhrase(line,blocked=false){
 if(blocked||line.length>250||/\b(unless|except|if|not permitted|must not|only|either|and|or|without)\b/i.test(line))return null;
 const patterns=[
  [/^(?:Please )?(?:bring|provide|submit|enclose) (.+?)(?: to the appointment| with (?:the|your) (?:form|request))?\.?$/i,'required'],
  [/^(?:The applicant|Applicants|You) (?:must|need to|needs to) (?:bring|provide|submit|include|enclose) (.+?)(?: with (?:the|your) (?:form|request))?\.?$/i,'required'],
  [/^(.+?) is (?:required|mandatory|necessary)(?: for (?:this|the) (?:application|renewal|appointment))?\.?$/i,'required'],
  [/^(.+?) is (?:optional|not required|not necessary)(?: for (?:this|the) (?:application|renewal|appointment))?\.?$/i,'optional'],
  [/^(?:There is no need to|You do not need to) (?:bring|provide|submit|include|enclose) (.+?)(?: for (?:this|the) (?:application|renewal|appointment))?\.?$/i,'optional'],
  [/^(?:You|Applicants) may (?:bring|provide|submit|include|enclose) (.+?)\.?$/i,'optional']
 ];
 for(const [pattern,kind] of patterns){
  const match=line.trim().match(pattern);if(!match)continue;
  const field=match[1].toLowerCase().replace(/^(?:a|an|the|your) /,'').trim();
  if(!/^[a-z][a-z -]{2,70}$/.test(field)||/\b(?:must|may|not|need|is|are|to|for|with|your|their|this|that|copy of it)\b/i.test(field))continue;
  return {field,kind};
 }
 return null;
}
export function suggestAnnotation(line,blocked=false){
 const phrase=parseAnnotationPhrase(line,blocked);if(!phrase)return null;
 const prediction=triageLine(line);
 if(prediction?.label!==phrase.kind)return null;
 return {...phrase,method:'classifier and explicit phrase',score:prediction.score};
}
export function hybridExtract(text,version,options={}) {
 const rules=extractRules(text,version,options), claims=[], abstentions=[];
 for(const c of rules){
  if(c.kind==='amount'){claims.push({...c,method:'numeric rule'});continue;}
  const prediction=classify(c.phrase||c.quote);
  if(prediction.label===c.kind && prediction.features>=3 && prediction.confidence>=0.65)
   claims.push({...c,method:'naive Bayes + source rule',confidence:prediction.confidence});
  else abstentions.push({quote:c.quote,reason:'Classifier and rule need human review',prediction});
 }
 return {claims,abstentions};
}
