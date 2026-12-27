import {listNoticeSections} from './notice-sections.mjs';
// Index the supplied notice without changing its text. Offsets are UTF-16
// positions in the editor, including CRLF and repeated passage occurrences.
export function indexEvidencePassages(text, version) {
  if (typeof text !== 'string' || text.length > 16000 || !['old','new'].includes(version)) {
    return {passages:[], error:'Provide a notice of at most 16,000 characters.'};
  }
  const passages=[], headings=[];
  let offset=0;
  for (const [lineNumber, raw] of text.split('\n').entries()) {
    const line=raw.replace(/\r$/,'');
    const heading=line.trim().match(/^(#{1,6})[ \t]+(.+?)\s*#*$/);
    if (heading) {
      while (headings.length && headings.at(-1).level >= heading[1].length) headings.pop();
      headings.push({level:heading[1].length, text:heading[2].trim()});
      offset+=raw.length+1;
      continue;
    }
    // Split only unusually long lines. Keep each piece linked to its exact
    // occurrence, so identical text under different headings stays distinct.
    let cursor=0;
    while (cursor<line.length) {
      while (cursor<line.length && /\s/.test(line[cursor])) cursor++;
      if (cursor>=line.length) break;
      let end=Math.min(cursor+1200,line.length);
      if (end<line.length) {
        const boundary=line.lastIndexOf(' ',end);
        if (boundary>cursor+600) end=boundary;
      }
      let trimmedEnd=end;
      while (trimmedEnd>cursor && /\s/.test(line[trimmedEnd-1])) trimmedEnd--;
      const quote=line.slice(cursor,trimmedEnd);
      if (quote) passages.push({
        id:version+':'+(offset+cursor)+':'+(offset+trimmedEnd),version,
        start:offset+cursor,end:offset+trimmedEnd,line:lineNumber+1,
        headingPath:headings.map(h=>h.text),quote
      });
      cursor=end;
    }
    offset+=raw.length+1;
  }
  if (passages.length>300) return {passages:[],error:'This notice has more than 300 passages. Search a shorter section.'};
  return {passages,error:null};
}

export function matchesEvidencePassage(text, passage) {
  return typeof text==='string' && !!passage &&
    Number.isInteger(passage.start) && Number.isInteger(passage.end) &&
    passage.start>=0 && passage.end>passage.start &&
    text.slice(passage.start,passage.end)===passage.quote;
}
// Scope is selected independently for each notice. Heading occurrences retain
// source ranges, including descendants. An invalid selection never falls back
// to searching the whole notice.
export function evidenceScopeOptions(text){
 if(typeof text!=='string'||text.length>16000)return {sections:[],error:'Provide a notice of at most 16,000 characters.'};
 const result=listNoticeSections(text);
 if(result.error)return {sections:[],error:result.error};
 if(!result.sections.some(s=>s.headingPath.length))return {sections:[],error:null};
 if(result.sections.length>200)return {sections:[],error:'Too many headings. Select a shorter notice excerpt.'};
 return {sections:result.sections,error:null};
}
export function scopeEvidencePassages(text,passages,sectionId=''){
 if(!sectionId)return {passages,section:null,error:null};
 const options=evidenceScopeOptions(text);
 const section=options.sections.find(s=>s.id===sectionId);
 if(options.error||!section)return {passages:[],section:null,error:options.error||'The selected section no longer matches this notice.'};
 return {passages:passages.filter(p=>p.start>=section.start&&p.end<=section.end),section,error:null};
}
