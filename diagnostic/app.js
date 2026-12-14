/* แบบวินิจฉัยการผสมลักษณะเดียว — เชื่อมระบบส่งงาน (startPractice / submitPractice / adminDiagnostic)
   ข้อสอบและการตรวจอยู่ใน core.js (= DiagCore.gs ใน Apps Script) */
{
const D = DiagCore, $ = id => document.getElementById(id);
const { SKILLS, SKILL_TIP, LEVELS, MIS, I, CONF, NQ, partDone, gradePart } = D;
const LV_COLOR = { good: 'var(--good)', mid: 'var(--mid)', low: 'var(--low)', help: 'var(--help)' };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ls = { get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
             set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } }, del(k) { try { localStorage.removeItem(k); } catch (e) { } } };
const raw = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const fmtDate = ts => ts ? new Date(ts).toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short' }) : '-';
const q = new URLSearchParams(location.search);
const S = { room: raw('room'), no: raw('no'), pin: raw('pin'), name: raw('name'), task: q.get('task'), teacherMode: q.get('teacher') === '1',
  view: 'home', attemptId: null, ans: {}, conf: null, qi: 0, filter: 'all' };
const T = { token: (() => { try { return sessionStorage.getItem('adminToken'); } catch (e) { return null; } })(), data: null, which: 'first' };
window.__diag = { S, T };
const DRAFT = () => `diag-draft:${S.task}:${S.room}:${S.no}`;

async function run(action, ...args) {
  let res;
  try { res = await fetch(API_URL, { method: 'POST', body: JSON.stringify({ action, args }) }); }
  catch (e) { throw new Error('เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ ตรวจสอบอินเทอร์เน็ตแล้วลองใหม่'); }
  const out = await res.json().catch(() => null);
  if (!out) throw new Error('เซิร์ฟเวอร์ตอบกลับผิดรูปแบบ');
  if (!out.ok) throw new Error(out.error);
  return out.data;
}
function banner(msg, loginHref) {
  const b = $('banner'); const auth = String(msg).includes('AUTH:');
  b.innerHTML = esc(String(msg).replace('AUTH:', '')) + (auth ? ` · <a href="${loginHref}">เข้าสู่ระบบอีกครั้ง</a>` : '');
  b.classList.remove('hidden');
}
function show(v) { ['home', 'quiz', 'report', 'teacher'].forEach(x => $('v-' + x).classList.toggle('hidden', x !== v)); S.view = v; window.scrollTo({ top: 0 }); }

/* ---------- home ---------- */
function renderHome() {
  show('home');
  $('banner').classList.add('hidden');
  $('who').textContent = `${S.name || ''} · ม.${String(S.room).replace('-', '/')} เลขที่ ${S.no}`;
  const d = ls.get(DRAFT(), null);
  $('draftNote').textContent = d && d.attemptId ? 'มีคำตอบที่ทำค้างไว้ — กดเริ่มเพื่อทำต่อ' : '';
  $('startBtn').disabled = !S.task;
  if (!S.task) banner('ไม่พบรหัสงาน กรุณาเปิดจากหน้าส่งงาน', '../submit/');
}
$('startBtn').onclick = async () => {
  const b = $('startBtn'); b.disabled = true; b.textContent = 'กำลังเตรียม…';
  try {
    const d = ls.get(DRAFT(), null);
    if (d && d.attemptId) Object.assign(S, { attemptId: d.attemptId, ans: d.ans || {}, conf: d.conf ?? null, qi: d.qi || 0 });
    else {
      const r = await run('startPractice', S.room, S.no, S.pin, S.task);
      if (!r.problems || r.problems.version !== D.VERSION) throw new Error('งานนี้ไม่ใช่แบบวินิจฉัย กรุณาเปิดจากหน้าส่งงาน');
      Object.assign(S, { attemptId: r.attemptId, ans: {}, conf: null, qi: 0 });
      saveDraft();
    }
    renderQuiz(); show('quiz');
  } catch (e) { banner(e.message, '../submit/'); }
  finally { b.disabled = false; b.textContent = 'เริ่มทำแบบวินิจฉัย'; }
};

