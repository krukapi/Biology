import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const C = require('./core.js');
function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// textbook figure 5.9 (two families, II-3 aa marries II-4, three unaffected children)
function textbook(withKids = true) {
  const p = (g, s, f, m, a) => ({ g, s, f, m, a });
  const people = [p(1,'M',null,null,0), p(1,'F',null,null,0), p(1,'M',null,null,0), p(1,'F',null,null,1),
    p(2,'M',0,1,0), p(2,'F',0,1,0), p(2,'M',0,1,1), p(2,'F',2,3,0), p(2,'M',2,3,1), p(2,'M',2,3,1)];
  if (withKids) people.push(p(3,'M',6,7,0), p(3,'F',6,7,0), p(3,'M',6,7,0));
  return { people, X: 6, Y: 7, kids: withKids, disease: 'โรคทาลัสซีเมีย' };
}

test('textbook example: genotype of everyone matches the book', () => {
  assert.deepEqual(C.cats(textbook()), ['Aa','Aa','Aa','aa','AA|Aa','AA|Aa','aa','Aa','aa','aa','Aa','Aa','Aa']);
});
test('textbook example: next child of II-3 x II-4 is 1/2', () => {
  assert.equal(C.fracStr(C.risk(textbook()).risk), '1/2');
});
test('unaffected partner with carrier parents and no children counts 2/3', () => {
  const t = textbook(false); t.Y = 4;            // II-1 x ... use a family-A sibling? build Aa x (2/3) case below instead
  const p = (g, s, f, m, a) => ({ g, s, f, m, a });
  const people = [p(1,'M',null,null,0), p(1,'F',null,null,0), p(1,'M',null,null,0), p(1,'F',null,null,0),
    p(2,'M',0,1,1), p(2,'F',0,1,0), p(2,'M',2,3,0), p(2,'F',2,3,1)];   // II-2 (F, 2/3 Aa) marries II-3 (M, 2/3 Aa)
  const r = C.risk({ people, X: 5, Y: 6, kids: false });
  assert.equal(C.fracStr(r.risk), '1/9');
});
test('generateRound gives 5 well-formed problems with a risk strictly between 0 and 1', () => {
  for (let s = 1; s <= 60; s++) {
    const round = C.generateRound(rng(s));
    assert.equal(round.length, 5);
    round.forEach(pb => {
      const r = C.risk(pb);
      assert.ok(r && r.risk > 0 && r.risk < 1, 'seed ' + s);
      assert.ok(pb.people.every(q => typeof q.x === 'number' && (q.s === 'M' || q.s === 'F')));
      assert.equal(pb.people[pb.X].s === 'M' ? pb.people[pb.Y].s : pb.people[pb.X].s, 'F');
      if (pb.kids) assert.ok(!C.cats(pb).some((c, i) => (i === pb.X || i === pb.Y) && c === 'AA|Aa'), 'partners known when they have kids');
    });
  }
});
test('gradeAttempt: 2 points per problem, first answers only, junk is 0', () => {
  const round = C.generateRound(rng(7));
  const good = round.map(pb => [C.cats(pb), C.fracStr(C.risk(pb).risk)]);
  assert.equal(C.gradeAttempt(round, good), 10);
  const one = good.map(x => x.slice()); one[0][0] = one[0][0].slice(); one[0][0][0] = one[0][0][0] === 'aa' ? 'Aa' : 'aa';
  assert.equal(C.gradeAttempt(round, one), 9);
  const eq = good.map(x => x.slice()); const [n, d] = eq[1][1].split('/'); eq[1][1] = (n * 2) + '/' + (d * 2);
  assert.equal(C.gradeAttempt(round, eq), 10, 'equivalent fraction counts');
  assert.equal(C.gradeAttempt(round, null), 0);
  assert.equal(C.gradeAttempt(round, [[{}, 5]]), 0);
});
test('MAX is 10 for a round', () => { assert.equal(C.MAX, 10); });
