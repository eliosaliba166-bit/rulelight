import {MAX_NOTICE_SOURCE,MAX_NOTICE_SECTION,selectNoticeRange} from './notice-sections.mjs';

export const SECTION_FORMAT='Selected text section';
export const EDITED_SECTION_FORMAT='Edited text section';
const coordinateSystem='UTF-16 code units in LF-normalized text';
const validName=name=>typeof name==='string'&&name.trim().length>0&&name.length<=255&&!/[\u0000-\u001f\u007f]/.test(name);
const validHash=hash=>typeof hash==='string'&&/^[a-f0-9]{64}$/.test(hash);

export async function hashNoticeText(text) {
 if(typeof text!=='string'||!text.isWellFormed())throw Error('Source contains invalid Unicode.');
 if(!globalThis.crypto?.subtle)throw Error('Local SHA-256 is unavailable in this browser.');
 const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text));
 return [...new Uint8Array(bytes)].map(b=>b.toString(16).padStart(2,'0')).join('');
}

export async function buildSectionSource(source,name,start,end) {
 if(!validName(name))throw Error('Enter a source name of at most 255 characters.');
 if(typeof source!=='string'||source.includes('\r'))throw Error('Use LF-normalized source text.');
 const chosen=selectNoticeRange(source,start,end);
 if(chosen.error||!chosen.selection)throw Error(chosen.error||'Choose a valid source range.');
 const s=chosen.selection,sha256=await hashNoticeText(source);
 return {text:s.text,name:name.trim(),sha256,format:SECTION_FORMAT,
  origin:'Selected from local, LF-normalized text',
  warnings:['Only the selected excerpt was compared. Check surrounding context and exceptions.'],
  section:{start:s.start,end:s.end,line:s.line,endLine:s.endLine,sourceLength:source.length,coordinateSystem}};
}

// A saved excerpt cannot authenticate the full source. Validate the metadata
// shape and retain that limitation when restoring it.
export function restoreSectionSource(meta,excerpt) {
 if(!meta||![SECTION_FORMAT,EDITED_SECTION_FORMAT].includes(meta.format)||!validName(meta.name)||
  !validHash(meta.sha256)||typeof excerpt!=='string'||excerpt.length>MAX_NOTICE_SECTION)return null;
 const s=meta.section;
 if(!s||s.coordinateSystem!==coordinateSystem||![s.start,s.end,s.line,s.endLine,s.sourceLength].every(Number.isSafeInteger)||
  s.start<0||s.end<=s.start||s.end>s.sourceLength||s.sourceLength>MAX_NOTICE_SOURCE||
  s.end-s.start>MAX_NOTICE_SECTION||s.line<1||s.line>s.start+1||s.endLine<s.line||
  s.endLine>s.line+s.end-s.start)return null;
 if(meta.format===SECTION_FORMAT&&(s.end-s.start!==excerpt.length||s.endLine!==s.line+(excerpt.slice(0,-1).match(/\n/g)||[]).length))return null;
 return {text:excerpt,name:meta.name,sha256:meta.sha256,format:meta.format,
  origin:'Saved record, full source not rechecked',
  warnings:[meta.format===EDITED_SECTION_FORMAT?'The selected excerpt was edited. Source offsets describe the original selection.':'Only the selected excerpt was compared. Check surrounding context and exceptions.'],
  section:{start:s.start,end:s.end,line:s.line,endLine:s.endLine,sourceLength:s.sourceLength,coordinateSystem}};
}

export function markSectionEdited(source,text) {
 if(!source||![SECTION_FORMAT,EDITED_SECTION_FORMAT].includes(source.format))return null;
 return {...source,text,format:EDITED_SECTION_FORMAT,
  warnings:['The selected excerpt was edited. Source offsets describe the original selection. Check surrounding context and exceptions.']};
}
