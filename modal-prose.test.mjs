import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
const base=new URL('./experiments/modal-prose-v1/',import.meta.url);
const read=async name=>JSON.parse((await fs.readFile(new URL(name,base),'utf8')).replace(/^\uFEFF/,''));
const hash=b=>createHash('sha256').update(b).digest('hex');
test('modal challenge retains frozen inputs, source offsets and original results',async()=>{
 const [frozen,corpus,report,manifest,docs]=await Promise.all([
  'FROZEN.json','corpus.json','results.json','pre-change/manifest.json'
 ].map(read).concat([fs.readFile(new URL('./experiments/conditionalqa/data/documents-subset.json',import.meta.url),'utf8').then(JSON.parse)]));
 for(const [name,digest] of Object.entries(frozen.hashes)){
  const bytes=name==='source'?await fs.readFile(new URL('./experiments/conditionalqa/data/documents-subset.json',import.meta.url)):await fs.readFile(new URL(name,base));
  assert.equal(hash(bytes),digest,name);
 }
 assert.deepEqual(report.hashes,frozen.hashes);
 const byUrl=new Map(docs.map(d=>[d.url,d]));
 for(const c of corpus){
  assert.equal(byUrl.get(c.url).contents[c.paragraph].slice(c.start,c.end),c.quote);
  assert.equal(c.quote.slice(c.modalStart,c.modalStart+c.modal.length),c.modal);
  assert.equal(c.next,c.quote.slice(0,c.modalStart)+c.replacement+c.quote.slice(c.modalStart+c.modal.length));
  assert.equal(c.control,c.quote===c.next);
 }
 for(const [name,digest] of Object.entries(manifest))
  assert.equal(hash(await fs.readFile(new URL('pre-change/'+name+'.json',base))),digest,name);
 for(const m of Object.values(report.modes)){
  assert.equal(m.rows.length,corpus.length);
  assert.equal(m.detected,m.rows.filter(r=>r.modal).length);
  assert.equal(m.falseControls,m.rows.filter(r=>r.control&&r.modal).length);
 }
});
