const KINDS = new Set(['fee', 'document', 'exemption', 'deadline']);
const reject = reason => ({ accepted: false, reason });
const norm = value => String(value ?? '').toLowerCase().replace(/\s+/g, ' ').trim();

function titleAndBody(notice) {
  const match = /^\s*([^:]+):\s*([\s\S]*)$/.exec(notice);
  return match ? { title: match[1], body: match[2] } : { title: '', body: notice };
}

function contentTokens(text) {
  return norm(text).match(/[a-z]+|[£€$]|\d+(?:[,.]\d+)*/g) ?? [];
}

// Replace changing numerals so short quotes such as £82 and £92 still align.
function alignmentTokens(text) {
  return contentTokens(text).map(token => /^\d/.test(token) ? '#' : token);
}

function overlap(a, b) {
  const left = alignmentTokens(a), right = alignmentTokens(b);
  if (!left.length || !right.length) return 0;
  const counts = new Map();
  for (const token of left) counts.set(token, (counts.get(token) ?? 0) + 1);
  let shared = 0;
  for (const token of right) {
    const n = counts.get(token) ?? 0;
    if (n) { shared++; counts.set(token, n - 1); }
  }
  return shared / Math.max(left.length, right.length);
}

function literalFacts(value) {
  const text = String(value ?? '');
  const facts = [];
  for (const match of text.matchAll(/[£€$]|\b\d{1,4}(?:[,.]\d+)?\b/g)) facts.push(match[0]);
  return facts;
}

function numericOccurrences(quote) {
  return [...quote.matchAll(/[£€$]\s*\d{1,3}(?:,\d{3})*(?:\.\d+)?|\b\d{1,4}(?:[,.]\d+)?\b/g)]
    .map(match => ({ text: match[0].replace(/\s+/g, ''), index: match.index }));
}

function valueOccurrence(value, quote) {
  const wanted = String(value ?? '').replace(/\s+/g, '');
  return numericOccurrences(quote).findIndex(item => item.text === wanted);
}

function numericValue(value) {
  const stripped = String(value ?? '').replace(/[£€$,\s]/g, '');
  return /^-?\d+(?:\.\d+)?$/.test(stripped) ? Number(stripped) : null;
}

function expectedDirection(oldValue, newValue) {
  const oldNumber = numericValue(oldValue), newNumber = numericValue(newValue);
  if (oldNumber === null || newNumber === null || oldNumber === newNumber) return null;
  if (newNumber === 0) return 'to-zero';
  return newNumber > oldNumber ? 'up' : 'down';
}

export function verifyProposal(proposal, previous, proposed) {
  if (!proposal || !KINDS.has(proposal.kind)) return reject('kind');
  if (![previous, proposed, proposal.oldQuote, proposal.newQuote].every(value => typeof value === 'string')) return reject('source');
  if (!proposal.oldQuote || !proposal.newQuote || !previous.includes(proposal.oldQuote) || !proposed.includes(proposal.newQuote)) return reject('quote');

  const oldFacts = literalFacts(proposal.oldValue), newFacts = literalFacts(proposal.newValue);
  if (oldFacts.some(fact => !proposal.oldQuote.includes(fact)) || newFacts.some(fact => !proposal.newQuote.includes(fact))) return reject('value');
  if (String(proposal.oldValue) === String(proposal.newValue)) return reject('direction');
  if (overlap(proposal.oldQuote, proposal.newQuote) < 0.5) return reject('alignment');

  const oldNotice = titleAndBody(previous), newNotice = titleAndBody(proposed);
  const scope = norm(proposal.scope);
  // Permit grammatical variants such as “register” for the scope “registration”.
  const scopeVariants = scope === 'registration' ? ['registration', 'register'] : [scope];
  const scopePresent = scope && [proposal.oldQuote, proposal.newQuote, oldNotice.title, newNotice.title]
    .some(text => scopeVariants.some(variant => norm(text).includes(variant)));
  if (!scopePresent) return reject('scope');

  if (proposal.kind === 'fee') {
    const oldIndex = valueOccurrence(proposal.oldValue, proposal.oldQuote);
    const newIndex = valueOccurrence(proposal.newValue, proposal.newQuote);
    if (oldIndex < 0 || newIndex < 0 || oldIndex !== newIndex) return reject('pairing');
    const direction = expectedDirection(proposal.oldValue, proposal.newValue);
    if (!direction) return reject('direction');
    if (proposal.direction && proposal.direction !== direction) return reject('direction');
  }
  return { accepted: true, kind: proposal.kind, scope, oldValue: proposal.oldValue, newValue: proposal.newValue };
}
