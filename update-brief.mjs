// A confirmed finding can produce a local draft. This module never publishes.
// The saved snapshots bind a brief to its exact finding and human review.
const KIND = 'rulelight-update-brief';
const VERSION = 1;
const copy = value => JSON.parse(JSON.stringify(value));
const nonempty = value => typeof value === 'string' && value.trim().length > 0;
const norm = s => s.toLowerCase().trim().replace(/^(?:an?|the)\s+/, '').replace(/\s+/g, ' ');
const currencies = new Set(Intl.supportedValuesOf('currency'));

// A quoted sentence can inherit applicability from Markdown headings. Keep
// the full heading path so a renamed audience or section cannot disappear
// merely because the heading was excluded from the source review queue.
function headingPath(text, quote) {
  const end=text.indexOf(quote),stack=[];
  if(end<0)return null;
  for(const match of text.slice(0,end).matchAll(/^(#{1,6})[ \t]+(.+?)\s*$/gm)){
    const level=match[1].length;
    while(stack.length&&stack.at(-1).level>=level)stack.pop();
    stack.push({level,text:match[2].trim().toLowerCase().replace(/\s+/g,' ')});
  }
  return JSON.stringify(stack.map(h=>h.text));
}

// A table row is evidence, never a ready-to-publish sentence. Resolve only the
// explicit column and scope patterns produced by the rule extractor.
function defaultReplacement(claim) {
  const table = claim.sourceColumn !== undefined || /[|\t]/.test(claim.quote) ||
    (typeof claim.contextQuote === 'string' && /[|\t]/.test(claim.contextQuote));
  if (!table) return claim.quote;
  if (claim.kind !== 'amount' || !Number.isFinite(claim.value) || claim.value < 0 ||
      typeof claim.contextQuote !== 'string') return '';
  const separator = claim.contextQuote.includes('\t') ? '\t' : '|';
  if (!claim.contextQuote.includes(separator) || !claim.quote.includes(separator)) return '';
  const cells = line => (separator === '\t' ? line.split('\t') : line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|')).map(c => c.trim());
  const header = cells(claim.contextQuote), row = cells(claim.quote);
  if (header.length !== row.length || header.length < 2 || !row[0]) return '';
  const field = claim.field.match(/^(.+?) ([A-Z]{3})$/);
  if (!field || !currencies.has(field[2])) return '';
  const matches = [];
  for (let i = 1; i < header.length; i++) {
    let scope, expectedField;
    if (claim.sourceColumn !== undefined) {
      if (!nonempty(claim.sourceColumn) || norm(header[i]) !== norm(claim.sourceColumn) ||
          !/^(fees category|service|application type)$/i.test(header[0]) ||
          !/^(current fee|fee from \d{1,2} [a-z]+ \d{4})$/i.test(header[i])) continue;
      const heading = claim.scopeQuote?.match(/^#{1,4}\s+(.{2,100})$/);
      if (claim.scopeQuote !== undefined && !heading) continue;
      scope = (heading ? norm(heading[1]) + ' · ' : '') + norm(row[0]);
      expectedField = 'fee';
    } else {
      const channel = header[i].match(/^apply (online|by paper form|by post)$/i);
      const fee = header[i].match(/^(?:(online|paper|postal) )?(application fee|total filing fee|execution fee) \(([a-z]{3})\)$/i);
      if (channel && /^(passport type|service|application type)$/i.test(header[0])) {
        scope = norm(row[0]) + ' ' + (channel[1].toLowerCase() === 'online' ? 'online' : 'postal');
        expectedField = 'application fee';
      } else if (fee && /^(service|scope|application|filing category)$/i.test(header[0])) {
        if (fee[3].toUpperCase() !== field[2]) continue;
        scope = norm(row[0]) + (fee[1] ? ' ' + fee[1].toLowerCase() : '');
        expectedField = fee[2].toLowerCase();
      }
    }
    if (scope === norm(claim.scope) && expectedField === field[1].toLowerCase()) matches.push(i);
  }
  if (matches.length !== 1) return '';
  const i = matches[0], amount = row[i].match(/^(?:(£|€|[A-Z]{3})\s*)?((?:0|[1-9]\d{0,6}|[1-9]\d{0,2}(?:,\d{3}){1,2})(?:\.\d{1,2})?)(?:\s*([A-Z]{3}))?$/);
  if (!amount || (amount[1] && amount[3])) return '';
  const explicitCurrency = amount[1] === '£' ? 'GBP' : amount[1] === '€' ? 'EUR' : amount[1] || amount[3];
  // Bare numbers are safe only with an explicit currency in the fee header.
  const headerCurrency = header[i].match(/\(([a-z]{3})\)$/i)?.[1].toUpperCase();
  if ((!explicitCurrency && !headerCurrency) || (explicitCurrency && explicitCurrency !== field[2]) ||
      (headerCurrency && headerCurrency !== field[2]) || Number(amount[2].replaceAll(',', '')) !== claim.value) return '';
  return claim.scope + ' · ' + claim.field + ' · ' + header[i] + ' · ' + amount[2] + ' ' + field[2];
}

// Compare JSON records independently of object key order, including all evidence
// fields. Saved records are JSON, so undefined properties have no representation.
function canonical(value) {
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
  if (value && typeof value === 'object') {
    return '{' + Object.keys(value).sort().map(k => JSON.stringify(k) + ':' + canonical(value[k])).join(',') + '}';
  }
  return JSON.stringify(value);
}

function validateFinding(finding, review, notices) {
  if (!finding || finding.type !== 'changed' || !nonempty(finding.id) ||
      !nonempty(finding.scope) || !nonempty(finding.field) ||
      !Array.isArray(finding.old) || finding.old.length < 1 ||
      !Array.isArray(finding.next) || finding.next.length !== 1) {
    throw Error('A changed finding needs at least one previous claim and exactly one proposed claim.');
  }
  if (!review || review.disposition !== 'confirmed' || !nonempty(review.note) ||
      review.note.trim().length < 5 || review.note.length > 1000) {
    throw Error('Confirm the finding and record a reason of 5 to 1,000 characters first.');
  }
  for (const [claims, version, side] of [[finding.old, 'old', 'previous'], [finding.next, 'new', 'proposed']]) {
    if (notices !== undefined && (!notices || typeof notices[side] !== 'string')) {
      throw Error('Both original notices are required when checking source quotations.');
    }
    for (const claim of claims) {
      if (!claim || claim.version !== version || claim.scope !== finding.scope ||
          !nonempty(claim.field) || !nonempty(claim.quote) || claim.quote.trim().length < 5) {
        throw Error('Each claim needs a scoped, versioned source quotation.');
      }
      if (notices !== undefined && !notices[side].includes(claim.quote)) {
        throw Error('A claim quotation does not occur in its original notice.');
      }
      if (notices !== undefined && notices[side].indexOf(claim.quote) !== notices[side].lastIndexOf(claim.quote)) {
        throw Error('A claim quotation occurs more than once. Resolve its source context before drafting.');
      }
      const supporting = [];
      for (const key of ['scopeQuote', 'contextQuote']) {
        if (claim[key] !== undefined) supporting.push(claim[key]);
      }
      if (claim.scopeEvidence !== undefined) {
        if (!Array.isArray(claim.scopeEvidence)) throw Error('Invalid supporting scope evidence.');
        supporting.push(...claim.scopeEvidence);
      }
      if (supporting.some(q => !nonempty(q) || (notices !== undefined && !notices[side].includes(q)))) {
        throw Error('Supporting source quotations must occur in their original notice.');
      }
    }
  }
  if(notices!==undefined){
    const proposedPath=headingPath(notices.proposed,finding.next[0].quote);
    if(finding.old.some(c=>headingPath(notices.previous,c.quote)!==proposedPath)){
      throw Error('Source heading paths differ. Review their scope manually before drafting.');
    }
  }
}

/**
 * Create a draft-only brief from a confirmed changed finding.
 * Optional input contains title, replacement, questions (an array of strings),
 * ownerRole, acceptanceCheck, and notices ({previous, proposed}) to recheck
 * quotes against the full text. Blank ownerRole and acceptanceCheck are unassigned.
 * Prose defaults to the exact proposed quotation. Tables default to a verified
 * scoped value or an empty draft requiring reviewer input. User edits are drafts.
 */
export function buildUpdateBrief(finding, review, input = {}) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw Error('Invalid brief input.');
  validateFinding(finding, review, input.notices);
  const title = input.title ?? ('Update ' + finding.scope + ' · ' + finding.field).slice(0, 160);
  const fallback = defaultReplacement(finding.next[0]);
  const replacement = input.replacement === undefined ? fallback : input.replacement;
  const questions = input.questions ?? ['What is the effective date, and who does this change apply to?'];
  const ownerRole = input.ownerRole === undefined ? '' : input.ownerRole;
  const acceptanceCheck = input.acceptanceCheck === undefined ? '' : input.acceptanceCheck;
  const changeNote=input.changeNote===undefined?'':input.changeNote;
  const userImpact=input.userImpact===undefined?'':input.userImpact;
  if([changeNote,userImpact].some(v=>typeof v!=='string'||v.length>500))
    throw Error('Change note and user impact must each be text of at most 500 characters.');
  if (!nonempty(title) || title.length > 160) throw Error('The title must contain 1 to 160 characters.');
  if ((!nonempty(replacement) && !(replacement === '' && fallback === '')) || replacement.length > 4000) {
    throw Error('Replacement text must contain 1 to 4,000 characters, or remain blank for an unresolved table.');
  }
  if (!Array.isArray(questions) || questions.length > 8 || questions.some(q => !nonempty(q) || q.length > 300)) {
    throw Error('Questions must be an array of up to 8 nonempty strings of at most 300 characters.');
  }
  if (typeof ownerRole !== 'string' || ownerRole.length > 160 ||
      typeof acceptanceCheck !== 'string' || acceptanceCheck.length > 500) {
    throw Error('Owner role and acceptance check must be text of at most 160 and 500 characters.');
  }
  return {
    kind: KIND, version: VERSION, findingId: finding.id, scope: finding.scope, field: finding.field,
    title, previous: copy(finding.old), proposed: copy(finding.next[0]), reviewNote: review.note,
    replacement, questions: [...questions], ownerRole, acceptanceCheck,
    ...(changeNote?{changeNote}:{}),...(userImpact?{userImpact}:{}), status: 'draft-only', publicationAuthorized: false,
    findingSnapshot: copy(finding), reviewSnapshot: copy(review)
  };
}

/**
 * Restore only if all immutable fields agree with a fresh brief built from the
 * current evidence and review. Editable draft fields may differ. Return null
 * for malformed, stale or modified records.
 */
export function restoreUpdateBrief(saved, finding, review, notices) {
  try {
    if (!saved || saved.kind !== KIND || saved.version !== VERSION ||
        !nonempty(saved.title) || typeof saved.replacement !== 'string' || !Array.isArray(saved.questions)) return null;
    const rebuilt = buildUpdateBrief(finding, review, {
      title: saved.title, replacement: saved.replacement, questions: saved.questions,
      ownerRole: saved.ownerRole, acceptanceCheck: saved.acceptanceCheck, changeNote:saved.changeNote, userImpact:saved.userImpact, notices
    });
    return canonical(saved) === canonical(rebuilt) ? rebuilt : null;
  } catch {
    return null;
  }
}
