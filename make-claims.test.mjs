import {test} from 'node:test';
import {checkClaims} from './make-claims.mjs';
test('README and evidence table match result files',async()=>{await checkClaims();});
