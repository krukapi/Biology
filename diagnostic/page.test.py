"""Playwright tests for diagnostic/ (student flow + teacher dashboard) and its hub hooks. Run from the repo root."""
import json, subprocess, sys, time, os
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = 8767; BASE = f"http://localhost:{PORT}"

def grade(sub):   # grade with the real core, as the server does
    js = "const D=require('./diagnostic/core.js');process.stdout.write(JSON.stringify(D.gradeSubmission(JSON.parse(process.argv[1]))))"
    return json.loads(subprocess.check_output(["node", "-e", js, json.dumps(sub)], cwd=ROOT))

def login(pg):
    pg.goto(BASE + "/config.js")
    pg.evaluate("() => { localStorage.setItem('room','4-5'); localStorage.setItem('no','1'); localStorage.setItem('pin','1111'); localStorage.setItem('name','ทดสอบ ระบบ'); }")

class Server:
    def __init__(self): self.starts = 0; self.subs = []; self.fail_next = False
    def attach(self, pg):
        def h(route):
            body = json.loads(route.request.post_data or "{}"); a = body.get("action"); args = body.get("args", [])
            if a == "startPractice":
                self.starts += 1; data = {"attemptId": f"a{self.starts}", "problems": {"version": 1}, "full": 10, "best": None, "kind": "diagnostic"}
            elif a == "submitPractice":
                if self.fail_next: self.fail_next = False; return route.abort()
                det = grade(args[4]); self.subs.append((args[0], args[1], det))
                raw = det["g"]["total"]; data = {"raw": raw, "max": 12, "score": round(raw / 12 * 10, 2), "best": round(raw / 12 * 10, 2), "improved": True, "full": 10, "detail": det}
            elif a == "adminDiagnostic":
                if args[0] != "tok": return route.fulfill(status=200, content_type="application/json", body=json.dumps({"ok": False, "error": "AUTH:กรุณาเข้าสู่ระบบครูอีกครั้ง"}))
                st = {}
                for i, (room, no, det) in enumerate(self.subs):
                    st.setdefault((room, no), {"room": room, "no": no, "name": "นักเรียน " + no, "attempts": []})["attempts"].append({"ts": 1765000000000 + i * 60000, "ans": det["ans"], "conf": det["conf"], "g": det["g"]})
                data = {"task": {"id": "D01", "title": "วินิจฉัยลักษณะเดียว", "full": 10}, "roster": {"4-5": 30}, "students": list(st.values())}
            else: data = None
            route.fulfill(status=200, content_type="application/json", body=json.dumps({"ok": True, "data": data}))
        pg.route("**/macros/**", h)

RIGHT = r"""() => { const A = {}; DiagCore.I.forEach(it => { A[it.id] = it.parts.map(p => p.t === 'mc' ? p.o.findIndex(o => o[2]) : p.t === 'build' ? p.a.split('') : p.t === 'order' ? p.steps.map((x, i) => i) : p.a.slice()); });
  const S = __diag.S; S.ans = A; S.conf = 0; return true; }"""

