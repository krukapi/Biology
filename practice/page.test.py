"""Playwright tests for practice/index.html (and submit/teacher hooks in Task 4).
Run: python3 practice/page.test.py   (from the repo root)"""
import json, subprocess, sys, time, os
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = 8765
BASE = f"http://localhost:{PORT}"

ROUND = [
    {"trait": 0, "p1": "RRYy", "p2": "rryy", "order": [2, 0, 3, 1]},
    {"trait": 1, "p1": "TtPp", "p2": "ttpp", "order": [0, 1, 2, 3]},
    {"trait": 2, "p1": "BbSs", "p2": "BbSs", "order": [3, 2, 1, 0]},
]

# Solves the current step through the DOM using PracticeCore.expected, then presses ตรวจ.
SOLVE_STEP = r"""(wrongOnce) => {
  const S = window.__practice.state, C = PracticeCore, p = S.problems[S.pi], e = C.expected(p);
  const q = sel => document.querySelector(sel), click = sel => { const b = q(sel); if (!b) throw new Error('missing ' + sel); if (!b.classList.contains('on')) b.click(); };
  const tree = g => ({ l1: [g[0], g[1]], l2: [[g[2], g[3]], [g[2], g[3]]] });
  if (S.step === 1) e.alleles.forEach((a, i) => { click(`[data-row="${i}"] [data-allele="${a.allele}"]`); click(`[data-row="${i}"] [data-dom="${a.dom ? 1 : 0}"]`); });
  if (S.step === 2) ['p1', 'p2'].forEach(k => { let g0 = e[k].slice(0, 2);
      if (wrongOnce && k === 'p1') g0 = g0[0] !== g0[1] ? g0[0] + g0[0] : g0[0].toUpperCase() + g0[0].toLowerCase();
      click(`[data-par="${k}"][data-gene="0"] [data-geno="${g0}"]`); click(`[data-par="${k}"][data-gene="1"] [data-geno="${e[k].slice(2)}"]`); });
  if (S.step === 3) ['p1', 'p2'].forEach(k => { const g = e[k], u1 = [...new Set([g[0], g[1]])], u2 = [...new Set([g[2], g[3]])];
      const clear = sel => { const on = q(sel + ' button.on'); if (on) on.click(); };
      [0, 1].forEach(i => { if (i >= u1.length) return clear(`[data-tree="${k}"] [data-l1="${i}"]`);
        click(`[data-tree="${k}"] [data-l1="${i}"] [data-v="${u1[i]}"]`);
        [0, 1].forEach(j => j < u2.length ? click(`[data-tree="${k}"] [data-l2="${i}-${j}"] [data-v="${u2[j]}"]`) : clear(`[data-tree="${k}"] [data-l2="${i}-${j}"]`)); }); });
  if (S.step === 4) ['p1', 'p2'].forEach(k => click(`[data-count-par="${k}"] [data-n="${e.count[k]}"]`));
  if (S.step === 5) [...document.querySelectorAll('[data-cell]')].map(c => c.dataset.cell).forEach(id => {
      const [r, c] = id.split('-').map(Number), g = C.child(S.cols[c], S.rows[r]);
      click(`[data-cell="${id}"] [data-cg="0"][data-v="${g.slice(0, 2)}"]`); click(`[data-cell="${id}"] [data-cg="1"][data-v="${g.slice(2)}"]`); });
  if (S.step === 6) {
    const set = (el, v) => { el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); };
    const put = (attr, k, v) => { const [n, d] = String(v).includes('/') ? v.split('/') : [v, '1'];
      set(q(`input[${attr}="${k}"][data-part="n"]`), n); set(q(`input[${attr}="${k}"][data-part="d"]`), d); };
    Object.entries(e.geno).forEach(([k, v]) => put('data-geno-key', k, v));
    Object.entries(e.pheno).forEach(([k, v]) => put('data-pheno-key', k, v));
  }
  document.querySelector('#checkBtn').click();
  return [S.pi, S.step];
}"""


