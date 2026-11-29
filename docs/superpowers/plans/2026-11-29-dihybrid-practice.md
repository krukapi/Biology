# Dihybrid Practice Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A 6-step dihybrid-cross practice page on the krukapi/Biology hub that saves each student's best score into the existing Apps Script submission system.

**Architecture:** One pure genetics module (`practice/core.js`) generates problems, derives every expected answer and grades answers; the same file is copied verbatim into Apps Script as `PracticeCore.gs`. The server issues a round (`startPractice`) and re-grades the first-attempt answers on submit (`submitPractice`), writing the best score through the existing `saveRecord_`. The page uses the hub's shared login (localStorage) and `config.js`.

**Tech Stack:** Vanilla HTML/CSS/JS (no build), Google Apps Script (V8), Node 18+ `node:test` for unit tests, Playwright (Python, preinstalled) for page tests.

**Spec:** `docs/superpowers/specs/2026-11-29-dihybrid-practice-design.md`

## Global Constraints

- Task type label in the sheet: `แบบฝึก`; internal type key: `'practice'`.
- One round = 3 problems × 6 steps = 18 raw points; a step scores only if correct at its first check.
- Saved score = `Math.round(raw / 18 * full * 100) / 100`; keep the higher of saved vs new.
- Server calls per round: exactly 2 (`startPractice`, `submitPractice`).
- At least one problem per round contains a homozygous gene (so duplicate-gamete warnings appear).
- Existing behaviour of `ส่งไฟล์` / `คำถาม` tasks and the exam system must not change.
- Gene 1 colour cyan `#3fd2ff`, gene 2 pink `#ff8ad8`; otherwise reuse `theme.css` and the hub font.
- All UI copy in Thai.
- `practice/core.js` and `PracticeCore.gs` must be byte-identical.
- Code.gs is NOT committed to the public repo; the patched copy goes to `/home/claude/practice-build/apps-script/`.

## Review Focus

- Student opens `/practice/` with no login in localStorage → redirect to `../submit/` (not a blank page).
- Server returns `AUTH:` error (PIN changed) → message + link back to submit page, no crash.
- Network fails on submit → keep the finished round on screen with a "ส่งอีกครั้ง" button (results not lost).
- Task closed between start and submit → show the server's Thai error; nothing saved.
- Fractions typed with spaces, `2/8`, `1`, `0.25` → `2/8` and `1` accepted as equal values, decimals rejected with a hint (spec says fractions).

---

## File Structure

| File | Responsibility |
|---|---|
| `practice/core.js` (create) | trait bank, cross list, `generateRound`, `problemText`, `expected`, `gradeStep`, `gradeAttempt`, `parseFrac`, `bestScore` — pure, no DOM, UMD-ish (`globalThis.PracticeCore`) |
| `practice/core.test.mjs` (create) | node:test unit tests for core |
| `practice/index.html` (create) | page UI for the 6 steps, fork tree, duplicate warning, API calls |
| `practice/page.test.py` (create) | Playwright test with mocked `fetch` |
| `submit/index.html` (modify) | practice task card → "เริ่มทำแบบฝึก" link + score |
| `teacher/index.html` (modify) | type option/filter/tag `แบบฝึก` |
| `/home/claude/practice-build/apps-script/PracticeCore.gs` (create, copy) | same as core.js |
| `/home/claude/practice-build/apps-script/Practice.gs` (create) | sheet setup, `startPractice`, `submitPractice` |
| `/home/claude/practice-build/apps-script/Code.gs` (create from attachment, patched) | type mapping, API table, validation list, admin save |
| `/home/claude/practice-build/INSTALL.md` (create) | Thai install steps for the teacher |

---

### Task 1: Genetics core

**Files:**
- Create: `practice/core.js`, `practice/core.test.mjs`

