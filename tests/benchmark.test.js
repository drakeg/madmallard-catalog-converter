import {test} from 'node:test';
import assert from 'node:assert/strict';
import {evaluateSyntheticFixtures} from '../scripts/benchmark.js';

test('fictional supplier extraction benchmark has no regressions',()=>{
 const result=evaluateSyntheticFixtures();
 assert.equal(result.classification,'synthetic_regression_only_not_real_supplier_validation');
 assert.equal(result.results.length,5);
 assert.equal(result.totals.expectedRows,9);
 assert.equal(result.totals.actualRows,9);
 assert.equal(result.totals.totalFields,36);
 assert.equal(result.fieldAccuracy,1,JSON.stringify(result.results));
 assert.equal(result.exactRowRate,1,JSON.stringify(result.results));
 assert.ok(result.results.every(s=>s.mismatches.length===0));
});
