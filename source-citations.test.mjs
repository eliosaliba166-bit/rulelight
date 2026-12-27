import test from 'node:test';
import assert from 'node:assert/strict';
import {validateSourceCitations} from './source-citations.mjs';
test('citations retain optional public references without fetching them',()=>{
 assert.deepEqual(validateSourceCitations({previous:{url:' https://example.org/notice#section ',date:'2026-12-01'},proposed:{url:'',date:''}}),
  {previous:{url:'https://example.org/notice#section',date:'2026-12-01'}});
 assert.deepEqual(validateSourceCitations(),{});
});
test('reject unsafe URLs and invalid dates',()=>{
 for(const url of ['javascript:alert(1)','file:///tmp/x','https://user:pass@example.org','https://example.org/?token=abc'])
  assert.throws(()=>validateSourceCitations({previous:{url}}));
 for(const date of ['2026-02-30','2026-13-01','01/02/2026'])
  assert.throws(()=>validateSourceCitations({proposed:{date}}));
});
