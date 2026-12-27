import {analyzeStructured,finishAnalysis} from './analysis-engine.mjs';
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {extractRules,scopeHint,sourceSegments,guardMixedRequirements,dollarCurrencies} from './core.mjs';
import {suggestLinks,resolveLinks} from './linking.mjs';
import {hybridExtract,reviewPriority,suggestAnnotation} from './ml.mjs';
import {modelExtract,suggestLocalReview} from './model.mjs';
const root=path.dirname(fileURLToPath(import.meta.url));
const files=new Map([['/','index.html'],['/app.mjs','app.mjs'],['/core.mjs','core.mjs'],['/document-list.mjs','document-list.mjs'],['/linking.mjs','linking.mjs'],['/term-ranker.mjs','term-ranker.mjs'],['/manual.mjs','manual.mjs'],['/diff.mjs','diff.mjs'],['/scenario.mjs','scenario.mjs'],['/witness.mjs','witness.mjs'],['/style.css','style.css']]);
const mime={'.html':'text/html; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8'};
files.set('/application-cost-predicate.mjs','application-cost-predicate.mjs');
files.set('/changed-statements.mjs','changed-statements.mjs');
files.set('/scoped-fee-sentence.mjs','scoped-fee-sentence.mjs');
files.set('/relative-fees.mjs','relative-fees.mjs');
files.set('/relative-window.mjs','relative-window.mjs');
files.set('/fee-qualification.mjs','fee-qualification.mjs');
for(const name of ['analysis-engine.mjs','static-config.mjs','exception-review.mjs','exemption-transitions.mjs','slot-extraction.mjs','fee-phrasing.mjs','deadline-transitions.mjs','deadline-comparison.mjs','deadline-comparison-ui.mjs','deadline-phrasing.mjs','calendar-date.mjs','deadline-scope.mjs','ml.mjs'])files.set('/'+name,name);
files.set('/update-brief.mjs','update-brief.mjs');
files.set('/update-brief-ui.mjs','update-brief-ui.mjs');
files.set('/update-brief-context.mjs','update-brief-context.mjs');
for(const name of ['evidence-passages.mjs','evidence-finder-ui.mjs','evidence-ranker.mjs','evidence-ranker-model.mjs'])files.set('/'+name,name);
for(const name of ['notice-sections.mjs','section-provenance.mjs','section-picker-ui.mjs','notice-search.mjs'])files.set('/'+name,name);
for(const name of ['registration-window.mjs','registration-window-ui.mjs'])files.set('/'+name,name);
files.set('/restore.mjs','restore.mjs');
files.set('/report.mjs','report.mjs');
files.set('/html-import.mjs','html-import.mjs');
files.set('/document-delta.mjs','document-delta.mjs');
files.set('/document-alignment.mjs','document-alignment.mjs');
files.set('/regression-core.mjs','regression-core.mjs');
files.set('/review-completion.mjs','review-completion.mjs');
files.set('/review-signals.mjs','review-signals.mjs');
files.set('/source-citations.mjs','source-citations.mjs');
files.set('/source-pairs.mjs','source-pairs.mjs');
files.set('/policy-review.mjs','policy-review.mjs');
files.set('/policy-regression.mjs','policy-regression.mjs');
files.set('/vendor/diff-match-patch.mjs','vendor/diff-match-patch.mjs');
files.set('/evidence-lineage.mjs','evidence-lineage.mjs');
for(const name of ['semantic-engine.mjs','semantic-review.mjs','notice-map.mjs','source-location.mjs',
 'reviewer-model.mjs','decision-lab.mjs','decision-lab-ui.mjs','lab-draft.mjs','lab-draft-parser.mjs',
 'fee-schedule-review.mjs','fee-schedule-ui.mjs'])files.set('/'+name,name);
export const server=http.createServer(async(req,res)=>{
 const send=(code,data)=>{res.writeHead(code,{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(data));};
 try {
  const url=new URL(req.url,'http://127.0.0.1');
  if(!/^127\.0\.0\.1:\d+$/.test(req.headers.host||''))return send(403,{error:'Local host required'});
  // Browser requests must originate from this local app.
  if(req.headers.origin && req.headers.origin!=='http://'+req.headers.host)return send(403,{error:'Origin rejected'});
  if(req.method==='GET'&&files.has(url.pathname)) {
   const name=files.get(url.pathname);res.writeHead(200,{'Content-Type':mime[path.extname(name)],'X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'self'; style-src 'self'; script-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'"});return res.end(await fs.readFile(path.join(root,name)));
  }
  if(req.method==='POST'&&url.pathname==='/api/suggest-review'){
   if(!req.headers['content-type']?.startsWith('application/json'))return send(415,{error:'JSON required'});
   let body='';for await(const chunk of req){body+=chunk;if(body.length>3000)return send(413,{error:'Request too large'});}
   const {quote,model,provider}=JSON.parse(body);
   const suggestion=await suggestLocalReview(quote,model,{provider});
   return send(200,{suggestion});
  }
  if(req.method==='POST'&&url.pathname==='/api/analyze') {
   if(!req.headers['content-type']?.startsWith('application/json'))return send(415,{error:'JSON required'});
   let body='';for await(const chunk of req){body+=chunk;if(body.length>40000)return send(413,{error:'Request too large'});}
   const {old,next,mode,model,currencyContexts={}}=JSON.parse(body);
   if(!['rules','hybrid','local-ai','llama'].includes(mode))return send(400,{error:'Unknown analysis mode'});
   if(typeof old!=='string'||typeof next!=='string'||!old.trim()||!next.trim()||old.length>16000||next.length>16000)return send(400,{error:'Both notices are required, max 16,000 characters each.'});
   if(!currencyContexts||typeof currencyContexts!=='object'||Array.isArray(currencyContexts)||
    Object.keys(currencyContexts).some(k=>!['old','new'].includes(k))||
    ['old','new'].some(k=>currencyContexts[k]!==undefined&&currencyContexts[k]!==''&&!dollarCurrencies.includes(currencyContexts[k])))
    return send(400,{error:'Choose a supported currency for each dollar-sign context.'});
   if(mode==='rules'||mode==='hybrid')return send(200,analyzeStructured({old,next,mode,currencyContexts}));
   if(typeof model!=='string'|| !/^[a-zA-Z0-9_.:-]{1,100}$/.test(model))return send(400,{error:'Invalid local model name'});
   const options=v=>({currencyContext:currencyContexts[v]||''});
   const [a,b]=await Promise.all([modelExtract(old,'old',model,mode,options('old')),modelExtract(next,'new',model,mode,options('new'))]);
   return send(200,finishAnalysis({old,next,mode,a,b}));
  }
  send(404,{error:'Not found'});
 }catch(e){send(400,{error:e.message||'Analysis failed'});}
});
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))server.listen(Number(process.env.PORT||4173),'127.0.0.1',()=>console.log('Rulelight at http://127.0.0.1:'+server.address().port));

