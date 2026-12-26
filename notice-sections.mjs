// Source positions are UTF-16 offsets, as used by textarea selectionStart and
// String.prototype.slice. Ranges are half-open and never trimmed or truncated.
export const MAX_NOTICE_SOURCE = 250000;
export const MAX_NOTICE_SECTION = 16000;

const sourceError = text => typeof text !== 'string'
  ? 'Provide notice text.'
  : text.length > MAX_NOTICE_SOURCE
    ? 'The notice exceeds 250,000 characters.'
    : null;

function splitsSurrogate(text, offset) {
  if (offset <= 0 || offset >= text.length) return false;
  const left = text.charCodeAt(offset - 1), right = text.charCodeAt(offset);
  return left >= 0xD800 && left <= 0xDBFF && right >= 0xDC00 && right <= 0xDFFF;
}

function wellFormedRange(text, start, end) {
  for (let i = start; i < end; i++) {
    const c = text.charCodeAt(i);
    if (c >= 0xD800 && c <= 0xDBFF) {
      if (++i >= end) return false;
      const next = text.charCodeAt(i);
      if (next < 0xDC00 || next > 0xDFFF) return false;
    } else if (c >= 0xDC00 && c <= 0xDFFF) return false;
  }
  return true;
}

function linesOf(text) {
  const lines = [];
  const breaks = /\r\n|\r|\n/g;
  let start = 0, match;
  while ((match = breaks.exec(text)) !== null) {
    lines.push({start, text: text.slice(start, match.index), line: lines.length + 1});
    start = match.index + match[0].length;
  }
  if (start < text.length) lines.push({start, text: text.slice(start), line: lines.length + 1});
  return lines;
}

function lineAt(text, offset) {
  let line = 1;
  const breaks = /\r\n|\r|\n/g;
  let match;
  while ((match = breaks.exec(text)) !== null && match.index + match[0].length <= offset) line++;
  return line;
}

function atx(line) {
  const m = /^ {0,3}(#{1,6})(?:[ \t]+(.*)|[ \t]*)$/.exec(line);
  if (!m) return null;
  const title = (m[2] || '').replace(/(?:^|[ \t]+)#+[ \t]*$/, '').trim();
  return {level: m[1].length, title: title || 'Untitled heading'};
}

function setextLevel(line) {
  if (/^ {0,3}=+[ \t]*$/.test(line)) return 1;
  if (/^ {0,3}-+[ \t]*$/.test(line)) return 2;
  return 0;
}

function setextTitle(line) {
  // Single-line Setext headings. Lists, quotes and indented code are not
  // headings even if followed by a line of dashes.
  return !!line.trim() && !/^(?: {4}|\t| {0,3}(?:>|[-+*][ \t]+|\d+[.)][ \t]+))/.test(line)
    && !setextLevel(line) && !atx(line);
}

function headingsOf(lines) {
  const headings = [];
  let fence = null;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].text;
    const marker = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);
    if (fence) {
      if (marker && marker[1][0] === fence.char && marker[1].length >= fence.length && !marker[2].trim()) fence = null;
      continue;
    }
    if (marker && (marker[1][0] !== '`' || !marker[2].includes('`'))) {
      fence = {char: marker[1][0], length: marker[1].length};
      continue;
    }
    const heading = atx(line);
    if (heading) {
      headings.push({...heading, start: lines[i].start, line: lines[i].line});
      continue;
    }
    const level = i + 1 < lines.length ? setextLevel(lines[i + 1].text) : 0;
    if (level && setextTitle(line)) {
      headings.push({level, title: line.trim(), start: lines[i].start, line: lines[i].line});
      i++;
    }
  }
  return headings;
}

export function listNoticeSections(text) {
  const error = sourceError(text);
  if (error) return {sections: [], error};
  if (!text.trim()) return {sections: [], error: null};
  const headings = headingsOf(linesOf(text));
  const sections = [];
  const add = (title, headingPath, start, end, line) => {
    const selectable = end - start <= MAX_NOTICE_SECTION &&
      wellFormedRange(text, start, end) && !!text.slice(start, end).trim();
    sections.push({id: 'section:' + start + ':' + end, title, headingPath, start, end, line, selectable});
  };
  if (!headings.length) {
    add('Full notice', [], 0, text.length, 1);
    return {sections, error: null};
  }
  if (headings[0].start > 0 && text.slice(0, headings[0].start).trim()) {
    add('Preamble', [], 0, headings[0].start, 1);
  }
  // Close every open section when a heading of the same or a higher level
  // appears. The parent range deliberately includes all of its descendants.
  const stack = [];
  for (const h of headings) {
    while (stack.length && stack.at(-1).level >= h.level) stack.pop().end = h.start;
    const entry = {...h, end: text.length, headingPath: [...stack.map(x => x.title), h.title]};
    sections.push(entry);
    stack.push(entry);
  }
  const resolved = sections.map(s => s.id ? s : {
    id: 'section:' + s.start + ':' + s.end,
    title: s.title, headingPath: s.headingPath, start: s.start, end: s.end, line: s.line,
    selectable: s.end - s.start <= MAX_NOTICE_SECTION &&
      wellFormedRange(text, s.start, s.end) && !!text.slice(s.start, s.end).trim()
  });
  return {sections: resolved, error: null};
}

export function selectNoticeRange(text, start, end) {
  const error = sourceError(text);
  if (error) return {selection: null, error};
  if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || end > text.length || end <= start) {
    return {selection: null, error: 'Choose a nonempty range within the notice.'};
  }
  if (end - start > MAX_NOTICE_SECTION) {
    return {selection: null, error: 'The selected range exceeds 16,000 characters.'};
  }
  if (splitsSurrogate(text, start) || splitsSurrogate(text, end) || !wellFormedRange(text, start, end)) {
    return {selection: null, error: 'The selection must contain complete Unicode characters.'};
  }
  const selected = text.slice(start, end);
  if (!selected.trim()) return {selection: null, error: 'Choose a range containing notice text.'};
  return {selection: {start, end, line: lineAt(text, start), endLine: lineAt(text, end - 1), text: selected}, error: null};
}
