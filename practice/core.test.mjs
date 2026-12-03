import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const C = require('./core.js');

const P = (p1, p2, trait = 0) => ({ trait, p1, p2, order: [0, 1, 2, 3] });
function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const homo = g => g[0] === g[1] || g[2] === g[3];

// correct answers for every step, built from expected()
function correct(p) {
  const e = C.expected(p);
  const tree = g => ({ l1: [g[0], g[1]], l2: [[g[2], g[3]], [g[2], g[3]]] });
  const leaves = g => { const t = tree(g), out = []; t.l1.forEach((a, i) => t.l2[i].forEach(b => { if (!out.includes(a + b)) out.push(a + b); })); return out; };
  const cols = leaves(e.p1), rows = leaves(e.p2);
  return [
    e.alleles,
    { p1: e.p1, p2: e.p2 },
    { p1: tree(e.p1), p2: tree(e.p2) },
    { ...e.count },
    { cols, rows, cells: rows.map(r => cols.map(c => C.child(c, r))) },
    { geno: { ...e.geno }, pheno: { ...e.pheno } },
  ];
}

test('generateRound gives 3 problems with 4-letter genotypes and a homozygous gene in every round', () => {
  for (let s = 1; s <= 200; s++) {
    const r = C.generateRound(rng(s));
    assert.equal(r.length, 3);
    r.forEach(p => { assert.equal(p.p1.length, 4); assert.equal(p.p2.length, 4); assert.deepEqual([...p.order].sort(), [0, 1, 2, 3]); });
    assert.ok(r.some(p => homo(p.p1) || homo(p.p2)), 'seed ' + s);
  }
});

test('problemText mentions organism, both dominance statements and letters', () => {
  const t = C.problemText(P('RrYy', 'rryy'));
  assert.match(t, /ถั่วลันเตา/); assert.match(t, /เด่น/); assert.match(t, /\(R\)/); assert.match(t, /\(y\)/);
});

test('expected RrYy x rryy', () => {
  const e = C.expected(P('RrYy', 'rryy'));
  assert.deepEqual(new Set(e.gam.p1), new Set(['RY', 'Ry', 'rY', 'ry']));
  assert.deepEqual(e.gam.p2, ['ry']);
  assert.deepEqual(e.count, { p1: 4, p2: 1 });
  assert.deepEqual(e.geno, { RrYy: '1/4', Rryy: '1/4', rrYy: '1/4', rryy: '1/4' });
  assert.deepEqual(e.pheno, { DD: '1/4', Dr: '1/4', rD: '1/4', rr: '1/4' });
  assert.deepEqual(e.alleles, [{ allele: 'R', dom: true }, { allele: 'r', dom: false }, { allele: 'Y', dom: true }, { allele: 'y', dom: false }]);
});

test('expected RrYy x RrYy is 9:3:3:1 with 9 genotypes', () => {
  const e = C.expected(P('RrYy', 'RrYy'));
  assert.deepEqual(e.pheno, { DD: '9/16', Dr: '3/16', rD: '3/16', rr: '1/16' });
  assert.equal(e.geno.RrYy, '1/4');
  assert.equal(Object.keys(e.geno).length, 9);
});

test('expected RRYy parent makes 2 gamete types', () => {
  const e = C.expected(P('RRYy', 'rryy'));
  assert.deepEqual(e.gam.p1, ['RY', 'Ry']);
  assert.equal(e.count.p1, 2);
});

test('step 3 accepts a valid forked tree in any order and rejects foreign alleles', () => {
  const p = P('RrYy', 'rryy');
  const good = { p1: { l1: ['r', 'R'], l2: [['y', 'Y'], ['Y', 'y']] }, p2: { l1: ['r', 'r'], l2: [['y', 'y'], ['y', 'y']] } };
  assert.equal(C.gradeStep(3, p, good), true);
  const bad = { p1: { l1: ['R', 'R'], l2: [['Y', 'y'], ['Y', 'y']] }, p2: good.p2 };
  assert.equal(C.gradeStep(3, p, bad), false);
});

test('step 3 allows duplicate branches for homozygous genes', () => {
  const p = P('RRYy', 'rryy');
  const a = { p1: { l1: ['R', 'R'], l2: [['Y', 'y'], ['Y', 'y']] }, p2: { l1: ['r', 'r'], l2: [['y', 'y'], ['y', 'y']] } };
  assert.equal(C.gradeStep(3, p, a), true);
});

