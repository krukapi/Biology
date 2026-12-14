import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const D = createRequire(import.meta.url)('./core.js');

const right = () => { const a = {}; D.I.forEach(it => { a[it.id] = it.parts.map(p => {
  if (p.t === 'mc') return p.o.findIndex(o => o[2]);
  if (p.t === 'build') return p.a.split('');
  if (p.t === 'multi') return p.a.slice();
  if (p.t === 'match') return p.a.slice();
  if (p.t === 'order') return p.steps.map((s, i) => i);
  if (p.t === 'cells') return p.a.slice();
}); }); return a; };

test('all correct and confident is 12/12, level good', () => {
  const r = D.gradeSubmission({ ans: right(), conf: 0 });
  assert.equal(r.g.total, 12); assert.equal(r.g.level, 'good'); assert.equal(r.g.root, -1); assert.deepEqual(r.g.mis, []);
});

test('gamete misconceptions are named and, with low confidence, the level is help', () => {
  const a = right();
  a[7] = [['Aa']];                 // gamete has two alleles
  a[8] = [[0, 0, 1]];              // Aa makes one gamete type
  a[9] = [1];                      // recessive allele is lost
  a[10] = [[0, 1, 3, 2, 4]];       // pairs before making gametes
  a[11][0] = ['AA', 'AA', 'aa', 'aa'];
  const r = D.gradeSubmission({ ans: a, conf: 3 });
  assert.equal(r.g.level, 'help');
  ['gamete-two-alleles', 'hetero-one-gamete', 'why-gametes', 'punnett-combine'].forEach(m => assert.ok(r.g.mis.includes(m), m));
  assert.equal(r.g.root, 2, 'root cause is skill 3 (gametes)');
});

test('procedure right but concept items wrong is "จำวิธีทำได้ แต่ยังไม่เข้าใจหลักการ"', () => {
  const a = right(); [3, 6, 9, 12].forEach(id => { a[id] = a[id].map((v, j) => (v + 1) % D.I.find(i => i.id === id).parts[j].o.length); });
  a[10] = [[1, 0, 2, 3, 4]];
  assert.equal(D.gradeSubmission({ ans: a, conf: 1 }).g.profile, 'จำวิธีทำได้ แต่ยังไม่เข้าใจหลักการ');
});

test('malformed answers from a browser never crash and score 0', () => {
  const junk = { 1: [99, 'x'], 2: [['Z', 'Q', 'R']], 4: [[7, 7, 7]], 7: [['A', 'A']], 10: [[0, 0, 0, 0, 0]], 11: [{}, null, -1, 2.5], 12: 'nope' };
  const r = D.gradeSubmission({ ans: junk, conf: 9 });
  assert.equal(r.g.total, 0); assert.equal(r.conf, 1);
  assert.equal(D.gradeSubmission(null).g.total, 0);
  assert.equal(D.gradeSubmission({ ans: [1, 2, 3] }).g.total, 0);
});

test('partial credit: matching rows and multi-part items count per part', () => {
  const a = {}; a[4] = [[0, 1, 1]]; a[11] = [D.I[10].parts[0].a.slice(), 0, 1, 1];
  const g = D.gradeSubmission({ ans: a, conf: 0 }).g;
  assert.equal(g.itemScore[3], 0.67); assert.equal(g.itemScore[10], 0.5);
});