/* ---------- quiz ---------- */
const saveDraft = () => ls.set(DRAFT(), { attemptId: S.attemptId, ans: S.ans, conf: S.conf, qi: S.qi });
const itemDone = it => it.parts.every((p, j) => partDone(p, (S.ans[it.id] || [])[j]));
const doneCount = () => I.filter(itemDone).length + (S.conf !== null ? 1 : 0);
function setAns(id, j, v) { (S.ans[id] = S.ans[id] || [])[j] = v; saveDraft(); renderQuiz(); }
function renderQuiz() {
  const n = doneCount();
  $('qCount').textContent = `ข้อ ${S.qi + 1}/${NQ}`;
  $('qFill').style.width = (n / NQ * 100) + '%';
  $('qDone').textContent = `ตอบแล้ว ${n}/${NQ}`;
  $('jump').innerHTML = Array.from({ length: NQ }, (_, i) => {
    const done = i < I.length ? itemDone(I[i]) : S.conf !== null;
    return `<button type="button" data-j="${i}" class="${done ? 'done' : ''} ${i === S.qi ? 'cur' : ''}" aria-label="ข้อ ${i + 1}${done ? ' ตอบแล้ว' : ''}">${i + 1}</button>`;
  }).join('');
  $('prevBtn').disabled = S.qi === 0;
  $('nextBtn').textContent = S.qi === NQ - 1 ? 'ส่งคำตอบ' : 'ข้อถัดไป →';
  $('qCard').innerHTML = S.qi < I.length ? renderItem(I[S.qi]) : renderConf();
}
function renderConf() {
  return `<span class="qtag">ข้อ ${NQ} · ความมั่นใจ (ไม่คิดคะแนน)</span>
    <p class="stem">หากครูให้โจทย์การผสมพันธุ์มา 1 ข้อ นักเรียนรู้สึกว่าตนเองสามารถเริ่มต้นแก้โจทย์ได้ด้วยตนเองหรือไม่?</p>
    <div class="part"><div class="opts">${CONF.map(([t], i) => `<button type="button" class="opt" data-conf="${i}" aria-pressed="${S.conf === i}">${t}</button>`).join('')}</div></div>`;
}
function renderItem(it) {
  const a = S.ans[it.id] || [];
  let h = `<span class="qtag">ทักษะที่ ${it.s + 1}: ${SKILLS[it.s]} · ${it.fmt}</span><p class="stem">${it.stem}</p>`;
  it.parts.forEach((p, j) => {
    const v = a[j];
    h += `<div class="part"><p>${it.parts.length > 1 ? `${j + 1}) ` : ''}${p.q}</p>`;
    if (p.t === 'mc') h += `<div class="opts">${p.o.map((o, k) => `<button type="button" class="opt" data-a="mc" data-j="${j}" data-k="${k}" aria-pressed="${v === k}">${esc(o[0])}</button>`).join('')}</div>`;
    if (p.t === 'build') {
      const cur = v || [];
      h += `<div class="slots">${[0, 1].map(k => `<button type="button" class="slot" data-a="unslot" data-j="${j}" data-k="${k}" aria-label="ช่องที่ ${k + 1}${cur[k] ? ' ' + cur[k] + ' แตะเพื่อลบ' : ' ว่าง'}">${cur[k] ? esc(cur[k]) : ''}</button>`).join('')}</div>
        <div class="tiles">${p.tiles.map(t => `<button type="button" class="tile" data-a="tile" data-j="${j}" data-t="${t}">${t}</button>`).join('')}</div>`;
    }
    if (p.t === 'multi') { const set = new Set(v || []); h += `<div class="tiles">${p.tiles.map(t => `<button type="button" class="tile" data-a="multi" data-j="${j}" data-t="${t}" aria-pressed="${set.has(t)}">${t}</button>`).join('')}</div>`; }
    if (p.t === 'match') h += `<div class="match">${p.rows.map((r, ri) => `<div class="mrow"><div class="lbl">${esc(r)}</div><div class="opts">${p.o.map((o, k) => `<button type="button" class="opt" data-a="match" data-j="${j}" data-r="${ri}" data-k="${k}" aria-pressed="${(v || [])[ri] === k}">${esc(o)}</button>`).join('')}</div></div>`).join('')}</div>`;
    if (p.t === 'order') {
      const seq = v || [], left = p.steps.map((s, k) => k).filter(k => !seq.includes(k));
      const shuffled = (S.orderMix = S.orderMix || {})[it.id] || (S.orderMix[it.id] = [3, 0, 4, 2, 1]);
      h += `<div class="seq">${seq.map((k, i) => `<div><i>${i + 1}.</i>${esc(p.steps[k])}</div>`).join('') || '<span class="muted">ยังไม่ได้เลือก — แตะขั้นตอนด้านล่างตามลำดับ</span>'}</div>
        <div class="opts">${shuffled.filter(k => left.includes(k)).map(k => `<button type="button" class="opt" data-a="order" data-j="${j}" data-k="${k}">${esc(p.steps[k])}</button>`).join('')}</div>
        ${seq.length ? `<div class="row" style="margin-top:8px"><button type="button" class="btn ghost" data-a="orderClear" data-j="${j}">เริ่มเรียงใหม่</button></div>` : ''}`;
    }
    if (p.t === 'cells') {
      const cur = v || [null, null, null, null];
      h += `<div class="pun"><div></div>${p.cols.map(c => `<div class="h">${c}</div>`).join('')}`;
      p.rows.forEach((r, ri) => { h += `<div class="h">${r}</div>`; p.cols.forEach((c, ci) => { const k = ri * 2 + ci; h += `<button type="button" class="${cur[k] ? 'set' : ''}" data-a="cell" data-j="${j}" data-k="${k}" aria-label="แถว ${r} คอลัมน์ ${c}: ${cur[k] || 'ว่าง'}">${cur[k] || '?'}</button>`; }); });
      h += `</div><p class="muted" style="font-size:.85rem;margin:6px 0 0">หัวคอลัมน์ = เซลล์สืบพันธุ์ของพ่อ · หัวแถว = เซลล์สืบพันธุ์ของแม่</p>`;
    }
    h += '</div>';
  });
  return h;
}
$('qCard').addEventListener('click', ev => {
  const b = ev.target.closest('button'); if (!b) return;
  if (b.dataset.conf !== undefined) { S.conf = +b.dataset.conf; saveDraft(); renderQuiz(); return; }
  const it = I[S.qi], j = +b.dataset.j, p = it.parts[j], v = (S.ans[it.id] || [])[j];
  switch (b.dataset.a) {
    case 'mc': return setAns(it.id, j, +b.dataset.k);
    case 'tile': { const cur = (v || []).slice(); if (cur.length < 2) cur.push(b.dataset.t); return setAns(it.id, j, cur); }
    case 'unslot': { const cur = (v || []).slice(); cur.splice(+b.dataset.k, 1); return setAns(it.id, j, cur); }
    case 'multi': { const set = new Set(v || []); set.has(b.dataset.t) ? set.delete(b.dataset.t) : set.add(b.dataset.t); return setAns(it.id, j, p.tiles.filter(t => set.has(t))); }
    case 'match': { const cur = (v || Array(p.rows.length).fill(null)).slice(); cur[+b.dataset.r] = +b.dataset.k; return setAns(it.id, j, cur); }
    case 'order': return setAns(it.id, j, [...(v || []), +b.dataset.k]);
    case 'orderClear': return setAns(it.id, j, []);
    case 'cell': { const cycle = [null, 'AA', 'Aa', 'aa'], cur = (v || [null, null, null, null]).slice(), k = +b.dataset.k; cur[k] = cycle[(cycle.indexOf(cur[k]) + 1) % 4]; return setAns(it.id, j, cur); }
  }
});
$('jump').addEventListener('click', ev => { const b = ev.target.closest('[data-j]'); if (b) { S.qi = +b.dataset.j; saveDraft(); renderQuiz(); } });
$('prevBtn').onclick = () => { if (S.qi > 0) { S.qi--; saveDraft(); renderQuiz(); window.scrollTo({ top: 0 }); } };
$('nextBtn').onclick = () => { if (S.qi < NQ - 1) { S.qi++; saveDraft(); renderQuiz(); window.scrollTo({ top: 0 }); } else askSubmit(); };
$('submitEarly').onclick = askSubmit;