def run():
    srv = subprocess.Popen([sys.executable, "-m", "http.server", str(PORT)], cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(0.8)
    fails = []
    def check(name, ok): print(("PASS " if ok else "FAIL ") + name); ok or fails.append(name)
    try:
        with sync_playwright() as p:
            b = p.chromium.launch()
            pg = b.new_page(); pg.goto(BASE + "/diagnostic/?task=D01"); pg.wait_for_timeout(500)
            check("no login redirects to submit", "/submit/" in pg.url)

            api = Server(); pg = b.new_page(viewport={"width": 390, "height": 900}); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
            api.attach(pg); login(pg); pg.goto(BASE + "/diagnostic/?task=D01"); pg.wait_for_timeout(500)
            check("home shows the logged-in student", "ทดสอบ ระบบ" in pg.inner_text("#who") and "เลขที่ 1" in pg.inner_text("#who"))
            pg.click("#startBtn"); pg.wait_for_selector("#v-quiz:not(.hidden)")
            check("start asks the server once", api.starts == 1)
            pg.click('#qCard button[data-a="mc"][data-j="0"][data-k="0"]')
            check("answers are kept as a draft", '"attemptId":"a1"' in (pg.evaluate("localStorage.getItem('diag-draft:D01:4-5:1')") or ""))
            check("no horizontal scroll on quiz at 390px", pg.evaluate("document.documentElement.scrollWidth <= 390"))
            pg.reload(); pg.wait_for_timeout(400); pg.click("#startBtn"); pg.wait_for_selector("#v-quiz:not(.hidden)")
            check("reload resumes the same attempt without a new start", api.starts == 1 and pg.evaluate("__diag.S.ans[1][0]") == 0)
            pg.evaluate(RIGHT); pg.click("#jump button[data-j='12']"); pg.click("#nextBtn"); pg.click("#dlgOk"); pg.wait_for_timeout(800)
            check("server-graded report shows 12 / 12 and เข้าใจดี", "12" in pg.inner_text("#v-report .big") and "เข้าใจดี" in pg.inner_text("#v-report"))
            check("saved score line shown", "ส่งคำตอบแล้ว" in pg.inner_text("#v-report") and "10 / 10" in pg.inner_text("#v-report"))
            check("draft cleared after a successful send", pg.evaluate("localStorage.getItem('diag-draft:D01:4-5:1')") is None)
            # second attempt with misconceptions, first send fails then retry
            pg.click("#again"); pg.click("#startBtn"); pg.wait_for_selector("#v-quiz:not(.hidden)")
            pg.evaluate("() => { const S = __diag.S; S.ans = { 7: [['Aa']], 8: [[0, 0, 1]], 9: [1] }; S.conf = 3; }")
            api.fail_next = True; pg.click("#jump button[data-j='12']"); pg.click("#nextBtn"); pg.click("#dlgOk"); pg.wait_for_timeout(800)
            check("failed send shows retry and a local report", pg.is_visible("#retrySubmit") and "บันทึกผลไม่สำเร็จ" in pg.inner_text("#v-report"))
            pg.click("#retrySubmit"); pg.wait_for_timeout(800)
            check("retry sends and shows the server report", len(api.subs) == 2 and "ส่งคำตอบแล้ว" in pg.inner_text("#v-report") and "คิดว่าเซลล์สืบพันธุ์มีแอลลีล 2 ตัว" in pg.inner_text("#v-report"))
            check("no page errors (student)", not errs)

            # teacher dashboard
            tp = b.new_page(viewport={"width": 1000, "height": 1200}); terrs = []; tp.on("pageerror", lambda e: terrs.append(str(e)))
            api.attach(tp); tp.goto(BASE + "/config.js")
            tp.goto(BASE + "/diagnostic/?task=D01&teacher=1"); tp.wait_for_timeout(600)
            check("teacher without login is sent to the teacher page", "ไปหน้าครู" in tp.inner_text("#v-teacher"))
            tp.evaluate("() => sessionStorage.setItem('adminToken','tok')"); tp.reload(); tp.wait_for_timeout(1200)
            check("dashboard lists the student and the not-yet count", "นักเรียน 1" in tp.inner_text("#v-teacher") and "ยังไม่ทำ 29 คน" in tp.inner_text("#v-teacher"))
            check("first attempt by default (12/12)", tp.evaluate("[...document.querySelectorAll('tr[data-rid] td')][2].textContent") == "12")
            tp.select_option("#fWhich", "latest"); tp.wait_for_timeout(200)
            check("latest attempt toggle shows the second result", tp.evaluate("[...document.querySelectorAll('tr[data-rid] td')][2].textContent") != "12")
            with tp.expect_download(timeout=4000) as dl: tp.click("#csvBtn")
            data = open(dl.value.path(), encoding="utf-8-sig").read().splitlines()
            check("CSV download has header + 1 row", len(data) == 2 and "ครั้งที่" in data[0])
            tp.click("tr[data-rid]"); tp.wait_for_timeout(200)
            check("row opens that student's report", "ครั้งที่ 2 จาก 2" in tp.inner_text("#v-report"))
            tp.click("#backT"); tp.wait_for_timeout(200)
            tp.set_viewport_size({"width": 390, "height": 900}); tp.wait_for_timeout(200)
            check("dashboard fits 390px", tp.evaluate("document.documentElement.scrollWidth <= 390"))
            check("no page errors (teacher)", not terrs)

            # hub hooks
            def generic(page, table):
                page.route("**/macros/**", lambda route: route.fulfill(status=200, content_type="application/json",
                    body=json.dumps({"ok": True, "data": table.get(json.loads(route.request.post_data or "{}").get("action"), [])})))
            DT = {"id": "D01", "title": "วินิจฉัยลักษณะเดียว", "desc": "", "period": "ก่อนกลางภาค", "full": 10, "type": "diagnostic", "questions": [], "answers": [],
                  "dueText": "", "dueMs": None, "overdue": False, "submitted": False, "submittedAt": "", "status": "", "count": 0, "files": [], "review": "", "note": "", "sample": {}}
            sp = b.new_page(); serrs = []; sp.on("pageerror", lambda e: serrs.append(str(e)))
            generic(sp, {"studentHome": {"tasks": [DT], "score": {"total": None, "full": 100}, "anns": []}}); login(sp); sp.goto(BASE + "/submit/"); sp.wait_for_timeout(1200)
            link = sp.query_selector('#task-D01 a.btn')
            check("submit card links to ../diagnostic/", bool(link) and link.get_attribute("href") == "../diagnostic/?task=D01" and "เริ่มทำแบบวินิจฉัย" in link.inner_text())
            check("submit page has no errors", not serrs)
            TT = {"id": "D01", "title": "วินิจฉัย", "desc": "", "rooms": "ALL", "period": "ก่อนกลางภาค", "full": 10, "due": "", "dueText": "", "open": True, "type": "diagnostic", "questions": []}
            ADMIN = {"rooms": [{"room": "4-5", "students": 2, "submit": True, "exam": True}], "tasks": [TT], "stats": {}, "exams": [], "examStats": {},
                     "locked": [], "warned": [], "unlockCode": "", "violationLimit": 4, "periods": ["ก่อนกลางภาค", "หลังกลางภาค"], "now": "2026-12-14T08:00"}
            SUBS = {"task": {"id": "D01", "title": "วินิจฉัย", "full": 10, "type": "diagnostic", "desc": "", "dueText": ""}, "room": "4-5", "students": [{"no": "1", "name": "ก"}]}
            te = b.new_page(); teerrs = []; te.on("pageerror", lambda e: teerrs.append(str(e)))
            generic(te, {"adminData": ADMIN, "adminTaskSubmissions": SUBS}); te.goto(BASE + "/config.js"); te.evaluate("() => sessionStorage.setItem('adminToken','t')")
            te.goto(BASE + "/teacher/"); te.wait_for_timeout(1200)
            check("teacher list tags แบบวินิจฉัย", "แบบวินิจฉัย" in te.inner_text("#v-app"))
            te.evaluate("() => openEditor()"); te.wait_for_timeout(300)
            te.click('#edBody button:has-text("แบบวินิจฉัย")'); te.wait_for_timeout(200)
            check("new diagnostic task id starts with D", te.evaluate("A.ed.type") == "diagnostic" and str(te.evaluate("A.ed.id")).startswith("D"))
            check("teacher page has no errors", not teerrs)
            b.close()
    finally: srv.terminate()
    print("ALL PASS" if not fails else f"{len(fails)} FAILED"); sys.exit(1 if fails else 0)

if __name__ == "__main__": run()