**Interfaces:**
- Produces (on `globalThis.PracticeCore`, also `module.exports` when present):
  - `TRAITS: Array<{org, g:[{trait,d,r,L},{trait,d,r,L}]}>` — the 4 trait pairs from spec §5.1.
  - `CROSSES: Array<[string,string]>` — the 7 pairs from spec §5.1 in `A/a,B/b` letters.
  - `generateRound(rng?: () => number) -> Problem[3]`; `Problem = {trait:number, p1:string, p2:string, order:number[4]}` where genotype strings are 4 letters in real alleles (e.g. `"RrYy"`) and `order` is a permutation of `[0,1,2,3]` for step-1 rows (0=g1 dominant,1=g1 recessive,2=g2 dominant,3=g2 recessive).
  - `problemText(p) -> string` (Thai, format of spec §5.1 example).
  - `expected(p) -> {alleles:[{allele,dom}x4 in row order 0..3], p1, p2, gam:{p1:string[], p2:string[]}, count:{p1,p2}, geno:{[g]:frac}, pheno:{[key]:frac}}`; gamete strings like `"RY"`; geno keys canonical (`"RrYy"`); pheno keys `"DD","Dr","rD","rr"`; frac strings reduced (`"3/16"`, `"1"`).
  - `gradeStep(step:1..6, p, answer) -> boolean` with answer shapes:
    - 1: `[{allele:string, dom:boolean}] ×4` indexed by row id (0..3)
    - 2: `{p1:string, p2:string}` (any allele order inside a gene)
    - 3: `{p1:{l1:[a,a], l2:[[b,b],[b,b]]}, p2:{…}}`
    - 4: `{p1:number, p2:number}`
    - 5: `{cols:string[], rows:string[], cells:string[][]}` (cols = p1 gametes, rows = p2 gametes)
    - 6: `{geno:{[g]:string}, pheno:{[key]:string}}`
  - `gradeAttempt(problems, firstAnswers: any[3][6]) -> number` (0..18; missing/invalid answer = 0 for that step, never throws).
  - `parseFrac(s:string) -> number|null` (`"2/8"`→0.25, `" 1 "`→1, `"0.25"`→null).
  - `bestScore(old:number|null, raw:number, full:number) -> {score:number, improved:boolean}`.

- [ ] **Step 1: Write failing tests** in `practice/core.test.mjs`:
  - `generateRound` with seeded rng returns 3 problems, every `p1/p2` length 4, at least one problem with a homozygous gene in p1 or p2 (run 200 seeds).
  - `expected({trait:0,p1:'RrYy',p2:'rryy',order:[0,1,2,3]})` → `gam.p1` set = `{RY,Ry,rY,ry}`, `gam.p2` = `['ry']`, `count = {p1:4,p2:1}`, `geno` = `{RrYy:'1/4',Rryy:'1/4',rrYy:'1/4',rryy:'1/4'}`, `pheno` = `{DD:'1/4',Dr:'1/4',rD:'1/4',rr:'1/4'}`.
  - `expected` for `RrYy×RrYy` → `pheno = {DD:'9/16',Dr:'3/16',rD:'3/16',rr:'1/16'}`, `geno.RrYy = '1/4'`, 9 geno keys.
  - `expected` for `RRYy` parent → `gam` = `['RY','Ry']`, count 2.
  - `gradeStep(3, …)` true when `l1 = ['r','R']` and `l2 = [['y','Y'],['Y','y']]` for `RrYy`; false when a level-1 allele is not the parent's (e.g. `['R','R']` for `Rr`).
  - `gradeStep(3,…)` true for `RRYy` with `l1=['R','R']` (duplicates are allowed in the tree).
  - `gradeStep(6,…)` accepts `'2/8'` for `'1/4'`, rejects missing keys and extra keys.
  - `gradeAttempt` with all-correct answers built from `expected` = 18; with step 2 of problem 1 wrong = 17; with `firstAnswers = null` = 0.
  - `parseFrac` cases from Review Focus; `bestScore(0.5, 18, 1)` → `{score:1, improved:true}`; `bestScore(1, 9, 1)` → `{score:1, improved:false}`; `bestScore(null, 9, 2)` → `{score:1, improved:true}`.

- [ ] **Step 2:** Run `node --test practice/` → FAIL (module missing).
- [ ] **Step 3:** Implement `practice/core.js` with the interfaces above. Canonical gene pair = uppercase first. Child = per-gene sort of (col gamete allele, row gamete allele). Use a small mulberry32 when `rng` is omitted. No `export` syntax (Apps Script must load it): end with `if (typeof module !== 'undefined') module.exports = PracticeCore;`.
- [ ] **Step 4:** Run `node --test practice/` → PASS.
- [ ] **Step 5:** Commit `feat(practice): genetics core with grading`.