let dlgOk = null;
function dialog(title, text, ok, okLabel = 'ยืนยัน') { $('dlgT').textContent = title; $('dlgP').textContent = text; $('dlgOk').textContent = okLabel; dlgOk = ok; $('dlg').classList.remove('hidden'); $('dlgOk').focus(); }
$('dlgOk').onclick = () => { $('dlg').classList.add('hidden'); if (dlgOk) dlgOk(); };
$('dlgNo').onclick = () => $('dlg').classList.add('hidden');
document.addEventListener('keydown', ev => { if (ev.key === 'Escape') $('dlg').classList.add('hidden'); });
function askSubmit() {
  if (S.conf === null) { S.qi = NQ - 1; renderQuiz(); return dialog('ยังไม่ได้ตอบข้อความมั่นใจ', 'กรุณาตอบข้อสุดท้าย (ไม่คิดคะแนน) ก่อนส่ง เพื่อให้วิเคราะห์ผลได้ครบ', null, 'ตกลง'); }
  const left = I.filter(it => !itemDone(it)).length;
  dialog('ส่งคำตอบ?', left ? `ยังมีอีก ${left} ข้อที่ยังตอบไม่ครบ ข้อที่ไม่ได้ตอบจะนับเป็น 0 ส่งเลยหรือไม่?` : 'ตอบครบทุกข้อแล้ว เมื่อส่งแล้วจะแก้ไขไม่ได้', submit, 'ส่งคำตอบ');
}
async function submit() {
  const me = { name: S.name, room: String(S.room).replace('-', '/'), no: S.no, ts: Date.now(), attempts: 1, attemptNo: 1 };
  $('v-report').innerHTML = '<div class="card muted">กำลังส่งคำตอบและวิเคราะห์ผล…</div>'; show('report');
  try {
    const d = await run('submitPractice', S.room, S.no, S.pin, S.attemptId, { ans: S.ans, conf: S.conf });
    ls.del(DRAFT());
    const line = `<div class="card" style="background:var(--good-soft);border-color:transparent"><b>ส่งคำตอบแล้ว</b> · คะแนนที่บันทึก (ดีที่สุด) ${esc(d.best)} / ${esc(d.full)}${d.improved ? '' : ' · ครั้งนี้ไม่ได้มากกว่าครั้งก่อน'}</div>`;
    renderReport(Object.assign(me, { ans: d.detail.ans, conf: d.detail.conf, g: d.detail.g }), false, line);
  } catch (e) {
    const local = D.gradeSubmission({ ans: S.ans, conf: S.conf });
    const auth = String(e.message).includes('AUTH:');
    const line = `<div class="card mis" style="margin-top:14px"><b>บันทึกผลไม่สำเร็จ:</b> ${esc(String(e.message).replace('AUTH:', ''))}${auth ? ' · <a href="../submit/">เข้าสู่ระบบอีกครั้ง</a>' : ''}<br>คำตอบยังเก็บไว้ในเครื่องนี้ <button type="button" class="btn" id="retrySubmit" style="margin-top:8px">ส่งอีกครั้ง</button></div>`;
    renderReport(Object.assign(me, local), false, line);
    $('retrySubmit').onclick = submit;
  }
}

