/* ===== Monohybrid diagnostic core =====
 * Items, misconception catalogue and grading shared by the page (diagnostic/index.html) and Apps Script (DiagCore.gs).
 * Keep the two copies byte-identical. No DOM, no module syntax. */
var DiagCore = (function () {
const VERSION = 1, MAX = 12;
const SKILLS = ['อ่านโจทย์และกำหนดแอลลีล', 'จีโนไทป์และฟีโนไทป์', 'การสร้างเซลล์สืบพันธุ์', 'การผสมและคำนวณอัตราส่วน'];
const SKILL_TIP = [
  'ฝึกอ่านโจทย์หาคำว่า "เด่นกว่า/เด่นเหนือ" แล้วกำหนดตัวพิมพ์ใหญ่ให้ลักษณะเด่น ตัวพิมพ์เล็กให้ลักษณะด้อย (ตัวอักษรเดียวกัน) · พันธุ์แท้ = ตัวเหมือนกัน พันธุ์ทาง = ตัวต่างกัน',
  'ทำตาราง 3 แถว AA / Aa / aa แล้วเขียนชื่อเรียก (เด่นพันธุ์แท้, พันธุ์ทาง, ด้อยพันธุ์แท้) และลักษณะที่แสดงออกให้ครบ · Aa แสดงลักษณะเด่นเต็มที่ ไม่ใช่ครึ่ง ๆ',
  'ใช้กระดาษตัดเป็นแอลลีล 2 ชิ้นแทนโครโมโซมคู่เหมือน แล้วแยกออกจากกันเหมือนไมโอซิส: เซลล์สืบพันธุ์ 1 เซลล์ได้แอลลีลเพียง 1 ตัว · Aa สร้างได้ 2 แบบ คือ A และ a',
  'ฝึกตามลำดับ: แอลลีล → จีโนไทป์พ่อแม่ → แยกเซลล์สืบพันธุ์ → ตารางพันเนตต์ → สรุปอัตราส่วน · ฝึกโจทย์ที่ต้องย้อนหาจีโนไทป์พ่อแม่จากลูก'];
const LEVELS = {
  good: ['เข้าใจดี', 'l-good', 'อธิบายและประยุกต์ใช้ได้'],
  mid: ['กำลังพัฒนา', 'l-mid', 'เข้าใจบางขั้นตอน แต่ยังมีข้อผิดพลาด'],
  low: ['ต้องเสริมพื้นฐาน', 'l-low', 'ยังไม่เข้าใจแนวคิดสำคัญบางเรื่อง'],
  help: ['ต้องได้รับการช่วยเหลือเฉพาะจุด', 'l-help', 'ยังเริ่มต้นแก้โจทย์ด้วยตนเองไม่ได้']
};
const MIS = {
  'dom-rec-swap': ['สลับแอลลีลเด่นกับด้อย', 'อ่านโจทย์แล้วกำหนดตัวพิมพ์ใหญ่/เล็กกลับกัน', 'ฝึกขีดเส้นใต้คำว่า "เด่นกว่า" แล้วเขียนตัวพิมพ์ใหญ่กำกับลักษณะนั้นทันที'],
  'allele-vs-genotype': ['สับสนแอลลีลกับจีโนไทป์', 'คิดว่าแอลลีลคือคู่ตัวอักษร (เช่น RR) แทนที่จะเป็นตัวเดียว', 'ย้ำว่า แอลลีล = 1 ตัวอักษร, จีโนไทป์ = 2 ตัวอักษร (แอลลีล 1 คู่)'],
  'allele-vs-phenotype': ['สับสนแอลลีลกับฟีโนไทป์', 'ตอบชื่อลักษณะแทนสัญลักษณ์แอลลีล', 'แยกให้เห็น 3 ระดับ: แอลลีล (R) → จีโนไทป์ (Rr) → ฟีโนไทป์ (เมล็ดกลม)'],
  'symbol-convention': ['ใช้ตัวอักษรต่างกันแทนยีนเดียวกัน', 'ไม่รู้ว่าแอลลีลคู่หนึ่งต้องใช้ตัวอักษรเดียวกัน ต่างกันแค่พิมพ์ใหญ่/เล็ก', 'ให้เหตุผลว่าทำไมใช้ V กับ v ไม่ใช้ N กับ S'],
  'hetero-meaning': ['ไม่รู้ความหมายของ "พันธุ์ทาง"', 'คิดว่าพันธุ์ทางเป็นตัวเหมือนกัน', 'จับคู่คำ: พันธุ์แท้ = homozygous (เหมือนกัน), พันธุ์ทาง = heterozygous (ต่างกัน)'],
  'zygosity-terms': ['สับสนชื่อเรียกจีโนไทป์', 'สลับเด่นพันธุ์แท้ / พันธุ์ทาง / ด้อยพันธุ์แท้ (homozygous / heterozygous)', 'จำคู่คำ: พันธุ์แท้ = homo (ตัวเหมือนกัน AA, aa) · พันธุ์ทาง = hetero (ตัวต่างกัน Aa)'],
  'blending': ['คิดว่าลักษณะผสมกันแบบกึ่งกลาง', 'เชื่อว่า Aa แสดงลักษณะครึ่ง ๆ หรือแอลลีลหลอมรวมกัน', 'เปรียบเทียบกับการทดลองของเมนเดล: ลูก F1 เมล็ดกลมทุกต้น ไม่ใช่กลมครึ่งหนึ่ง'],
  'geno-pheno': ['สับสนจีโนไทป์กับฟีโนไทป์', 'ใช้อัตราส่วน/คำตอบของจีโนไทป์แทนฟีโนไทป์ หรือกลับกัน', 'ให้เขียนแยก 2 บรรทัดเสมอ: จีโนไทป์ = …, ฟีโนไทป์ = …'],
  'dominant-homozygous': ['คิดว่าลักษณะเด่นต้องเป็นพันธุ์แท้', 'ไม่รู้ว่าลักษณะเด่นเป็นได้ทั้ง AA และ Aa', 'ถามกลับ: ต้นดอกม่วงมีจีโนไทป์ได้กี่แบบ?'],
  'gamete-two-alleles': ['คิดว่าเซลล์สืบพันธุ์มีแอลลีล 2 ตัว', 'ไม่เข้าใจกฎการแยก จึงคิดว่าลูกได้แอลลีล 2 ตัวจากพ่อหรือแม่ฝ่ายเดียว', 'ใช้แบบจำลองไมโอซิส: โครโมโซมคู่เหมือนแยกไปคนละเซลล์'],
  'hetero-one-gamete': ['คิดว่า Aa สร้างเซลล์สืบพันธุ์ได้ชนิดเดียว', 'ไม่เห็นว่า Aa แยกได้ทั้ง A และ a', 'ให้แตกกิ่ง Aa → A, a ทุกครั้งก่อนผสม'],
  'recessive-lost': ['คิดว่าแอลลีลด้อยหายไป', 'เชื่อว่าแอลลีลด้อยไม่ถูกถ่ายทอดหรือถูกทำลาย', 'ชี้ให้เห็นว่าลักษณะด้อยกลับมาปรากฏใน F2 ได้'],
  'why-gametes': ['ไม่เข้าใจว่าทำไมต้องแยกเซลล์สืบพันธุ์ก่อน', 'ผสมจีโนไทป์พ่อแม่ตรง ๆ หรือเรียงขั้นตอนผิด', 'อธิบายว่าลูกเกิดจากเซลล์สืบพันธุ์ 2 เซลล์มาปฏิสนธิกัน ไม่ใช่พ่อแม่ทั้งตัว'],
  'punnett-combine': ['จับคู่ในตารางพันเนตต์ไม่ถูก', 'เติมช่องในตารางโดยไม่ได้รวมแอลลีลจากแถวและคอลัมน์', 'ให้เติมทีละช่อง: แอลลีลหัวแถว + แอลลีลหัวคอลัมน์'],
  'prob-count': ['นับโอกาสจากตารางผิด', 'นับช่องผิด หรือใช้ตัวส่วนไม่ใช่จำนวนช่องทั้งหมด', 'ให้วงช่องที่ถามแล้วเขียน "จำนวนช่อง ÷ 4"'],
  'procedure': ['ลำดับขั้นการแก้โจทย์ไม่ชัด', 'ยังไม่มีแผนขั้นตอนในการเริ่มแก้โจทย์', 'ให้บัตรขั้นตอน 5 ขั้นติดไว้ แล้วทำตามทุกโจทย์'],
  'cross-template': ['ใช้รูปแบบ Aa × Aa กับทุกโจทย์', 'จำคำตอบ 3:1 หรือ ¼ ไว้ แล้วตอบโดยไม่ดูจีโนไทป์พ่อแม่จริง', 'ให้โจทย์ที่พ่อแม่ไม่ใช่ Aa × Aa มากขึ้น เช่น Aa × aa'],
  'observed-vs-expected': ['สับสนผลที่เกิดจริงกับโอกาสทางทฤษฎี', 'ใช้จำนวนลูกที่นับได้มาเป็นโอกาส', 'อธิบายว่าโอกาสมาจากการผสมของเซลล์สืบพันธุ์ จำนวนลูกจริงคลาดเคลื่อนได้'],
  'ignore-evidence': ['ไม่ใช้ข้อมูลของลูกย้อนหาพ่อแม่', 'ไม่สังเกตว่ามีลูกลักษณะด้อย พ่อแม่จึงต้องมีแอลลีลด้อย', 'ฝึกถาม: ลูกที่เป็น ll ได้ l มาจากใคร?']
};

/* ---------- items: 4 skills × 3 (role: p = procedure, c = concept) ---------- */
const I = [
  { id: 1, s: 0, role: 'p', fmt: 'เลือกตอบ', stem: 'ถั่วลันเตาเมล็ดกลม (<b>R</b>) เป็นลักษณะเด่นเหนือเมล็ดย่น (<b>r</b>)', parts: [
    { t: 'mc', q: 'แอลลีลใดทำให้เกิดลักษณะเด่น', o: [['R', '', 1], ['r', 'dom-rec-swap'], ['RR', 'allele-vs-genotype'], ['เมล็ดกลม', 'allele-vs-phenotype']] },
    { t: 'mc', q: 'แอลลีลใดทำให้เกิดลักษณะด้อย', o: [['R', 'dom-rec-swap'], ['r', '', 1], ['rr', 'allele-vs-genotype'], ['เมล็ดย่น', 'allele-vs-phenotype']] }] },
  { id: 2, s: 0, role: 'p', fmt: 'เติมคำตอบ', stem: 'ถั่วลันเตาเมล็ดกลม (<b>R</b>) เด่นเหนือเมล็ดย่น (<b>r</b>) นำ<b>ถั่วเมล็ดกลมพันธุ์ทาง</b>มาศึกษา', parts: [
    { t: 'build', q: 'แตะแอลลีลเพื่อสร้างจีโนไทป์ของถั่วเมล็ดกลมพันธุ์ทาง', tiles: ['R', 'r'], a: 'Rr', tags: { RR: 'hetero-meaning', rr: 'dom-rec-swap' } }] },
  { id: 3, s: 0, role: 'c', fmt: 'วิเคราะห์สถานการณ์', stem: 'แมลงหวี่ลักษณะ<b>ปีกปกติเด่นกว่าปีกสั้น</b> นักเรียน 4 คนกำหนดสัญลักษณ์แทนแอลลีลดังนี้', parts: [
    { t: 'mc', q: 'การกำหนดสัญลักษณ์ของใครถูกต้อง', o: [['V แทนปีกปกติ, v แทนปีกสั้น', '', 1], ['V แทนปีกสั้น, v แทนปีกปกติ', 'dom-rec-swap'], ['N แทนปีกปกติ, S แทนปีกสั้น', 'symbol-convention'], ['VV แทนแอลลีลปีกปกติ, vv แทนแอลลีลปีกสั้น', 'allele-vs-genotype']] }] },
  { id: 4, s: 1, role: 'p', fmt: 'จับคู่', stem: 'กำหนดให้ <b>A</b> เป็นแอลลีลเด่น และ <b>a</b> เป็นแอลลีลด้อย', parts: [
    { t: 'match', q: 'จับคู่จีโนไทป์กับชื่อเรียก', rows: ['AA', 'Aa', 'aa'], o: ['เด่นพันธุ์แท้ (Homozygous dominant)', 'พันธุ์ทาง (Heterozygous)', 'ด้อยพันธุ์แท้ (Homozygous recessive)'], a: [0, 1, 2], wrong: 'zygosity-terms' }] },
  { id: 5, s: 1, role: 'p', fmt: 'จับคู่', stem: 'ดอกถั่ว: <b>A</b> ดอกสีม่วง เด่นกว่า <b>a</b> ดอกสีขาว', parts: [
    { t: 'match', q: 'จับคู่จีโนไทป์กับฟีโนไทป์ (สีดอก)', rows: ['AA', 'Aa', 'aa'], o: ['ดอกสีม่วง', 'ดอกสีม่วงอ่อน', 'ดอกสีขาว'], a: [0, 0, 2], otag: ['geno-pheno', 'blending', 'geno-pheno'] }] },
  { id: 6, s: 1, role: 'c', fmt: 'วิเคราะห์สถานการณ์', stem: 'ต้นถั่ว 2 ต้นมี<b>ดอกสีม่วงเหมือนกัน</b> (A ม่วง เด่นกว่า a ขาว)', parts: [
    { t: 'mc', q: 'ข้อสรุปใดถูกต้องที่สุด', o: [['อาจมีจีโนไทป์ต่างกัน คือ AA หรือ Aa', '', 1], ['ต้องมีจีโนไทป์เหมือนกัน เพราะสีเหมือนกัน', 'geno-pheno'], ['ทั้งสองต้นต้องเป็น AA เท่านั้น', 'dominant-homozygous'], ['ต้นที่มีแอลลีล A มากกว่าจะมีสีม่วงเข้มกว่า', 'blending']] }] },
  { id: 7, s: 2, role: 'p', fmt: 'เลือกได้หลายข้อ', stem: 'สิ่งมีชีวิตที่มีจีโนไทป์ <b>Aa</b>', parts: [
    { t: 'multi', q: 'สร้างเซลล์สืบพันธุ์แบบใดได้บ้าง (เลือกทุกข้อที่ถูก)', tiles: ['A', 'a', 'Aa', 'AA', 'aa'], a: ['A', 'a'] }] },
  { id: 8, s: 2, role: 'p', fmt: 'จับคู่', stem: 'พิจารณาจีโนไทป์ต่อไปนี้', parts: [
    { t: 'match', q: 'จีโนไทป์แต่ละแบบสร้างเซลล์สืบพันธุ์แบบใด', rows: ['AA', 'Aa', 'aa'], o: ['A อย่างเดียว', 'a อย่างเดียว', 'A และ a', 'Aa (2 แอลลีลในเซลล์เดียว)'], a: [0, 2, 1], otag: [null, null, null, 'gamete-two-alleles'], rowtag: [null, 'hetero-one-gamete', null] }] },
  { id: 9, s: 2, role: 'c', fmt: 'วิเคราะห์สถานการณ์', stem: 'นักเรียนคนหนึ่งถามว่า "ทำไมเซลล์สืบพันธุ์จึงมีแอลลีลของยีนนี้เพียง 1 ตัว ทั้งที่พ่อแม่มี 2 ตัว"', parts: [
    { t: 'mc', q: 'คำอธิบายใดถูกต้อง', o: [['ไมโอซิสแยกโครโมโซมคู่เหมือนออกจากกัน แอลลีลคู่จึงแยกไปคนละเซลล์ (กฎการแยก)', '', 1], ['แอลลีลด้อยถูกทำลายไประหว่างสร้างเซลล์สืบพันธุ์', 'recessive-lost'], ['เซลล์สืบพันธุ์รับได้เฉพาะแอลลีลเด่น', 'recessive-lost'], ['แอลลีลทั้งสองหลอมรวมกันเป็นแอลลีลใหม่ 1 ตัว', 'blending']] }] },
  { id: 10, s: 3, role: 'c', fmt: 'เรียงลำดับ', stem: 'เมื่อได้รับโจทย์การผสมลักษณะเดียว 1 ข้อ', parts: [
    { t: 'order', q: 'แตะเรียงขั้นตอนการแก้โจทย์จากขั้นแรกถึงขั้นสุดท้าย', steps: ['กำหนดสัญลักษณ์แทนแอลลีล', 'เขียนจีโนไทป์ของพ่อและแม่', 'แยกเซลล์สืบพันธุ์ของพ่อและแม่', 'จับคู่เซลล์สืบพันธุ์ในตารางพันเนตต์', 'สรุปอัตราส่วนจีโนไทป์และฟีโนไทป์'] }] },
  { id: 11, s: 3, role: 'p', fmt: 'เติมตาราง + เลือกตอบ', stem: 'ผสม <b>Aa × Aa</b> (A ดอกสีม่วง เด่นกว่า a ดอกสีขาว)', parts: [
    { t: 'cells', q: 'เติมจีโนไทป์ของลูกในตารางพันเนตต์ (แตะช่องเพื่อเปลี่ยน)', cols: ['A', 'a'], rows: ['A', 'a'], a: ['AA', 'Aa', 'Aa', 'aa'] },
    { t: 'mc', q: 'อัตราส่วนจีโนไทป์ของลูก AA : Aa : aa', o: [['1 : 2 : 1', '', 1], ['3 : 1', 'geno-pheno'], ['1 : 1 : 1', 'prob-count'], ['2 : 1 : 1', 'prob-count']] },
    { t: 'mc', q: 'อัตราส่วนฟีโนไทป์ของลูก ม่วง : ขาว', o: [['3 : 1', '', 1], ['1 : 2 : 1', 'geno-pheno'], ['1 : 1', 'hetero-one-gamete'], ['2 : 1', 'prob-count']] },
    { t: 'mc', q: 'โอกาสที่ลูกจะมีดอกสีขาว', o: [['1/4', '', 1], ['1/2', 'prob-count'], ['3/4', 'dom-rec-swap'], ['1/3', 'prob-count']] }] },
  { id: 12, s: 3, role: 'c', fmt: 'วิเคราะห์สถานการณ์', stem: 'แมว: ขนสั้น (<b>L</b>) เด่นกว่าขนยาว (<b>l</b>) แมวขนสั้นตัวหนึ่งผสมกับแมวขนยาว ได้ลูก<b>ขนสั้น 4 ตัว และขนยาว 3 ตัว</b>', parts: [
    { t: 'mc', q: 'แมวขนสั้นตัวพ่อแม่มีจีโนไทป์ใด', o: [['Ll', '', 1], ['LL', 'ignore-evidence'], ['ll', 'geno-pheno']] },
    { t: 'mc', q: 'ถ้าผสมกันอีก ลูกตัวต่อไปมีโอกาสขนยาวเท่าใด', o: [['1/2', '', 1], ['1/4', 'cross-template'], ['3/7', 'observed-vs-expected'], ['0', 'ignore-evidence']] }] }
];
const CONF = [['ทำได้ด้วยตนเอง', 0], ['ทำได้แต่ต้องดูตัวอย่าง', 1], ['ต้องให้ครูบอกขั้นตอน', 2], ['ไม่รู้ว่าจะเริ่มต้นอย่างไร', 3]];
const NQ = I.length + 1;   // + confidence question

/* ---------- grading ---------- */
// only well-formed answers are graded (the server receives answers from the browser)
function validShape_(p, v) {
  const n = x => Number.isInteger(x);
  if (p.t === 'mc') return n(v) && v >= 0 && v < p.o.length;
  if (p.t === 'build') return Array.isArray(v) && v.length <= 2 && v.every(x => p.tiles.indexOf(x) >= 0);
  if (p.t === 'multi') return Array.isArray(v) && v.every(x => p.tiles.indexOf(x) >= 0) && new Set(v).size === v.length;
  if (p.t === 'match') return Array.isArray(v) && v.length === p.rows.length && v.every(x => x === null || (n(x) && x >= 0 && x < p.o.length));
  if (p.t === 'order') return Array.isArray(v) && v.every(x => n(x) && x >= 0 && x < p.steps.length) && new Set(v).size === v.length;
  if (p.t === 'cells') return Array.isArray(v) && v.length === 4 && v.every(x => x === null || ['AA', 'Aa', 'aa'].indexOf(x) >= 0);
  return false;
}
const canon2 = s => s.split('').sort((a, b) => (a === a.toLowerCase()) - (b === b.toLowerCase())).join('');
function partDone(p, v) {
  if (v == null) return false;
  if (p.t === 'mc') return v !== null;
  if (p.t === 'build') return v.length === 2;
  if (p.t === 'multi') return v.length > 0;
  if (p.t === 'match') return v.length === p.rows.length && v.every(x => x !== null && x !== undefined);
  if (p.t === 'order') return v.length === p.steps.length;
  if (p.t === 'cells') return v.length === 4 && v.every(Boolean);
  return false;
}
// returns { score 0..1, tags: [] }
function gradePart(p, v) {
  try { return gradePartRaw_(p, v); } catch (e) { return { score: 0, tags: [], blank: true }; }
}
function gradePartRaw_(p, v) {
  const tags = [];
  if (!validShape_(p, v) || !partDone(p, v)) return { score: 0, tags, blank: true };
  if (p.t === 'mc') { const o = p.o[v]; if (!o[2] && o[1]) tags.push(o[1]); return { score: o[2] ? 1 : 0, tags }; }
  if (p.t === 'build') { const c = canon2(v.join('')); if (c !== p.a && p.tags[c]) tags.push(p.tags[c]); return { score: c === p.a ? 1 : 0, tags }; }
  if (p.t === 'multi') {
    const set = new Set(v), ok = set.size === p.a.length && p.a.every(x => set.has(x));
    if (v.some(x => x.length === 2)) tags.push('gamete-two-alleles');
    if (p.a.filter(x => set.has(x)).length === 1) tags.push('hetero-one-gamete');
    return { score: ok ? 1 : 0, tags };
  }
  if (p.t === 'match') {
    let n = 0;
    v.forEach((x, r) => {
      if (x === p.a[r]) { n++; return; }
      if (p.wrong) tags.push(p.wrong);
      if (p.otag && p.otag[x]) tags.push(p.otag[x]);
      if (p.rowtag && p.rowtag[r] && !(p.otag && p.otag[x])) tags.push(p.rowtag[r]);
    });
    return { score: n / p.rows.length, tags };
  }
  if (p.t === 'order') {
    const ok = v.every((x, i) => x === i);
    if (!ok) tags.push(v.indexOf(2) > v.indexOf(3) ? 'why-gametes' : 'procedure');
    return { score: ok ? 1 : 0, tags };
  }
  if (p.t === 'cells') {
    const ok = v.every((x, i) => x === p.a[i]);
    if (!ok) tags.push('punnett-combine');
    return { score: ok ? 1 : 0, tags };
  }
  return { score: 0, tags };
}
function grade(ans, conf) {
  const itemScore = [], tagSet = new Set(), wrongParts = [];
  I.forEach((it, k) => {
    const a = ans[it.id] || [];
    const g = it.parts.map((p, j) => gradePart(p, a[j]));
    g.forEach((r, j) => { r.tags.forEach(t => tagSet.add(t)); if (r.score < 1) wrongParts.push(it.id + '.' + (j + 1)); });
    itemScore[k] = Math.round(g.reduce((s, r) => s + r.score, 0) / g.length * 100) / 100;
  });
  const skill = [0, 1, 2, 3].map(s => Math.round(I.reduce((sum, it, k) => sum + (it.s === s ? itemScore[k] : 0), 0) * 100) / 100);
  const pct = skill.map(v => Math.round(v / 3 * 100));
  const total = Math.round(itemScore.reduce((a, b) => a + b, 0) * 100) / 100;
  const avg = role => { const xs = I.map((it, k) => it.role === role ? itemScore[k] : null).filter(x => x !== null); return Math.round(xs.reduce((a, b) => a + b, 0) / xs.length * 100); };
  const proc = avg('p'), concept = avg('c'), lowConf = conf >= 2;
  let profile;
  if (lowConf && proc < 50) profile = 'ยังเริ่มต้นแก้โจทย์เองไม่ได้';
  else if (concept >= 70 && proc >= 70) profile = 'เข้าใจหลักการ';
  else if (proc >= 70 && concept < 70) profile = 'จำวิธีทำได้ แต่ยังไม่เข้าใจหลักการ';
  else if (concept >= 70) profile = 'เข้าใจหลักการ แต่ยังพลาดขั้นตอน';
  else profile = 'ยังไม่มั่นคงทั้งวิธีทำและหลักการ';
  let level;
  if (profile === 'ยังเริ่มต้นแก้โจทย์เองไม่ได้' || (lowConf && (pct[2] < 50 || pct[3] < 50))) level = 'help';
  else if (pct.every(p => p >= 80) && itemScore[11] === 1) level = 'good';
  else if (pct.some(p => p < 50)) level = 'low';
  else level = 'mid';
  const root = pct.findIndex(p => p < 67);   // lowest broken rung: the later skills stand on it
  return { itemScore, skill, pct, total, proc, concept, profile, level, root, mis: [...tagSet], wrongParts };
}

// what the server grades: { ans: { itemId: [part answers] }, conf: 0-3 }
function gradeSubmission(sub) {
  sub = sub && typeof sub === 'object' ? sub : {};
  const ans = sub.ans && typeof sub.ans === 'object' && !Array.isArray(sub.ans) ? sub.ans : {};
  const conf = [0, 1, 2, 3].indexOf(sub.conf) >= 0 ? sub.conf : 1;
  const clean = {};
  I.forEach(it => { if (Array.isArray(ans[it.id])) clean[it.id] = ans[it.id].slice(0, it.parts.length); });
  return { ans: clean, conf: conf, g: grade(clean, conf) };
}

return { VERSION: VERSION, MAX: MAX, SKILLS: SKILLS, SKILL_TIP: SKILL_TIP, LEVELS: LEVELS, MIS: MIS, I: I, CONF: CONF, NQ: NQ,
         partDone: partDone, gradePart: gradePart, grade: grade, gradeSubmission: gradeSubmission };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = DiagCore;