def serve():
    return subprocess.Popen([sys.executable, "-m", "http.server", str(PORT)], cwd=ROOT,
                            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


def login(page):
    page.goto(BASE + "/config.js")  # any page on this origin, to set localStorage
    page.evaluate("""() => { localStorage.setItem('room','4-5'); localStorage.setItem('no','1');
                             localStorage.setItem('pin','1111'); localStorage.setItem('name','ทดสอบ ระบบ'); }""")


def stub_api(page, submits, fail_submit=False):
    def handle(route):
        body = json.loads(route.request.post_data or "{}")
        a = body.get("action")
        if a == "startPractice":
            data = {"attemptId": "u1", "problems": ROUND, "full": 2, "best": None}
        elif a == "submitPractice":
            submits.append(body["args"])
            if fail_submit and len(submits) == 1:
                return route.abort()
            data = {"raw": 18, "score": 2, "best": 2, "improved": True, "full": 2}
        else:
            data = None
        route.fulfill(status=200, content_type="application/json", body=json.dumps({"ok": True, "data": data}))
    page.route("**/macros/**", handle)


def solve_all(page, wrong_step2_first=False):
    first_wrong_done = False
    for _ in range(60):
        st = page.evaluate("() => ({pi: __practice.state.pi, step: __practice.state.step, done: __practice.state.finished})")
        if st["done"]:
            return
        wrong = wrong_step2_first and not first_wrong_done and st["pi"] == 0 and st["step"] == 2
        page.evaluate(SOLVE_STEP, wrong)
        if wrong:
            first_wrong_done = True
        page.wait_for_timeout(30)
    raise AssertionError("did not finish")


def run():
    srv = serve(); time.sleep(0.8)
    fails = []
    def check(name, cond):
        print(("PASS " if cond else "FAIL ") + name)
        if not cond: fails.append(name)
    try:
        with sync_playwright() as p:
            b = p.chromium.launch()

            # 1. no login → redirect to submit
            pg = b.new_page()
            pg.goto(BASE + "/practice/?task=P01"); pg.wait_for_timeout(500)
            check("no login redirects to submit", "/submit/" in pg.url)

            # 2. full correct round
            pg = b.new_page(); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
            subs = []; stub_api(pg, subs); login(pg); pg.goto(BASE + "/practice/?task=P01"); pg.wait_for_function("window.__practice && __practice.state.problems")
            check("problem text shown", "ถั่วลันเตา" in pg.inner_text("#problemText"))
            # duplicate warning on RRYy before pressing ตรวจ
            for _ in range(2):  # step 1 and 2
                pg.evaluate(SOLVE_STEP, False); pg.wait_for_timeout(30)
            pg.click('[data-tree="p1"] [data-l1="0"] [data-v="R"]'); pg.click('[data-tree="p1"] [data-l1="1"] [data-v="R"]')
            pg.click('[data-tree="p1"] [data-l2="0-0"] [data-v="Y"]'); pg.click('[data-tree="p1"] [data-l2="1-0"] [data-v="Y"]')
            check("duplicate leaf warning appears live", "ซ้ำ" in pg.inner_text('[data-tree="p1"]'))
            solve_all(pg)
            pg.wait_for_selector("#result"); pg.wait_for_timeout(200)
            check("final screen shows 18 / 18", "18 / 18" in pg.inner_text("#result"))
            check("submitted 3x6 first answers", len(subs) == 1 and len(subs[0][4]) == 3 and all(len(x) == 6 for x in subs[0][4]))
            raw = pg.evaluate("(fa) => PracticeCore.gradeAttempt(__practice.state.problems, fa)", subs[0][4])
            check("submitted answers grade to 18", raw == 18)
            check("no page errors", not errs)
            pg.set_viewport_size({"width": 400, "height": 900})
            check("no horizontal scroll at 400px", pg.evaluate("document.documentElement.scrollWidth <= 400"))

            # 3. wrong step 2 once → 17
            pg = b.new_page(); subs = []; stub_api(pg, subs); login(pg); pg.goto(BASE + "/practice/?task=P01"); pg.wait_for_function("window.__practice && __practice.state.problems")
            solve_all(pg, wrong_step2_first=True); pg.wait_for_selector("#result"); pg.wait_for_timeout(200)
            raw = pg.evaluate("(fa) => PracticeCore.gradeAttempt(__practice.state.problems, fa)", subs[0][4])
            check("one wrong first check grades to 17", raw == 17)

            # 4. submit network failure → retry button, results kept
            pg = b.new_page(); subs = []; stub_api(pg, subs, fail_submit=True); login(pg); pg.goto(BASE + "/practice/?task=P01"); pg.wait_for_function("window.__practice && __practice.state.problems")
            solve_all(pg); pg.wait_for_timeout(500)
            check("retry button visible after failed submit", pg.is_visible("#retrySubmit"))
            pg.click("#retrySubmit"); pg.wait_for_timeout(500)
            check("retry submits again and shows result", len(subs) == 2 and "18 / 18" in pg.inner_text("#result"))

            # hints on every step + review of passed steps and earlier problems
            pg = b.new_page(); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
            subs = []; stub_api(pg, subs); login(pg); pg.goto(BASE + "/practice/?task=P01"); pg.wait_for_function("window.__practice && __practice.state.problems")
            words = ["เด่นกว่า", "เฮเทอโรไซกัส", "กิ่งเดียว", "2ⁿ", "หัวคอลัมน์", "จำนวนช่อง"]
            hint_ok = True
            for n in range(6):
                pg.click("#hintBtn"); pg.wait_for_timeout(30)
                hint_ok = hint_ok and words[n] in pg.inner_text("#stepHint")
                pg.evaluate(SOLVE_STEP, False); pg.wait_for_timeout(30)
            check("hint button gives a step-specific hint on all 6 steps", hint_ok)
            pg.evaluate(SOLVE_STEP, False); pg.evaluate(SOLVE_STEP, False); pg.wait_for_timeout(30)   # problem 2, now at step 3
            pg.click('#stepbar [data-step="1"]'); pg.wait_for_timeout(50)
            check("clicking a passed step opens review", pg.is_visible("#reviewBar") and "ขั้นที่ 1" in pg.inner_text("#stepTitle") and not pg.is_visible("#checkBtn"))
            pg.click("#backToWork"); pg.wait_for_timeout(50)
            check("back to work returns to the current step", "ขั้นที่ 3" in pg.inner_text("#stepTitle") and pg.is_visible("#checkBtn"))
            pg.click('[data-goto-problem="0"]'); pg.wait_for_timeout(50)
            check("earlier problem can be reviewed", pg.is_visible("#reviewBar") and "ข้อ 1" in pg.inner_text("#qno") and "หนูตะเภา" not in pg.inner_text("#problemText"))
            pg.click('#stepbar [data-step="3"]'); pg.wait_for_timeout(50)
            check("review of problem 1 step 3 shows the tree read-only", pg.query_selector('[data-tree="p1"] button:not([disabled])') is None)
            pg.click("#backToWork"); pg.wait_for_timeout(50)
            solve_all(pg); pg.wait_for_selector("#result"); pg.wait_for_timeout(200)
            check("review and hints do not change the score (18)", pg.evaluate("(fa) => PracticeCore.gradeAttempt(__practice.state.problems, fa)", subs[0][4]) == 18)
            pg.click('[data-goto-problem="2"]'); pg.wait_for_timeout(50)
            check("result screen can open problem 3 for review", pg.is_visible("#reviewBar") and "ข้อ 3" in pg.inner_text("#qno"))
            check("no page errors (review/hints)", not errs)

            # step 6: fraction answered with two number-pad boxes (no "/" key needed)
            pg = b.new_page(); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
            subs = []; stub_api(pg, subs); login(pg); pg.goto(BASE + "/practice/?task=P01"); pg.wait_for_function("window.__practice && __practice.state.problems")
            for _ in range(5): pg.evaluate(SOLVE_STEP, False); pg.wait_for_timeout(30)
            ins = pg.query_selector_all("#stepBody input")
            check("step 6 boxes all open the number pad", len(ins) > 0 and all(i.get_attribute("inputmode") == "numeric" for i in ins))
            check("step 6 has a numerator and denominator box per answer", len(pg.query_selector_all('#stepBody input[data-part="n"]')) == len(pg.query_selector_all('#stepBody input[data-part="d"]')) == len(ins) // 2)
            first_n = pg.query_selector('#stepBody input[data-part="n"]')
            first_n.type("1a/")
            check("non-digits are stripped while typing", first_n.input_value() == "1")
            first_n.press("Enter")
            check("Enter moves from numerator to denominator", pg.evaluate("document.activeElement.dataset.part") == "d")
            pg.evaluate("""() => { document.querySelectorAll('#stepBody input').forEach(el => { el.value = el.dataset.part === 'd' ? '0' : '1'; el.dispatchEvent(new Event('input', {bubbles: true})); }); }""")
            pg.click("#checkBtn"); pg.wait_for_timeout(50)
            check("zero denominator warns without using the first check", "0" in pg.inner_text("#hint") and pg.evaluate("__practice.state.first[0][5]") is None)
            pg.evaluate(SOLVE_STEP, False); pg.wait_for_timeout(50)
            check("correct fractions pass step 6", pg.evaluate("__practice.state.pi") == 1 and pg.evaluate("__practice.state.firstOk[0][5]") is True)
            check("no page errors (fractions)", not errs)

            # Task 4 checks are appended below this line
            # Task 4: submit page shows the practice task as a link to the practice page
            PT = {"id": "P01", "title": "ผสม 2 ลักษณะ", "desc": "", "period": "ก่อนกลางภาค", "full": 2, "type": "practice", "questions": [], "answers": [],
                  "dueText": "", "dueMs": None, "overdue": False, "submitted": False, "submittedAt": "", "status": "", "count": 0, "files": [],
                  "review": "", "note": "", "sample": {}}
            def stub_generic(page, table):
                def h(route):
                    a = json.loads(route.request.post_data or "{}").get("action")
                    route.fulfill(status=200, content_type="application/json", body=json.dumps({"ok": True, "data": table.get(a, [])}))
                page.route("**/macros/**", h)
            pg = b.new_page(); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
            stub_generic(pg, {"studentHome": {"tasks": [PT], "score": {"total": None, "full": 100}, "anns": []}})
            login(pg); pg.goto(BASE + "/submit/"); pg.wait_for_timeout(1200)
            link = pg.query_selector('a:has-text("เริ่มทำแบบฝึก")')
            check("submit page links practice task", bool(link) and link.get_attribute("href").endswith("../practice/?task=P01"))
            check("submit page has no errors", not errs)

            # Task 4: teacher page tags and offers the practice type
            TT = {"id": "P01", "title": "ผสม 2 ลักษณะ", "desc": "", "rooms": "ALL", "period": "ก่อนกลางภาค", "full": 2, "due": "", "dueText": "",
                  "open": True, "type": "practice", "questions": []}
            ADMIN = {"rooms": [{"room": "4-5", "students": 2, "submit": True, "exam": True}], "tasks": [TT], "stats": {}, "exams": [], "examStats": {},
                     "locked": [], "warned": [], "unlockCode": "", "violationLimit": 4, "periods": ["ก่อนกลางภาค", "หลังกลางภาค"], "now": "2026-11-29T08:00"}
            pg = b.new_page(); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
            stub_generic(pg, {"adminData": ADMIN})
            pg.goto(BASE + "/config.js"); pg.evaluate("() => sessionStorage.setItem('adminToken','t')")
            pg.goto(BASE + "/teacher/"); pg.wait_for_timeout(1200)
            check("teacher list tags practice task", "แบบฝึก" in pg.inner_text("#v-app"))
            pg.evaluate("() => openEditor()"); pg.wait_for_timeout(300)
            check("teacher editor offers แบบฝึก type", pg.query_selector('#edBody button:has-text("แบบฝึก")') is not None)
            check("teacher page has no errors", not errs)
            b.close()
    finally:
        srv.terminate()
    print("ALL PASS" if not fails else f"{len(fails)} FAILED")
    sys.exit(1 if fails else 0)


if __name__ == "__main__":
    run()
