import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const C = require('./core.js');

const allRight = () => ({ mc: C.MC.map(q => q[3]), vault: { seq: 'CGTAAG', end: "3'" }, num: '50' });

test('25 items, 4 options each, answers in range, indicators 1–6 with the planned counts', () => {
  assert.equal(C.MC.length, 25);
  C.MC.forEach(q => { assert.equal(q[2].length, 4); assert.ok(q[3] >= 0 && q[3] < 4); assert.ok(q[4].length > 10); });
  const count = {}; C.MC.forEach(q => { count[q[0]] = (count[q[0]] || 0) + 1; });
  assert.deepEqual(count, { 1: 4, 2: 3, 3: 2, 4: 4, 5: 6, 6: 6 });
});

test('answer letters never match the real exam at the same position', () => {
  const real = 'งขคกขกงงกขขคคขคงงกขคกงขคค';
  C.MC.forEach((q, i) => assert.notEqual(C.L[q[3]], real[i], 'item ' + (i + 1)));
});

test('vault answer is the antiparallel complement of the mRNA', () => {
  assert.equal(C.VAULT.mrna.split('').map(C.pair).join(''), C.VAULT.seq);
});

test('all right → 27, all empty → 0', () => {
  assert.equal(C.grade(allRight()).raw, 27);
  assert.equal(C.grade({}).raw, 0);
  assert.equal(C.grade(null).raw, 0);
});

test('vault needs both the bases and the 3′ left end; accepts typographic prime', () => {
  assert.equal(C.vaultOk({ seq: 'CGTAAG', end: '3′' }), true);
  assert.equal(C.vaultOk({ seq: 'cgtaag', end: "3'" }), true);
  assert.equal(C.vaultOk({ seq: 'CGTAAG', end: "5'" }), false);
  assert.equal(C.vaultOk({ seq: 'CGUAAG', end: "3'" }), false);
});

test('numeric answer: 50, "50%", "ร้อยละ 50", 50.0 right; 25 and junk wrong', () => {
  ['50', '50%', 'ร้อยละ 50', '50.0', 50].forEach(v => assert.equal(C.numOk(v), true, String(v)));
  ['25', 'ห้าสิบ', '', null, '5 0x'].forEach(v => assert.equal(C.numOk(v), false, String(v)));
});

test('malformed answers do not throw and score nothing', () => {
  const g = C.grade({ mc: ['1', 9, -1, null, { a: 1 }], vault: 'x', num: {} });
  assert.equal(g.raw, 0);
});

test('byInd totals: 27 items split over indicators, subjective in 2 and 6', () => {
  const g = C.grade(allRight());
  const tot = Object.values(g.byInd).reduce((s, [a, b]) => s + b, 0);
  assert.equal(tot, 27); assert.deepEqual(g.byInd[2], [4, 4]); assert.deepEqual(g.byInd[6], [7, 7]);
});

test('toScore and bestScore', () => {
  assert.equal(C.toScore(27, 10), 10);
  assert.equal(C.toScore(18, 10), 6.67);
  assert.equal(C.bestScore(8, 6.67), 8);
  assert.equal(C.bestScore('', 6.67), 6.67);
});
