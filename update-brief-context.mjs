import {assessReview} from './review-completion.mjs';

const scopeKey = value => typeof value === 'string' ? value.trim().toLowerCase().replace(/\s+/g, ' ') : '';
const note = value => typeof value === 'string' ? value.trim() : '';
const order = (a, b) => a < b ? -1 : a > b ? 1 : 0;

// Scope labels are unverified and may describe overlapping services. Keep
// conflicts global until a reasoned dismissal establishes their disposition.
export function assessBriefContext(finding, reviewData = {}) {
  const scope = scopeKey(finding?.scope);
  if (!scope || !finding?.id) return {ready: false, blockers: [{type: 'context', id: '',
    label: 'A current finding and scope are required.', reason: 'Finding context is missing.'}]};
  const data = reviewData || {};
  const current = (data.findings || []).find(f => f.id === finding.id);
  if (!current || scopeKey(current.scope) !== scope || current.type !== finding.type) {
    return {ready: false, blockers: [{type: 'context', id: finding.id,
      label: 'Recheck the current finding.', reason: 'The finding is absent or has changed scope or type.'}]};
  }
  const assessment = assessReview(data);
  const blockers = [];
  for (const b of assessment.blockers) {
    if (b.type !== 'source' && b.type !== 'terminology') continue;
    const item = (b.type === 'source' ? data.coverage : data.suggestions)?.find(x => x.id === b.id);
    blockers.push({...b, reason: note(item?.reason) || b.label});
  }
  for (const conflict of data.findings || []) {
    if (!['conflict', 'baseline-conflict'].includes(conflict.type)) continue;
    const review = data.reviews?.[conflict.id];
    const reviewNote = note(review?.note);
    if (review?.disposition === 'dismissed' && reviewNote.length >= 5) continue;
    blockers.push({type: conflict.type, id: conflict.id || '',
      label: 'Resolve the conflicting instructions for this scope.',
      reason: note(conflict.effect) || note(conflict.reason) || 'Conflicting instructions need review.',
      ...(reviewNote ? {reviewNote} : {})});
  }
  blockers.sort((a, b) => order(a.type, b.type) || order(a.id || '', b.id || '') ||
    order(a.label || '', b.label || '') || order(a.reason || '', b.reason || ''));
  return {ready: blockers.length === 0, blockers};
}
