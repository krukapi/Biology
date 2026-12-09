/* ===== Pedigree practice core (autosomal recessive) =====
 * Pure functions shared by the pedigree page (pedigree/index.html) and Apps Script (PedigreeCore.gs).
 * Keep the two copies byte-identical. No DOM, no module syntax.
 * A problem: { people: [{ g: generation 1-3, s: 'M'|'F', f: father index|null, m: mother index|null, a: 0|1 affected, x: column }],
 *              X, Y: the gen-II couple (X from family 1, Y from family 2), kids: true if they already have children, disease }
 * Genotype d = number of a alleles (0 AA, 1 Aa, 2 aa). */
var PedigreeCore = (function () {
  var GT = ['AA', 'Aa', 'aa'], MAX = 10, ROUND = 5;
  var DISEASES = ['โรคทาลัสซีเมีย', 'ภาวะผิวเผือก'];

  function mulberry(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function childProb(cd, fd, md) { var pf = fd / 2, pm = md / 2; return cd === 2 ? pf * pm : cd === 1 ? pf * (1 - pm) + (1 - pf) * pm : (1 - pf) * (1 - pm); }

  // every genotype each person can have that fits the whole chart (generation I is free)
  function cats(pb) {
    var P = pb.people, sets = P.map(function () { return {}; }), g = [];
    (function dfs(i) {
      if (i === P.length) { g.forEach(function (d, j) { sets[j][d] = true; }); return; }
      var p = P[i];
      for (var d = 0; d <= 2; d++) {
        if ((d === 2) !== !!p.a) continue;
        if (p.g > 1 && childProb(d, g[p.f], g[p.m]) === 0) continue;
        g[i] = d; dfs(i + 1);
      }
    })(0);
    return sets.map(function (s) { var k = Object.keys(s); return k.length === 2 ? 'AA|Aa' : k.length === 1 ? GT[+k[0]] : '?'; });
  }

  // chance that the next child of X × Y is aa — textbook style:
  // a partner who is "AA หรือ Aa" counts as Aa with the Mendelian odds from parents whose genotypes are known
  function risk(pb) {
    var P = pb.people, c = cats(pb);
    function dist(i) {
      if (c[i] === 'Aa') return { 1: 1 };
      if (c[i] === 'aa') return { 2: 1 };
      if (pb.kids || c[i] !== 'AA|Aa') return null;
      var f = P[i].f, m = P[i].m;
      if (f === null || ['Aa', 'aa'].indexOf(c[f]) < 0 || ['Aa', 'aa'].indexOf(c[m]) < 0) return null;
      var df = GT.indexOf(c[f]), dm = GT.indexOf(c[m]), p0 = childProb(0, df, dm), p1 = childProb(1, df, dm);
      return p0 ? { 0: p0 / (p0 + p1), 1: p1 / (p0 + p1) } : { 1: 1 };
    }
    var dX = dist(pb.X), dY = dist(pb.Y);
    if (!dX || !dY) return null;
    function pa(d) { var s = 0; Object.keys(d).forEach(function (k) { s += d[k] * k / 2; }); return s; }
    return { dX: dX, dY: dY, risk: pa(dX) * pa(dY) };
  }

  function frac(x) { if (x < 1e-12) return [0, 1]; for (var d = 1; d <= 144; d++) { var n = Math.round(x * d); if (Math.abs(n / d - x) < 1e-9) return [n, d]; } return [Math.round(x * 64), 64]; }
  function fracStr(x) { var f = frac(x); return f[1] === 1 ? String(f[0]) : f[0] + '/' + f[1]; }
  function parseFrac(s) {
    var m = /^\s*(\d+)\s*(?:\/\s*(\d+)\s*)?$/.exec(String(s == null ? '' : s));
    if (!m) return null;
    var d = m[2] === undefined ? 1 : +m[2];
    return d > 0 ? +m[1] / d : null;
  }

  // two families in gen I; family 1's last child marries family 2's first child in gen II
  function build(rng, withKids) {
    var P = [];
    function add(g, s, f, m) { P.push({ g: g, s: s, f: f === undefined ? null : f, m: m === undefined ? null : m, a: 0, x: 0 }); return P.length - 1; }
    function sex() { return rng() < 0.5 ? 'M' : 'F'; }
    var I1 = add(1, 'M'), I2 = add(1, 'F'), I3 = add(1, 'M'), I4 = add(1, 'F');
    var nA = 2 + Math.floor(rng() * 2), nB = 2 + Math.floor(rng() * 2), A = [], B = [], C = [], i;
    for (i = 0; i < nA; i++) A.push(add(2, sex(), I1, I2));
    for (i = 0; i < nB; i++) B.push(add(2, sex(), I3, I4));
    var X = A[nA - 1], Y = B[0];
    P[Y].s = P[X].s === 'M' ? 'F' : 'M';
    var fa = P[X].s === 'M' ? X : Y, mo = fa === X ? Y : X;
    if (withKids) { var n3 = 2 + Math.floor(rng() * 3); for (i = 0; i < n3; i++) C.push(add(3, sex(), fa, mo)); }
    A.forEach(function (k, j) { P[k].x = j; });
    B.forEach(function (k, j) { P[k].x = nA + 0.4 + j; });
    var cA = (nA - 1) / 2, cB = nA + 0.4 + (nB - 1) / 2;
    P[I1].x = cA - 0.5; P[I2].x = cA + 0.5; P[I3].x = cB - 0.5; P[I4].x = cB + 0.5;
    var mid = (P[X].x + P[Y].x) / 2;
    C.forEach(function (k, j) { P[k].x = mid - (C.length - 1) / 2 + j; });
    var minX = Math.min.apply(null, P.map(function (p) { return p.x; }));
    P.forEach(function (p) { p.x = Math.round((p.x - minX + 1.05) * 100) / 100; });
    return { people: P, X: X, Y: Y, kids: !!withKids };
  }

  function makeProblem(rng) {
    for (var t = 0; t < 5000; t++) {
      var pb = build(rng, rng() < 0.6), P = pb.people, g = [];
      P.forEach(function (p, i) {
        if (p.g === 1) { var r = rng(); g[i] = r < 0.2 ? 0 : r < 0.8 ? 1 : 2; return; }
        var u = rng(), d = 0;
        for (var k = 0; k <= 2; k++) { u -= childProb(k, g[p.f], g[p.m]); if (u < 0) { d = k; break; } }
        g[i] = d;
      });
      P.forEach(function (p, i) { p.a = g[i] === 2 ? 1 : 0; });
      var nAff = P.filter(function (p) { return p.a; }).length;
      if (nAff < 2 || nAff > P.length - 3) continue;
      if (cats(pb).filter(function (c) { return c === 'Aa'; }).length < 2) continue;
      var r = risk(pb);
      if (!r || r.risk <= 0 || r.risk >= 1) continue;
      if (r.risk === 0.5 && rng() < 0.5) continue;          // ½ comes up most often: thin it out
      pb.disease = DISEASES[Math.floor(rng() * DISEASES.length)];
      return pb;
    }
    return null;
  }

  function generateRound(rng) {
    rng = rng || mulberry(Date.now() & 0x7fffffff);
    var out = [];
    while (out.length < ROUND) { var pb = makeProblem(rng); if (pb) out.push(pb); }
    return out;
  }

  // step 1: genotype of everyone (array of 'AA' | 'Aa' | 'aa' | 'AA|Aa'); step 2: fraction string
  function gradeStep(step, pb, a) {
    try {
      if (step === 1) { var c = cats(pb); return Array.isArray(a) && a.length === c.length && c.every(function (v, i) { return a[i] === v; }); }
      if (step === 2) { var v = parseFrac(a), r = risk(pb); return v !== null && !!r && Math.abs(v - r.risk) < 1e-9; }
      return false;
    } catch (e) { return false; }
  }
  function gradeAttempt(problems, first) {
    var raw = 0;
    (problems || []).forEach(function (pb, i) {
      for (var s = 1; s <= 2; s++) { var a = first && first[i] ? first[i][s - 1] : null; if (a != null && gradeStep(s, pb, a)) raw++; }
    });
    return raw;
  }

  return { GT: GT, MAX: MAX, ROUND: ROUND, cats: cats, risk: risk, frac: frac, fracStr: fracStr, parseFrac: parseFrac,
           generateRound: generateRound, gradeStep: gradeStep, gradeAttempt: gradeAttempt };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = PedigreeCore;
