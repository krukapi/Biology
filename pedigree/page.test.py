"""Playwright tests for pedigree/index.html. Run from the repo root: python3 pedigree/page.test.py"""
import json, subprocess, sys, time, os
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = 8766; BASE = f"http://localhost:{PORT}"
ROUND = json.loads(subprocess.check_output(["node", "-e",
  "const C=require('./pedigree/core.js');let s=42;const r=()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};process.stdout.write(JSON.stringify(C.generateRound(r)))"], cwd=ROOT))

def login(pg):
    pg.goto(BASE + "/config.js")
    pg.evaluate("() => { localStorage.setItem('room','4-5'); localStorage.setItem('no','1'); localStorage.setItem('pin','1111'); localStorage.setItem('name','ทดสอบ ระบบ'); }")

def stub(pg, subs, fail_first=False, problems=None):
    def h(route):
        body = json.loads(route.request.post_data or "{}"); a = body.get("action")
        if a == "startPractice": data = {"attemptId": "u1", "problems": problems or ROUND, "full": 2, "best": None}
        elif a == "submitPractice":
            subs.append(body["args"])
            if fail_first and len(subs) == 1: return route.abort()
            data = {"raw": 10, "score": 2, "best": 2, "improved": True, "full": 2}
        else: data = None
        route.fulfill(status=200, content_type="application/json", body=json.dumps({"ok": True, "data": data}))
    pg.route("**/macros/**", h)

SOLVE = r"""(wrongFirst) => { const S = __pedigree.state, M = S.meta[S.pi];
  if (S.step === 0) {
    M.cats.forEach((c, i) => { let v = c; if (wrongFirst && i === 0) v = c === 'aa' ? 'Aa' : 'aa'; document.querySelector(`#body button[data-p="${i}"][data-v="${v}"]`).click(); });
    document.querySelector('#checkBtn').click();
    if (wrongFirst) { document.querySelector(`#body button[data-p="0"][data-v="${M.cats[0]}"]`).click(); document.querySelector('#checkBtn').click(); }
  } else { const k = S.opts.indexOf(PedigreeCore.fracStr(M.risk)); document.querySelector(`#body button[data-k="${k}"]`).click(); }
  document.querySelector('#nextBtn').click(); }"""

def play(pg, wrong_first=False):
    for n in range(20):
        if pg.evaluate("__pedigree.state.finished"): return
        pg.evaluate(SOLVE, wrong_first and n == 0); pg.wait_for_timeout(20)
    raise AssertionError("did not finish")

