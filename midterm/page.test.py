"""Playwright tests for midterm/ (แนวข้อสอบกลางภาค) and its hub hooks. Run from the repo root."""
import json, subprocess, sys, time, os
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = 8768; BASE = f"http://localhost:{PORT}"

def grade(payload):   # grade with the real core, as the server does
    js = "const C=require('./midterm/core.js');process.stdout.write(JSON.stringify(C.grade(JSON.parse(process.argv[1]))))"
    return json.loads(subprocess.check_output(["node", "-e", js, json.dumps(payload)], cwd=ROOT))

def login(pg):
    pg.goto(BASE + "/config.js")
    pg.evaluate("() => { localStorage.setItem('room','4-5'); localStorage.setItem('no','1'); localStorage.setItem('pin','1111'); localStorage.setItem('name','ทดสอบ ระบบ'); }")

class Server:
    def __init__(self): self.starts = 0; self.subs = []; self.fail_next = False
    def attach(self, pg):
        def h(route):
            body = json.loads(route.request.post_data or "{}"); a = body.get("action"); args = body.get("args", [])
            if a == "startMidterm":
                self.starts += 1; data = {"version": 1, "attemptId": f"a{self.starts}", "full": 10, "best": None}
            elif a == "submitMidterm":
                if self.fail_next: self.fail_next = False; return route.abort()
                g = grade(args[4]); self.subs.append(g)
                data = {"raw": g["raw"], "max": 27, "score": round(g["raw"] / 27 * 10, 2), "best": round(g["raw"] / 27 * 10, 2), "full": 10, "improved": True}
            else: data = None
            route.fulfill(status=200, content_type="application/json", body=json.dumps({"ok": True, "data": data}))
        pg.route("**/macros/**", h)