/* ---------- report ---------- */
function bars(pct, root) {
  return `<div class="bars">${pct.map((p, s) => { const lv = p >= 80 ? 'good' : p >= 50 ? 'mid' : 'low';
    return `<div class="bar ${s === root ? 'root' : ''}"><span class="n">${s + 1}. ${SKILLS[s]}</span><div class="t" role="img" aria-label="${p}%"><span style="width:${Math.max(p, 3)}%;background:${LV_COLOR[lv]}"></span></div><span class="v">${p}%</span></div>`; }).join('')}</div>`;
}
function renderReport(r, forTeacher, saveLine) {
  const g = r.g, L = LEVELS[g.level];
  const strong = g.pct.map((p, s) => p >= 80 ? s : -1).filter(s => s >= 0), weak = g.pct.map((p, s) => p < 67 ? s : -1).filter(s => s >= 0);
  const box = $('v-report');
  box.innerHTML = `
    <div class="card">
      <div class="rhead"><div><p class="muted" style="margin:0">${esc(r.name)} · ${esc(r.room)} เลขที่ ${esc(r.no)} · ${esc(fmtDate(r.ts))}${r.attempts > 1 ? ` · ครั้งที่ ${r.attemptNo} จาก ${r.attempts}` : ''}</p>
        <h2 style="margin-top:6px">ผลวินิจฉัย: <span class="badge ${L[1]}">${L[0]}</span></h2><p class="muted" style="margin:0">${L[2]}</p></div>
        <div style="text-align:right"><div class="big">${g.total}<span style="font-size:.45em;color:var(--muted)"> / 12</span></div><span class="muted">คะแนนรวม</span></div></div>
      <h3 style="margin-top:18px">ระดับความเข้าใจแต่ละทักษะ (เรียงจากพื้นฐานขึ้นไป)</h3>${bars(g.pct, g.root)}
      <p style="margin:14px 0 0"><b>รูปแบบการเรียนรู้:</b> ${esc(g.profile)} <span class="muted">(ข้อหลักการ ${g.concept}% · ข้อวิธีทำ ${g.proc}% · ความมั่นใจ: ${CONF[r.conf][0]})</span></p>
      ${g.root >= 0 ? `<p style="margin:6px 0 0"><b>ควรเริ่มแก้ที่:</b> ทักษะที่ ${g.root + 1} ${SKILLS[g.root]} เพราะทักษะถัดไปต้องใช้ทักษะนี้เป็นฐาน</p>` : ''}
    </div>
    <div class="cols">
      <div class="box" style="background:var(--good-soft)"><b>จุดแข็ง</b><ul>${strong.length ? strong.map(s => `<li>${SKILLS[s]}</li>`).join('') : '<li>ยังไม่มีทักษะที่ได้ 80% ขึ้นไป</li>'}</ul></div>
      <div class="box" style="background:var(--low-soft)"><b>จุดที่ควรพัฒนา</b><ul>${weak.length ? weak.map(s => `<li>${SKILLS[s]}</li>`).join('') : '<li>ไม่มีทักษะที่ต่ำกว่า 67%</li>'}</ul></div>
    </div>
    <div class="card"><h3>ความเข้าใจผิดที่พบจากคำตอบ</h3>${g.mis.length ? g.mis.map(m => `<div class="mis"><b>${MIS[m][0]}</b><br><span class="muted">${MIS[m][1]}</span><br>👉 ${MIS[m][2]}</div>`).join('') : '<p class="muted">ไม่พบรูปแบบความเข้าใจผิดที่ชัดเจน</p>'}</div>
    <div class="card"><h3>ข้อเสนอแนะในการฝึกเพิ่มเติม</h3><ul>${(weak.length ? weak : [3]).map(s => `<li><b>${SKILLS[s]}:</b> ${SKILL_TIP[s]}</li>`).join('')}</ul>
      <h3 style="margin-top:14px">ผลรายข้อ</h3><div class="items">${g.itemScore.map((v, k) => `<span class="${v === 1 ? 'l-good' : v > 0 ? 'l-mid' : 'l-low'}" title="ข้อ ${k + 1}: ${Math.round(v * 100)}%">${k + 1} ${v === 1 ? '✓' : v > 0 ? '½' : '✗'}</span>`).join('')}</div>
      <div class="row" style="margin-top:16px">${forTeacher ? '<button type="button" class="btn ghost" id="backT">← กลับ Dashboard ครู</button>' : '<a class="btn" href="../submit/">กลับหน้างาน</a><button type="button" class="btn ghost" id="again">ทำอีกครั้ง</button>'}</div></div>`;
  box.insertAdjacentHTML('afterbegin', saveLine || '');
  const bt = $('backT'), ag = $('again');
  if (bt) bt.onclick = () => renderTeacher(); if (ag) ag.onclick = () => { renderHome(); };
  show('report');
}