### Task 2: Apps Script backend

**Files:**
- Create: `/home/claude/practice-build/apps-script/PracticeCore.gs` (copy of `practice/core.js`), `Practice.gs`, `Code.gs` (copy of the attachment, then patched)
- Test: `/home/claude/practice-build/test/backend.test.mjs`

**Interfaces:**
- Consumes: `PracticeCore.*` (Task 1); existing `requireAuth_`, `requireSystem_`, `getAssignments_`, `appliesTo_`, `getSubmissionMap_`, `saveRecord_`, `COL_SCORE`, `SHEET_SUBMIT`.
- Produces (API actions, called via `doPost`):
  - `startPractice(room, no, pin, taskId) -> {attemptId:string, problems:Problem[3], full:number, best:number|null}`
  - `submitPractice(room, no, pin, attemptId, firstAnswers) -> {raw:number, score:number, best:number, improved:boolean}`
- Sheet `PracticeAttempts` columns: `เริ่ม | ส่ง | ห้อง | เลขที่ | รหัสงาน | attemptId | โจทย์ (JSON) | คะแนนดิบ | สถานะ` (status `กำลังทำ` / `ส่งแล้ว`).

- [ ] **Step 1: Write failing tests** in `backend.test.mjs`: load `Code.gs`, `PracticeCore.gs`, `Practice.gs` into a `vm` context with minimal mocks (`SpreadsheetApp` in-memory sheets, `LockService`, `CacheService`, `PropertiesService`, `Utilities.getUuid`). Tests:
  - `getAssignmentsRaw_()` maps column I `แบบฝึก` → `type:'practice'`; `คำถาม` and blank still map to `quiz` / `file`.
  - `startPractice` with wrong pin throws message containing `AUTH:`; for a closed task throws `งานนี้ปิดรับแล้ว`; for a `file` task throws.
  - `startPractice` appends a `PracticeAttempts` row with status `กำลังทำ` and returns 3 problems.
  - `submitPractice` with correct answers for every step → `raw 18`, Submissions col L = `full`, col M = true; second submit of the same `attemptId` throws `ส่งรอบนี้แล้ว`.
  - Two attempts: first raw 18 (full 2 → score 2), then raw 9 → saved L stays 2, returns `improved:false`, Submissions col I (count) = 2.
  - `submitPractice` with someone else's `attemptId` throws `ไม่พบรอบนี้`.
- [ ] **Step 2:** Run `node --test /home/claude/practice-build/test/` → FAIL.
- [ ] **Step 3:** Implement:
  - `Code.gs`: `const TYPE_PRACTICE = 'แบบฝึก';` · in `getAssignmentsRaw_` and `adminData` map type with a helper `typeKey_(v)` returning `'quiz'|'practice'|'file'` · `setup()` validation list adds `TYPE_PRACTICE` · `adminSaveTask` writes `TYPE_PRACTICE` when `t.type === 'practice'` · add `startPractice, submitPractice` to `API`.
  - `Practice.gs`: `practiceSheet_()` creates the sheet with the header above if missing; `startPractice` validates as in tests (task open, applies to room, `type==='practice'`), stores `JSON.stringify(problems)`; `submitPractice` takes `withStudentLock_`, finds the row by `attemptId` + room + no, grades with `PracticeCore.gradeAttempt`, reads old score from Submissions col L via `getSubmissionMap_`, uses `PracticeCore.bestScore`, then calls `saveRecord_(room, no, taskId, 'practice', a => ({text, json, rich:null, note:text, autoScore: best}))` where `text = 'ครั้งที่ n · รอบนี้ raw/18 · ดีที่สุด best/full'`.
- [ ] **Step 4:** Run tests → PASS. Also `diff practice/core.js …/PracticeCore.gs` → no output.
- [ ] **Step 5:** Commit the repo-side file only (none here); record in INSTALL later. No commit for files outside the repo.

