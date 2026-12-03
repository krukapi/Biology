/* ===== Dihybrid practice core =====
 * Pure functions shared by the practice page (practice/index.html) and Apps Script (PracticeCore.gs).
 * Keep the two copies byte-identical. No DOM, no module syntax. */
var PracticeCore = (function () {
  var TRAITS = [
    { org: 'ถั่วลันเตา', g: [{ trait: 'รูปร่างเมล็ด', d: 'เมล็ดกลม', r: 'เมล็ดขรุขระ', L: 'R' }, { trait: 'สีเมล็ด', d: 'สีเหลือง', r: 'สีเขียว', L: 'Y' }] },
    { org: 'ถั่วลันเตา', g: [{ trait: 'ความสูงของลำต้น', d: 'ต้นสูง', r: 'ต้นเตี้ย', L: 'T' }, { trait: 'สีดอก', d: 'ดอกสีม่วง', r: 'ดอกสีขาว', L: 'P' }] },
    { org: 'หนูตะเภา', g: [{ trait: 'สีขน', d: 'ขนสีดำ', r: 'ขนสีขาว', L: 'B' }, { trait: 'ความยาวขน', d: 'ขนสั้น', r: 'ขนยาว', L: 'S' }] },
    { org: 'ถั่วลันเตา', g: [{ trait: 'สีฝัก', d: 'ฝักสีเขียว', r: 'ฝักสีเหลือง', L: 'G' }, { trait: 'รูปร่างฝัก', d: 'ฝักอวบ', r: 'ฝักแฟบ', L: 'F' }] }
  ];
  var CROSSES = [['AaBb', 'AaBb'], ['AaBb', 'aabb'], ['AABB', 'aabb'], ['AABb', 'aaBb'], ['AaBB', 'Aabb'], ['Aabb', 'aaBb'], ['AABb', 'AaBb']];
  var PHENO_KEYS = ['DD', 'Dr', 'rD', 'rr'];

  function mulberry(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function pick(rng, a) { return a[Math.floor(rng() * a.length)]; }
  function shuffle(rng, a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rng() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function isUp(c) { return c === c.toUpperCase(); }
  function sortPair(x, y) { return (isUp(x) || !isUp(y)) ? x + y : y + x; }
  function letters(p) { var g = TRAITS[p.trait].g; return [g[0].L, g[0].L.toLowerCase(), g[1].L, g[1].L.toLowerCase()]; }
  function mapCross(s, trait) {
    var g = TRAITS[trait].g, map = { A: g[0].L, a: g[0].L.toLowerCase(), B: g[1].L, b: g[1].L.toLowerCase() };
    // แทนทีละตัวอักษร (ถ้าแทนทีละรอบ ตัว B ของยีนที่ 1 จะถูกแทนซ้ำเป็นยีนที่ 2)
    return s.split('').map(function (c) { return map[c]; }).join('');
  }
  function homo(s) { return s[0] === s[1] || s[2] === s[3]; }
  function canon(s) { return sortPair(s[0], s[1]) + sortPair(s[2], s[3]); }
  function gcd(a, b) { return b ? gcd(b, a % b) : a; }
  function frac(n, d) { if (n === d) return '1'; var k = gcd(n, d); return (n / k) + '/' + (d / k); }
  function uniq(a) { var o = []; a.forEach(function (x) { if (o.indexOf(x) < 0) o.push(x); }); return o; }
  function sameMultiset(a, b) { return Array.isArray(a) && a.length === b.length && a.slice().sort().join() === b.slice().sort().join(); }

  function generateRound(rng) {
    rng = rng || mulberry(Date.now() & 0x7fffffff);
    var out;
    do {
      out = [0, 1, 2].map(function () {
        var trait = Math.floor(rng() * TRAITS.length), c = pick(rng, CROSSES);
        if (rng() < 0.5) c = [c[1], c[0]];
        return { trait: trait, p1: mapCross(c[0], trait), p2: mapCross(c[1], trait), order: shuffle(rng, [0, 1, 2, 3]) };
      });
    } while (!out.some(function (p) { return homo(p.p1) || homo(p.p2); }));
    return out;
  }

  function child(c, r) { return sortPair(c[0], r[0]) + sortPair(c[1], r[1]); }
  function gametes(s) {
    var a = uniq([s[0], s[1]].map(function (x) { return x; }).sort(function (x, y) { return isUp(x) === isUp(y) ? 0 : isUp(x) ? -1 : 1; }));
    var b = uniq([s[2], s[3]].sort(function (x, y) { return isUp(x) === isUp(y) ? 0 : isUp(x) ? -1 : 1; }));
    var o = []; a.forEach(function (x) { b.forEach(function (y) { o.push(x + y); }); }); return o;
  }
  function phenoKey(g) { return (isUp(g[0]) ? 'D' : 'r') + (isUp(g[2]) ? 'D' : 'r'); }

  function phenoWords(p, s) { var g = TRAITS[p.trait].g; return [isUp(s[0]) || isUp(s[1]) ? g[0].d : g[0].r, isUp(s[2]) || isUp(s[3]) ? g[1].d : g[1].r]; }
  function labels(p) {
    var g = TRAITS[p.trait].g;
    return { rows: [g[0].d, g[0].r, g[1].d, g[1].r], pheno: { DD: g[0].d + ' ' + g[1].d, Dr: g[0].d + ' ' + g[1].r, rD: g[0].r + ' ' + g[1].d, rr: g[0].r + ' ' + g[1].r }, org: TRAITS[p.trait].org, traits: [g[0].trait, g[1].trait] };
  }
  function problemText(p) {
    var t = TRAITS[p.trait], g = t.g, L = letters(p);
    function desc(s) {
      var h1 = s[0] !== s[1], h2 = s[2] !== s[3];
      var tail = !h1 && !h2 ? 'พันธุ์แท้' : h1 && h2 ? 'ที่เป็นเฮเทอโรไซกัสทั้งสองลักษณะ' : 'ที่เป็นเฮเทอโรไซกัสเฉพาะ' + (h1 ? g[0].trait : g[1].trait);
      return t.org + phenoWords(p, s).join('') + tail;
    }
    return t.org + ' ลักษณะ' + g[0].d + ' (' + L[0] + ') เด่นกว่า' + g[0].r + ' (' + L[1] + ') และ' + g[1].d + ' (' + L[2] + ') เด่นกว่า' + g[1].r + ' (' + L[3] + ') นำ' + desc(p.p1) + ' ผสมกับ' + desc(p.p2);
  }

  function expected(p) {
    var L = letters(p), p1 = canon(p.p1), p2 = canon(p.p2);
    var g1 = gametes(p1), g2 = gametes(p2), total = g1.length * g2.length, gc = {}, pc = {};
    g2.forEach(function (r) { g1.forEach(function (c) { var k = child(c, r); gc[k] = (gc[k] || 0) + 1; var q = phenoKey(k); pc[q] = (pc[q] || 0) + 1; }); });
    var geno = {}, pheno = {};
    Object.keys(gc).forEach(function (k) { geno[k] = frac(gc[k], total); });
    PHENO_KEYS.forEach(function (k) { if (pc[k]) pheno[k] = frac(pc[k], total); });
    return {
      alleles: [{ allele: L[0], dom: true }, { allele: L[1], dom: false }, { allele: L[2], dom: true }, { allele: L[3], dom: false }],
      p1: p1, p2: p2, gam: { p1: g1, p2: g2 }, count: { p1: g1.length, p2: g2.length }, geno: geno, pheno: pheno
    };
  }

  function parseFrac(s) {
    var m = /^\s*(\d+)\s*(?:\/\s*(\d+)\s*)?$/.exec(String(s == null ? '' : s));
    if (!m) return null;
    var n = +m[1], d = m[2] === undefined ? 1 : +m[2];
    return d > 0 ? n / d : null;
  }
  function sameFracMap(ans, exp) {
    if (!ans || typeof ans !== 'object') return false;
    var ka = Object.keys(ans).sort(), ke = Object.keys(exp).sort();
    if (ka.join() !== ke.join()) return false;
    return ke.every(function (k) { var v = parseFrac(ans[k]); return v !== null && Math.abs(v - parseFrac(exp[k])) < 1e-9; });
  }
  // แผนผังแตกแขนง: ช่องที่เว้นว่าง (null) ไม่นับ — ยีนพันธุ์แท้ใช้กิ่งเดียวพอ, เติมซ้ำก็ไม่ผิด
  // ถูกเมื่อกิ่งแรกครบทุกแอลลีลของยีนที่ 1 และทุกกิ่งที่ใช้ แตกกิ่งที่สองครบทุกแอลลีลของยีนที่ 2
  function filled(a) { return Array.isArray(a) ? a.filter(function (x) { return x != null && x !== ''; }) : null; }
  function sameSet(a, b) { return a !== null && a.length > 0 && a.every(function (x) { return b.indexOf(x) >= 0; }) && b.every(function (x) { return a.indexOf(x) >= 0; }); }
  function treeOk(t, s) {
    if (!t || !Array.isArray(t.l1) || t.l1.length !== 2 || !Array.isArray(t.l2) || t.l2.length !== 2) return false;
    if (!sameSet(filled(t.l1), uniq([s[0], s[1]]))) return false;
    var u2 = uniq([s[2], s[3]]);
    return t.l1.every(function (v, i) {
      if (v == null || v === '') return filled(t.l2[i]) !== null && filled(t.l2[i]).length === 0;
      return sameSet(filled(t.l2[i]), u2);
    });
  }

  function gradeStep(step, p, a) {
    try {
      var e = expected(p);
      switch (step) {
        case 1: return Array.isArray(a) && a.length === 4 && e.alleles.every(function (x, i) { return a[i] && a[i].allele === x.allele && a[i].dom === x.dom; });
        case 2: return typeof a.p1 === 'string' && typeof a.p2 === 'string' && a.p1.length === 4 && a.p2.length === 4 && canon(a.p1) === e.p1 && canon(a.p2) === e.p2;
        case 3: return treeOk(a.p1, e.p1) && treeOk(a.p2, e.p2);
        case 4: return a.p1 === e.count.p1 && a.p2 === e.count.p2;
        case 5:
          return sameMultiset(a.cols, e.gam.p1) && sameMultiset(a.rows, e.gam.p2) && Array.isArray(a.cells) && a.cells.length === a.rows.length &&
            a.rows.every(function (r, i) { return Array.isArray(a.cells[i]) && a.cells[i].length === a.cols.length && a.cols.every(function (c, j) { return typeof a.cells[i][j] === 'string' && canon(a.cells[i][j]) === child(c, r); }); });
        case 6: return sameFracMap(a.geno, e.geno) && sameFracMap(a.pheno, e.pheno);
      }
      return false;
    } catch (err) { return false; }
  }

  function gradeAttempt(problems, first) {
    var raw = 0;
    (problems || []).forEach(function (p, i) {
      for (var s = 1; s <= 6; s++) {
        var a = first && first[i] ? first[i][s - 1] : null;
        if (a != null && gradeStep(s, p, a)) raw++;
      }
    });
    return raw;
  }

  function bestScore(old, raw, full) {
    var score = Math.round(raw / 18 * full * 100) / 100;
    if (old !== null && old !== undefined && old !== '' && Number(old) >= score) return { score: Number(old), improved: false };
    return { score: score, improved: true };
  }

  return { TRAITS: TRAITS, CROSSES: CROSSES, PHENO_KEYS: PHENO_KEYS, generateRound: generateRound, problemText: problemText, labels: labels,
           expected: expected, child: child, canon: canon, gametes: gametes, gradeStep: gradeStep, gradeAttempt: gradeAttempt,
           parseFrac: parseFrac, bestScore: bestScore };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = PracticeCore;