def run():
    srv = subprocess.Popen([sys.executable, "-m", "http.server", str(PORT)], cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(0.8)
    fails = []
    def check(name, ok): print(("PASS " if ok else "FAIL ") + name); ok or fails.append(name)
    try:
        with sync_playwright() as p:
            b = p.chromium.launch()
            pg = b.new_page(); pg.goto(BASE + "/pedigree/?task=G01"); pg.wait_for_timeout(500)
            check("no login redirects to submit", "/submit/" in pg.url)

            pg = b.new_page(viewport={"width": 400, "height": 900}); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
            subs = []; stub(pg, subs); login(pg); pg.goto(BASE + "/pedigree/?task=G01"); pg.wait_for_function("window.__pedigree && __pedigree.state.probs.length")
            check("problem text and chart shown", "ด้อยบนออโตโซม" in pg.inner_text("#stem") and pg.query_selector("#ped rect, #ped circle") is not None)
            check("one genotype row per person", len(pg.query_selector_all(".prow")) == len(ROUND[0]["people"]))
            pg.click('#ped g.p[data-p="3"]'); pg.wait_for_timeout(50)
            check("tapping a symbol selects that person's row", "sel" in (pg.get_attribute("#row-3", "class") or ""))
            check("no horizontal scroll at 400px", pg.evaluate("document.documentElement.scrollWidth <= 400"))
            pg.click("#hintBtn"); check("hint shows", "aa" in pg.inner_text("#tip"))
            play(pg); pg.wait_for_selector("#result"); pg.wait_for_timeout(200)
            check("result shows 10 / 10", "10 / 10" in pg.inner_text("#result"))
            check("submitted 5 x 2 first answers", len(subs) == 1 and len(subs[0][4]) == 5 and all(len(x) == 2 for x in subs[0][4]))
            check("submitted answers grade to 10", pg.evaluate("(fa) => PedigreeCore.gradeAttempt(__pedigree.state.probs, fa)", subs[0][4]) == 10)
            check("no page errors", not errs)

            pg = b.new_page(); subs = []; stub(pg, subs); login(pg); pg.goto(BASE + "/pedigree/?task=G01"); pg.wait_for_function("window.__pedigree && __pedigree.state.probs.length")
            play(pg, wrong_first=True); pg.wait_for_timeout(300)
            check("one wrong genotype check grades to 9", pg.evaluate("(fa) => PedigreeCore.gradeAttempt(__pedigree.state.probs, fa)", subs[0][4]) == 9)

            pg = b.new_page(); subs = []; stub(pg, subs, fail_first=True); login(pg); pg.goto(BASE + "/pedigree/?task=G01"); pg.wait_for_function("window.__pedigree && __pedigree.state.probs.length")
            play(pg); pg.wait_for_timeout(500)
            check("retry button after failed save", pg.is_visible("#retrySubmit"))
            pg.click("#retrySubmit"); pg.wait_for_timeout(500)
            check("retry saves", len(subs) == 2 and "คะแนนที่บันทึก" in pg.inner_text("#result"))

            pg = b.new_page(); subs = []; stub(pg, subs, problems=[{"trait": 0, "p1": "RrYy", "p2": "rryy", "order": [0, 1, 2, 3]}]); login(pg)
            pg.goto(BASE + "/pedigree/?task=P01"); pg.wait_for_timeout(800)
            check("dihybrid task opened here shows a clear error", "ไม่ใช่แบบฝึกพงศาวลี" in pg.inner_text("#banner"))
            # submit page: pedigree task links to the pedigree page
            def generic(page, table):
                page.route("**/macros/**", lambda route: route.fulfill(status=200, content_type="application/json",
                    body=json.dumps({"ok": True, "data": table.get(json.loads(route.request.post_data or "{}").get("action"), [])})))
            GT = {"id": "G01", "title": "พงศาวลี", "desc": "", "period": "ก่อนกลางภาค", "full": 2, "type": "pedigree", "questions": [], "answers": [],
                  "dueText": "", "dueMs": None, "overdue": False, "submitted": False, "submittedAt": "", "status": "", "count": 0, "files": [], "review": "", "note": "", "sample": {}}
            pg = b.new_page(); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
            generic(pg, {"studentHome": {"tasks": [GT], "score": {"total": None, "full": 100}, "anns": []}})
            login(pg); pg.goto(BASE + "/submit/"); pg.wait_for_timeout(1200)
            link = pg.query_selector('#task-G01 a.btn')
            check("submit page links pedigree task to ../pedigree/", bool(link) and link.get_attribute("href") == "../pedigree/?task=G01")
            check("submit card tags แบบฝึกพงศาวลี", "แบบฝึกพงศาวลี" in pg.inner_text("#task-G01"))
            check("submit page has no errors", not errs)
            # teacher page: type tag, filter and editor button with G prefix
            TT = {"id": "G01", "title": "พงศาวลี", "desc": "", "rooms": "ALL", "period": "ก่อนกลางภาค", "full": 2, "due": "", "dueText": "", "open": True, "type": "pedigree", "questions": []}
            ADMIN = {"rooms": [{"room": "4-5", "students": 2, "submit": True, "exam": True}], "tasks": [TT], "stats": {}, "exams": [], "examStats": {},
                     "locked": [], "warned": [], "unlockCode": "", "violationLimit": 4, "periods": ["ก่อนกลางภาค", "หลังกลางภาค"], "now": "2026-12-09T08:00"}
            pg = b.new_page(viewport={"width": 400, "height": 900}); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
            generic(pg, {"adminData": ADMIN})
            pg.goto(BASE + "/config.js"); pg.evaluate("() => sessionStorage.setItem('adminToken','t')")
            pg.goto(BASE + "/teacher/"); pg.wait_for_timeout(1200)
            check("teacher list tags แบบฝึกพงศาวลี", "แบบฝึกพงศาวลี" in pg.inner_text("#v-app"))
            pg.evaluate("() => openEditor()"); pg.wait_for_timeout(300)
            btn = pg.query_selector('#edBody button:has-text("แบบฝึกพงศาวลี")')
            check("teacher editor offers แบบฝึกพงศาวลี", btn is not None)
            if btn: btn.click(); pg.wait_for_timeout(200)
            check("new pedigree task id starts with G", pg.evaluate("A.ed.type") == "pedigree" and str(pg.evaluate("A.ed.id")).startswith("G"))
            check("teacher editor fits 400px", pg.evaluate("document.documentElement.scrollWidth <= 400"))
            check("teacher page has no errors", not errs)
            b.close()
    finally: srv.terminate()
    print("ALL PASS" if not fails else f"{len(fails)} FAILED"); sys.exit(1 if fails else 0)

if __name__ == "__main__": run()
