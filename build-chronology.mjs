// Local file metadata is supporting context, not an authenticated event log.
import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
const files=['core.mjs','app.mjs','server.mjs','evidence-ranker.mjs','evidence-ranker-model.mjs',
 'notice-sections.mjs','section-provenance.mjs','section-picker-ui.mjs','evidence-passages.mjs','evidence-finder-ui.mjs',
 'registration-window.mjs','registration-window-ui.mjs','update-brief.mjs','update-brief-ui.mjs',
 'registration-window.test.mjs','REGISTRATION-WINDOW.md','analysis-engine.mjs','static-config.mjs',
 'exception-review.mjs','build-static.mjs','static-browser-check.mjs','deadline-transitions.mjs'];
const entries=[];
for(const name of files){
 const url=new URL(name,import.meta.url),[stat,bytes]=await Promise.all([fs.stat(url),fs.readFile(url)]);
 entries.push({file:name,createdUtc:stat.birthtime.toISOString(),modifiedUtc:stat.mtime.toISOString(),
  sha256:createHash('sha256').update(bytes).digest('hex')});
}
const report={description:'Local filesystem metadata. Copying or editing files can change timestamps. This does not authenticate authorship or prove event-period creation.',entries};
await fs.writeFile(new URL('build-chronology.json',import.meta.url),JSON.stringify(report,null,2)+'\n');
console.log('Wrote local build chronology for '+entries.length+' files.');