def run():
    srv = subprocess.Popen([sys.executable, "-m", "http.server", str(PORT)], cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(0.8)
    fails = []
    def check(name, ok): print(("PASS " if ok else "FAIL ") + name); ok or fails.append(name)
    try:
        with sync_playwright() as p:
            b = p.chromium.launch()
            pg = b.new_page(); pg.goto(BASE + "/midterm/?task=M01"); pg.wait_for_timeout(500)
            check("no login redirects to submit", "/submit/" in pg.url)

            api = Server(); pg = b.new_page(viewport={"width": 390, "height": 900}); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
            api.attach(pg); login(pg); pg.goto(BASE + "/midterm/?task=M01"); pg.wait_for_selector("#exam:not(.hidden)")
            check("shows the logged-in student", "ทดสอบ ระบบ" in pg.inner_text("#who"))
            check("start asks the server once", api.starts == 1)
            check("25 multiple-choice cards", pg.evaluate("document.querySelectorAll('#mc .q').length") == 25)
            check("no horizontal scroll at 390px", pg.evaluate("document.documentElement.scrollWidth <= 390"))
            ans = pg.evaluate("MidtermCore.MC.map(q => q[3])")
            pg.click(f'#q0 .opt[data-o="{(ans[0] + 1) % 4}"]')       # item 1 wrong on purpose
            check("wrong pick shows the answer and locks the item", "เฉลย" in pg.inner_text("#q0 .why") and pg.evaluate("document.querySelector('#q0 .opt').disabled"))
            for i in range(1, 25): pg.click(f'#q{i} .opt[data-o="{ans[i]}"]')
            check("draft kept on the device", '"attemptId":"a1"' in (pg.evaluate("localStorage.getItem('midterm-draft:M01:4-5:1')") or ""))
            pg.reload(); pg.wait_for_selector("#exam:not(.hidden)")
            check("reload resumes without a new start", api.starts == 1 and pg.evaluate("__midterm.S.mc[24]") == ans[24])

            # vault: first try wrong (U used), then right
            for k in "GCAUUC": pg.click(f'#pad .key[data-b="{k}"]')
            pg.click("#endL"); pg.click("#unlock")
            check("U in the vault gives the DNA-has-no-U hint", "ไม่มีเบส U" in pg.inner_text("#vmsg"))
            pg.click("#clr")
            for k in "CGTAAG": pg.click(f'#pad .key[data-b="{k}"]')
            pg.click("#endL"); pg.click("#endL"); pg.click("#unlock"); pg.wait_for_timeout(200)
            check("wrong end gives the antiparallel hint", "สวนทิศ" in pg.inner_text("#vmsg"))
            pg.click("#endL"); pg.click("#unlock"); pg.wait_for_timeout(200)
            check("vault opens on the right answer", "open" in pg.get_attribute("#vault", "class"))
            check("vault keeps the FIRST attempt for scoring", pg.evaluate("__midterm.S.vFirst.seq") == "GCAUUC")

            pg.fill("#s2", "50"); pg.click("#s2b")
            check("numeric answer marked right", "ถูกต้อง" in pg.inner_text("#s2w"))
            check("running score 25/27 (item 1 + vault first try wrong)", pg.inner_text("#score").startswith("25 / 27"))

            api.fail_next = True; pg.click("#sendBtn"); pg.click("#dlgOk"); pg.wait_for_timeout(600)
            check("failed submit keeps answers and says so", "ส่งผลไม่สำเร็จ" in pg.inner_text("#banner") and pg.inner_text("#sendBtn") == "ส่งผลคะแนน")
            pg.click("#sendBtn"); pg.click("#dlgOk"); pg.wait_for_timeout(800)
            check("server graded the same payload: 25", api.subs and api.subs[-1]["raw"] == 25)
            check("result shows saved best", "ดีที่สุด" in pg.inner_text("#fmsg") and pg.inner_text("#sendBtn") == "ทำอีกรอบ")
            check("draft cleared after submit", pg.evaluate("localStorage.getItem('midterm-draft:M01:4-5:1')") is None)
            pg.screenshot(path="/tmp/midterm-390.png", full_page=False)
            pg.click("#sendBtn"); pg.wait_for_selector("#exam:not(.hidden)"); pg.wait_for_timeout(300)
            check("ทำอีกรอบ starts a fresh attempt", api.starts == 2 and pg.evaluate("__midterm.S.mc.every(x => x === null)"))
            check("midterm page has no errors", not errs)

            # hub hooks
            def generic(page, table):
                page.route("**/macros/**", lambda route: route.fulfill(status=200, content_type="application/json",
                    body=json.dumps({"ok": True, "data": table.get(json.loads(route.request.post_data or "{}").get("action"), [])})))
            MT = {"id": "M01", "title": "แนวข้อสอบกลางภาค 2/2569", "desc": "", "period": "กลางภาค", "full": 10, "type": "midterm", "questions": [], "answers": [],
                  "dueText": "", "dueMs": None, "overdue": False, "submitted": False, "submittedAt": "", "status": "", "count": 0, "files": [], "review": "", "note": "", "sample": {}}
            sp = b.new_page(); serrs = []; sp.on("pageerror", lambda e: serrs.append(str(e)))
            generic(sp, {"studentHome": {"tasks": [MT], "score": {"total": None, "full": 100}, "anns": []}}); login(sp); sp.goto(BASE + "/submit/"); sp.wait_for_timeout(1200)
            link = sp.query_selector('#task-M01 a.btn')
            check("submit card links to ../midterm/", bool(link) and link.get_attribute("href") == "../midterm/?task=M01" and "เริ่มทำแนวข้อสอบ" in link.inner_text())
            check("submit page has no errors", not serrs)
            TT = {"id": "M01", "title": "แนวข้อสอบ", "desc": "", "rooms": "ALL", "period": "ก่อนกลางภาค", "full": 10, "due": "", "dueText": "", "open": True, "type": "midterm", "questions": []}
            ADMIN = {"rooms": [{"room": "4-5", "students": 2, "submit": True, "exam": True}], "tasks": [TT], "stats": {}, "exams": [], "examStats": {},
                     "locked": [], "warned": [], "unlockCode": "", "violationLimit": 4, "periods": ["ก่อนกลางภาค", "หลังกลางภาค"], "now": "2026-12-14T08:00"}
            te = b.new_page(); teerrs = []; te.on("pageerror", lambda e: teerrs.append(str(e)))
            generic(te, {"adminData": ADMIN}); te.goto(BASE + "/config.js"); te.evaluate("() => sessionStorage.setItem('adminToken','t')")
            te.goto(BASE + "/teacher/"); te.wait_for_timeout(1200)
            check("teacher list tags แนวข้อสอบ", "แนวข้อสอบ" in te.inner_text("#v-app"))
            te.evaluate("() => openEditor()"); te.wait_for_timeout(300)
            te.click('#edBody button:has-text("แนวข้อสอบ")'); te.wait_for_timeout(200)
            check("new midterm task id starts with M", te.evaluate("A.ed.type") == "midterm" and str(te.evaluate("A.ed.id")).startswith("M"))
            check("teacher page has no errors", not teerrs)
            b.close()
    finally: srv.terminate()
    print("ALL PASS" if not fails else f"{len(fails)} FAILED"); sys.exit(1 if fails else 0)

if __name__ == "__main__": run()