### Task 3: Practice page

**Files:**
- Create: `practice/index.html`, `practice/page.test.py`

**Interfaces:**
- Consumes: `../config.js` (`API_URL`), `../theme.css`, `./core.js`, API actions from Task 2, localStorage keys `room,no,pin,name`, query `?task=<id>`.
- Produces: `window.__practice` test hook `{state, firstAnswers}` (read-only use in tests).

- [ ] **Step 1: Write failing Playwright test** `page.test.py` that serves the repo with `python -m http.server`, sets localStorage, stubs `fetch` (route `**/macros/**`) to return `startPractice` with a fixed round and records the `submitPractice` body, then:
  - solves all 3 problems through the UI using answers from `PracticeCore.expected` evaluated in-page, asserts the step bar shows 6 green steps per problem and the final screen shows `18 / 18`, and the recorded `firstAnswers` length is 3×6;
  - on a problem with `RRYy`, selecting `R`,`R` at level 1 shows the duplicate warning text `ซ้ำ` on a leaf before pressing ตรวจ;
  - answering step 2 wrong once then right → submitted payload grades to 17 (`PracticeCore.gradeAttempt` in-page);
  - no localStorage → page navigates to `../submit/`;
  - stubbed submit failure → `ส่งอีกครั้ง` button visible, results still shown.
- [ ] **Step 2:** Run `python3 practice/page.test.py` → FAIL.
- [ ] **Step 3:** Build `practice/index.html` per spec §5.2: sticky problem text, 6-step bar, step gating, per-step ตรวจ with first-answer capture, fork tree per parent (2 level-1 pickers, 4 level-2 pickers, 4 auto leaves, live duplicate badge "ซ้ำกับใบที่ k · นับเป็นแบบเดียว"), step-5 grid built from unique leaves, step-6 fraction inputs for the expected geno/pheno keys (labels from trait names), end screen with ทำอีกรอบ / กลับหน้างาน, error handling from Review Focus. Hints per step are the implementer's call (Thai, one line).
- [ ] **Step 4:** Run test → PASS; also take one screenshot at 1280 and 400 px wide and check no horizontal scroll.
- [ ] **Step 5:** Commit `feat(practice): 6-step dihybrid practice page`.

### Task 4: Hook into submit and teacher pages

**Files:**
- Modify: `submit/index.html` (task card render around line 572–593), `teacher/index.html` (type filter line 582, tags lines 628 and 811, task editor type radio)
- Test: extend `practice/page.test.py` with two checks

**Interfaces:**
- Consumes: `getTasks` task objects now may have `type:'practice'`.

- [ ] **Step 1: Add failing checks:** submit page with stubbed `studentHome` returning one practice task renders a link with text `เริ่มทำแบบฝึก` and `href` ending `../practice/?task=P01`; teacher page with stubbed `adminData` shows tag `แบบฝึก` and offers `แบบฝึก` in the editor's type options.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement: submit card for `practice` shows the link (and the current score if submitted) instead of the upload button; teacher adds `['practice','แบบฝึก']` to the filter, tag text `แบบฝึก`, editor option that hides the questions editor and sends `type:'practice'`.
- [ ] **Step 4:** Run → PASS; existing quiz/file cards render unchanged (snapshot one of each before/after).
- [ ] **Step 5:** Commit `feat: practice task type in submit and teacher pages`.

### Task 5: Package and install guide

**Files:**
- Create: `/home/claude/practice-build/INSTALL.md`, zip `/home/claude/practice-build/practice-release.zip` (repo files changed + apps-script folder)

- [ ] **Step 1:** Write INSTALL.md (Thai): upload `practice/` folder and the two modified HTML files to GitHub; in Apps Script add files `PracticeCore` and `Practice`, replace `Code.gs`; run `setup` once; Deploy → Manage deployments → Edit → New version (same URL); create a task with ประเภท `แบบฝึก` and test with one student account.
- [ ] **Step 2:** Run all tests (`node --test practice/ /home/claude/practice-build/test/` and `python3 practice/page.test.py`) → all PASS.
- [ ] **Step 3:** Build the zip; commit plan/spec updates on branch `design/dihybrid-practice`.