test('step 6 accepts equivalent fractions and rejects missing or extra keys', () => {
  const p = P('RrYy', 'rryy');
  const ans = correct(p)[5];
  assert.equal(C.gradeStep(6, p, ans), true);
  assert.equal(C.gradeStep(6, p, { ...ans, geno: { ...ans.geno, RrYy: '2/8' } }), true);
  const miss = { geno: { ...ans.geno }, pheno: ans.pheno }; delete miss.geno.rryy;
  assert.equal(C.gradeStep(6, p, miss), false);
  assert.equal(C.gradeStep(6, p, { ...ans, geno: { ...ans.geno, RRYY: '0' } }), false);
});

test('every step grades the built correct answers as true', () => {
  for (const [a, b] of C.CROSSES) {
    const map = s => s.replace(/A/g, 'R').replace(/a/g, 'r').replace(/B/g, 'Y').replace(/b/g, 'y');
    const p = P(map(a), map(b));
    correct(p).forEach((ans, i) => assert.equal(C.gradeStep(i + 1, p, ans), true, a + 'x' + b + ' step ' + (i + 1)));
  }
});

test('gradeAttempt counts first-check correct steps', () => {
  const ps = [P('RrYy', 'rryy'), P('RRYy', 'rrYy'), P('RrYy', 'RrYy')];
  const all = ps.map(correct);
  assert.equal(C.gradeAttempt(ps, all), 18);
  const one = all.map(x => x.slice()); one[0][1] = { p1: 'RRYY', p2: 'rryy' };
  assert.equal(C.gradeAttempt(ps, one), 17);
  assert.equal(C.gradeAttempt(ps, null), 0);
  assert.equal(C.gradeAttempt(ps, [[{}]]), 0);
});

test('parseFrac', () => {
  assert.equal(C.parseFrac('2/8'), 0.25);
  assert.equal(C.parseFrac(' 1 '), 1);
  assert.equal(C.parseFrac(' 3 / 16 '), 3 / 16);
  assert.equal(C.parseFrac('0.25'), null);
  assert.equal(C.parseFrac(''), null);
  assert.equal(C.parseFrac('1/0'), null);
});

test('bestScore keeps the higher score scaled to full marks', () => {
  assert.deepEqual(C.bestScore(0.5, 18, 1), { score: 1, improved: true });
  assert.deepEqual(C.bestScore(1, 9, 1), { score: 1, improved: false });
  assert.deepEqual(C.bestScore(null, 9, 2), { score: 1, improved: true });
});

test('guinea pig crosses keep B/b on gene 1 and S/s on gene 2 (letters must not be re-mapped)', () => {
  for (let s = 1; s <= 300; s++) {
    C.generateRound(rng(s)).filter(p => p.trait === 2).forEach(p => {
      [p.p1, p.p2].forEach(g => {
        assert.match(g.slice(0, 2), /^[Bb]{2}$/, g);
        assert.match(g.slice(2), /^[Ss]{2}$/, g);
      });
    });
  }
});

test('step 3 accepts a short tree: one branch for a homozygous gene, no repeats needed', () => {
  const p = P('RRYy', 'rryy');
  const short = { p1: { l1: ['R', null], l2: [['Y', 'y'], [null, null]] }, p2: { l1: ['r', null], l2: [['y', null], [null, null]] } };
  assert.equal(C.gradeStep(3, p, short), true);
});

test('step 3 short tree still has to cover every gamete type', () => {
  const p = P('RrYy', 'rryy');
  const missingR = { p1: { l1: ['R', null], l2: [['Y', 'y'], [null, null]] }, p2: { l1: ['r', null], l2: [['y', null], [null, null]] } };
  assert.equal(C.gradeStep(3, p, missingR), false);
  const missingY = { p1: { l1: ['R', 'r'], l2: [['Y', 'y'], ['y', null]] }, p2: { l1: ['r', null], l2: [['y', null], [null, null]] } };
  assert.equal(C.gradeStep(3, p, missingY), false);
  const foreign = { p1: { l1: ['R', 'r'], l2: [['Y', 'y'], ['Y', 'y']] }, p2: { l1: ['r', 'R'], l2: [['y', null], ['y', null]] } };
  assert.equal(C.gradeStep(3, p, foreign), false);
});