/* ---------- teacher (adminDiagnostic) ---------- */
async function loadTeacher() {
  show('teacher');
  const v = $('v-teacher');
  if (!T.token) { v.innerHTML = '<div class="card"><h2>Dashboard ครู</h2><p>กรุณาเข้าสู่ระบบที่หน้าครูก่อน แล้วเปิดลิงก์นี้อีกครั้ง</p><a class="btn" href="../teacher/">ไปหน้าครู</a></div>'; return; }
  if (!S.task) { v.innerHTML = '<div class="card"><h2>Dashboard ครู</h2><p>ไม่พบรหัสงาน กรุณาเปิดจากหน้าครู</p></div>'; return; }
  v.innerHTML = '<div class="card muted">กำลังโหลดผลวินิจฉัย…</div>';
  try { T.data = await run('adminDiagnostic', T.token, S.task); renderTeacher(); }
  catch (e) { const auth = String(e.message).includes('AUTH:'); v.innerHTML = `<div class="card mis">${esc(String(e.message).replace('AUTH:', ''))}${auth ? ' · <a href="../teacher/">เข้าสู่ระบบครูอีกครั้ง</a>' : ''}</div>`; }
}
// one row per student: the first (or latest) attempt
function teacherRows() {
  return T.data.students.filter(s => s.attempts.length).map(s => {
    const k = T.which === 'first' ? 0 : s.attempts.length - 1, a = s.attempts[k];
    return { id: s.room + '|' + s.no, name: s.name, room: s.room, no: s.no, ts: a.ts, ans: a.ans || {}, conf: a.conf, g: a.g, attempts: s.attempts.length, attemptNo: k + 1 };
  });
}
function notYet() {
  const rooms = S.filter === 'all' ? Object.keys(T.data.roster) : [S.filter];
  return rooms.reduce((n, rm) => n + Math.max(0, (T.data.roster[rm] || 0) - T.data.students.filter(s => s.room === rm && s.attempts.length).length), 0);
}
function renderTeacher() {
  const v = $('v-teacher');
  const all = teacherRows(), rooms = Object.keys(T.data.roster).concat(all.map(r => r.room)).filter((x, i, a) => a.indexOf(x) === i).sort();
  const rs = all.filter(r => S.filter === 'all' || r.room === S.filter);
  const n = rs.length, avg = a => n ? Math.round(a.reduce((x, y) => x + y, 0) / n) : 0;
  const skillAvg = [0, 1, 2, 3].map(s => avg(rs.map(r => r.g.pct[s])));
  const weakest = n ? skillAvg.indexOf(Math.min(...skillAvg)) : -1;
  const lvCount = Object.keys(LEVELS).map(k => [k, rs.filter(r => r.g.level === k).length]);
  const misCount = Object.keys(MIS).map(m => [m, rs.filter(r => r.g.mis.includes(m)).length]).filter(x => x[1]).sort((a, b) => b[1] - a[1]);
  const profCount = {}; rs.forEach(r => { profCount[r.g.profile] = (profCount[r.g.profile] || 0) + 1; });
  const confCount = CONF.map((c, i) => [c[0], rs.filter(r => r.conf === i).length]);
  const rootCount = [0, 1, 2, 3].map(s => rs.filter(r => r.g.root === s).length);
  const itemStats = I.map((it, k) => {
    const pc = avg(rs.map(r => r.g.itemScore[k] * 100));
    const wrong = {}; rs.forEach(r => it.parts.forEach((p, j) => { const gr = gradePart(p, (r.ans[it.id] || [])[j]); gr.tags.forEach(t => { wrong[t] = (wrong[t] || 0) + 1; }); }));
    const top = Object.entries(wrong).sort((a, b) => b[1] - a[1])[0];
    return { it, pc, top };
  });
  const pctBar = (p, color) => `<div class="t" style="height:14px;border-radius:99px;background:var(--bg);overflow:hidden;min-width:60px"><span style="display:block;height:100%;width:${Math.max(p, 2)}%;background:${color};border-radius:99px"></span></div>`;
  v.innerHTML = `
    <div class="card">
      <div class="rhead"><h2 style="margin:0">Dashboard ครู</h2>
        <div class="tbar"><label class="muted" for="fRoomSel">ห้อง</label><select id="fRoomSel"><option value="all">ทุกห้อง</option>${rooms.map(r => `<option ${S.filter === r ? 'selected' : ''}>${esc(r)}</option>`).join('')}</select>
          <label class="muted" for="fWhich">ใช้ผล</label><select id="fWhich"><option value="first" ${T.which === 'first' ? 'selected' : ''}>ครั้งแรก (ก่อนเรียนซ่อม)</option><option value="latest" ${T.which === 'latest' ? 'selected' : ''}>ครั้งล่าสุด</option></select>
          <button class="btn ghost" type="button" id="csvBtn">ดาวน์โหลด CSV</button><button class="btn ghost" type="button" id="reloadBtn">รีเฟรช</button></div></div>
      <p class="muted" style="margin:8px 0 0">${esc(T.data.task.title)} (${esc(T.data.task.id)}) · ${S.filter === 'all' ? 'ทุกห้อง' : 'ห้อง ' + esc(S.filter)} · ยังไม่ทำ ${notYet()} คน</p>
      ${n ? `<div class="kpis" style="margin-top:14px">
        <div class="kpi"><b>${n}</b><span>คนที่ทำแล้ว</span></div>
        <div class="kpi"><b>${(rs.reduce((a, r) => a + r.g.total, 0) / n).toFixed(1)}</b><span>คะแนนเฉลี่ย / 12</span></div>
        <div class="kpi"><b>${lvCount.find(x => x[0] === 'help')[1]}</b><span>ต้องช่วยเหลือเฉพาะจุด</span></div>
        <div class="kpi"><b style="font-size:1.05rem">${weakest >= 0 ? SKILLS[weakest] : '-'}</b><span>ทักษะที่ห้องมีปัญหามากที่สุด</span></div></div>` : '<p class="muted" style="margin-top:12px">ยังไม่มีนักเรียนส่งแบบวินิจฉัยนี้</p>'}
      <div id="csvOut"></div>
    </div>
    ${n ? `
    <div class="cols">
      <div class="card" style="margin:0"><h3>ค่าเฉลี่ยแต่ละทักษะของห้อง</h3>${bars(skillAvg, weakest)}
        <p class="muted" style="margin:12px 0 0">จุดเริ่มปัญหา (ทักษะแรกที่ต่ำกว่า 67%): ${rootCount.map((c, s) => `ทักษะ ${s + 1} = ${c} คน`).join(' · ')}</p></div>
      <div class="card" style="margin:0"><h3>ระดับผลวินิจฉัย</h3>
        ${lvCount.map(([k, c]) => `<div class="bar" style="grid-template-columns:minmax(0,190px) minmax(0,1fr) 60px;margin-bottom:8px"><span><span class="badge ${LEVELS[k][1]}" style="padding:2px 10px;font-size:.85rem">${LEVELS[k][0]}</span></span>${pctBar(c / n * 100, LV_COLOR[k])}<span class="v">${c} คน</span></div>`).join('')}
        <h3 style="margin-top:12px">รูปแบบการเรียนรู้</h3><ul style="margin:0;padding-left:20px">${Object.entries(profCount).sort((a, b) => b[1] - a[1]).map(([p, c]) => `<li>${esc(p)}: <b>${c}</b> คน</li>`).join('')}</ul>
        <h3 style="margin-top:12px">ความมั่นใจในการเริ่มแก้โจทย์</h3><ul style="margin:0;padding-left:20px">${confCount.map(([t, c]) => `<li>${t}: <b>${c}</b> คน</li>`).join('')}</ul></div>
    </div>
    <div class="card"><h3>ความเข้าใจผิดที่พบบ่อยในห้อง</h3>
      <div class="scroll"><table class="stack"><thead><tr><th>ความเข้าใจผิด</th><th class="num">นักเรียน</th><th>แนวทางช่วยเหลือ</th></tr></thead><tbody>
      ${misCount.slice(0, 10).map(([m, c]) => `<tr><td><b>${MIS[m][0]}</b><br><span class="muted">${MIS[m][1]}</span></td><td class="num">${c} คน (${Math.round(c / n * 100)}%)</td><td>${MIS[m][2]}</td></tr>`).join('')}</tbody></table></div></div>
    <div class="card"><h3>วิเคราะห์รายข้อ</h3>
      <div class="scroll"><table class="stack"><thead><tr><th>ข้อ</th><th>ทักษะ / รูปแบบ</th><th>ตอบถูก</th><th>ความเข้าใจผิดที่พบมากสุด</th></tr></thead><tbody>
      ${itemStats.map(({ it, pc, top }) => `<tr><td><b>${it.id}</b></td><td>${it.s + 1}. ${SKILLS[it.s]}<br><span class="muted">${it.fmt} · ${it.role === 'c' ? 'หลักการ' : 'วิธีทำ'}</span></td><td style="min-width:120px">${pc}% ${pctBar(pc, pc >= 80 ? 'var(--good)' : pc >= 50 ? 'var(--mid)' : 'var(--low)')}</td><td>${top ? `${MIS[top[0]][0]} (${top[1]} คน)` : '<span class="muted">-</span>'}</td></tr>`).join('')}</tbody></table></div></div>
    <div class="card"><h3>รายชื่อนักเรียน <span class="muted" style="font-size:.85rem;font-weight:400">แตะแถวเพื่อดูผลรายบุคคล</span></h3>
      <div class="scroll"><table class="stack"><thead><tr><th>ชื่อ</th><th>ห้อง/เลขที่</th><th class="num">รวม</th><th class="num">ท.1</th><th class="num">ท.2</th><th class="num">ท.3</th><th class="num">ท.4</th><th>ระดับ</th><th>ข้อที่ผิด</th></tr></thead><tbody>
      ${rs.slice().sort((a, b) => String(a.room).localeCompare(String(b.room)) || a.no - b.no).map(r => `<tr class="click" data-rid="${esc(r.id)}" tabindex="0"><td><b>${esc(r.name || '-')}</b>${r.attempts > 1 ? ` <span class="muted">(${r.attempts} ครั้ง)</span>` : ''}</td><td>${esc(r.room)} / ${esc(r.no)}</td><td class="num">${r.g.total}</td>${r.g.pct.map(p => `<td class="num" style="color:${p >= 80 ? 'var(--good)' : p >= 50 ? 'var(--mid)' : 'var(--low)'};font-weight:700">${p}%</td>`).join('')}<td><span class="badge ${LEVELS[r.g.level][1]}" style="padding:2px 10px;font-size:.8rem">${LEVELS[r.g.level][0]}</span></td><td class="muted">${r.g.itemScore.map((v, k) => v < 1 ? k + 1 : null).filter(Boolean).join(', ') || '-'}</td></tr>`).join('')}</tbody></table></div></div>` : ''}
`;
  show('teacher');
  $('fRoomSel').onchange = e => { S.filter = e.target.value; renderTeacher(); };
  v.querySelectorAll('tr[data-rid]').forEach(tr => { const open = () => { const r = all.find(x => x.id === tr.dataset.rid); if (r) renderReport(r, true); }; tr.onclick = open; tr.onkeydown = e => { if (e.key === 'Enter') open(); }; });
  $('fWhich').onchange = e => { T.which = e.target.value; renderTeacher(); };
  $('reloadBtn').onclick = loadTeacher;
  $('csvBtn').onclick = () => exportCsv(rs);
}


/* ---------- CSV ---------- */
function toCsv(rs) {
  const q = s => '"' + String(s ?? '').replace(/"/g, '""') + '"';
  const head = ['วันที่ส่ง', 'ชื่อ', 'ห้อง', 'เลขที่', 'ครั้งที่', 'คะแนนรวม(/12)', ...SKILLS.map((s, i) => `ทักษะ${i + 1} ${s} (%)`), 'ระดับ', 'รูปแบบการเรียนรู้', 'ควรเริ่มแก้ที่', 'ความมั่นใจ', 'ความเข้าใจผิดที่พบ', ...I.map(it => 'ข้อ' + it.id)];
  const rows = rs.map(r => [fmtDate(r.ts), r.name, r.room, r.no, r.attemptNo + '/' + r.attempts, r.g.total, ...r.g.pct, LEVELS[r.g.level][0], r.g.profile, r.g.root >= 0 ? SKILLS[r.g.root] : '-', CONF[r.conf][0], r.g.mis.map(m => MIS[m][0]).join('; '), ...r.g.itemScore]);
  return '﻿' + [head, ...rows].map(row => row.map(q).join(',')).join('\r\n');
}
function exportCsv(rs) {
  const data = toCsv(rs), name = `ผลวินิจฉัย-${S.task}-${T.which === 'first' ? 'ครั้งแรก' : 'ล่าสุด'}-${new Date().toLocaleDateString('sv-SE')}.csv`;
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type: 'text/csv;charset=utf-8' })); a.download = name;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

/* ---------- start ---------- */
const applyBig = on => { document.documentElement.classList.toggle('big', on); $('bigBtn').setAttribute('aria-pressed', String(on)); };
applyBig(!!ls.get('mono-diag-big', false));
$('bigBtn').onclick = () => { const on = !document.documentElement.classList.contains('big'); applyBig(on); ls.set('mono-diag-big', on); };
if (S.teacherMode) { $('backLink').href = '../teacher/'; $('backLink').textContent = '← กลับหน้าครู'; loadTeacher(); }
else if (!(S.room && S.no && S.pin)) location.replace('../submit/');
else renderHome();
}
