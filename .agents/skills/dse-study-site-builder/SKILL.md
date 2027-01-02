---
name: dse-study-site-builder
description: >-
  Build or extend a zero-dependency, ADHD-friendly HKDSE multi-subject study
  website (adaptive pre-study diagnostics, 5**-level zero-overlap MCQs and
  long-answer past papers, visual one-page cheat sheets, structured notes,
  error log, and GitHub Pages sharing). Use when a student asks to build a
  study website for any DSE or secondary-school subject, or to add a new
  subject module (English, Maths, Physics, Chemistry, Biology, Econ, History,
  CSD, etc.) to an existing DSE Study Hub.
---

# DSE Study Site Builder

Build clean, high-difficulty, self-contained study websites for HKDSE (or other exam) subjects that run offline by opening `index.html` and publish directly to GitHub Pages with zero build tools required.

## Workflow

### Step 1: Confirm Scope & Mode (1–2 quick questions if unspecified)

Determine before coding:
1. **Target subject(s)** (e.g., DSE Maths Core, English, Physics, Chemistry, Econ, History, CSD) and language (`zh-Hant-HK` or `en`).
2. **Mode**:
   - **Add a subject** to an existing `dse-study-hub` repo (recommended — preserves existing subjects and progress), OR
   - **Scaffold a new standalone site** using the same extensible multi-subject architecture.

### Step 2: Research Real Syllabus & Past-Paper Distribution

Never invent fake past-paper years or outdated syllabuses. Run a quick web search first to verify:
- Current official HKDSE syllabus units/papers for the subject.
- Real past-paper topic frequency and recurring exam traps (2018–latest).

### Step 3: Break the Subject into Bite-Sized Units

Split the subject into **8 to 16 independent units** grouped into **2 to 3 syllabus sections** (e.g., Paper 1 / Paper 2, Compulsory / Electives, or Core Topics).

Every unit MUST include all 5 elements (see [references/schema.md](./references/schema.md) for the exact JS schema):
1. **Visual One-Page Cheat Sheet (`infographic`)**: Core thesis/formula bar + 2–3 structured logic branches + 1-line punchline (`takeaway`).
2. **Complete Structured Notes (`background`, `sections`, `techniques`, `traps`)**:
   - Context / why the topic matters (`background`).
   - Chunk-by-chunk walkthrough (`sections`): key excerpt/formula/rule + click-to-reveal explanation/derivation (`translation`) + deep exam logic (`analysis`).
   - Methods & recurring exam traps (`techniques`, `traps`).
3. **Inline Self-Test Table (`vocab`)**: High-yield terms, formulas, definitions, or common traps — integrated inside the notes page with a 1-click "Mask to self-test" toggle (no separate cluttered flashcard tab).
4. **High-Difficulty Diagnostic MCQs (`diagnosticQuestions`, ≥ 4 per unit)**:
   - Follow the **5\*\* Difficulty & Zero-Overlap Rules** below.
   - Mix conceptual understanding, logic/application, and edge-case traps (~75% deep understanding, ≤ 25% pure recall).
5. **High-Difficulty Structured / Long-Answer Past Papers (`pastPapers`, ≥ 2–3 per unit)**:
   - 4–6 marks each, covering cross-topic comparison, critical evaluation, proof/derivation, or data-response analysis.
   - Include clickable point-by-point marking rubrics (`rubric` array) and a full `modelAnswer`.

### Step 4: Enforce 5\*\* Difficulty & Zero-Overlap Quality Rules

Reject low-effort questions before writing files:
- **No absurd distractors**: Every wrong option must be plausible (partial truth, swapped cause/effect, scope overgeneralization, adjacent concept confusion).
- **Use authentic exam formats**:
  - Statement A / Statement B judgement (`只有甲正確 / 只有乙正確 / 兩者皆正確 / 兩者皆錯誤`).
  - Multi-item combinations (`只有 (1)(2) / 只有 (1)(3) / 只有 (2)(3) / 皆正確`).
  - Cross-unit comparison / misconception traps.
- **Zero concept overlap**: Never test the exact same angle in both a unit's diagnostic MCQ and its long-answer question. Every question ID (`dq-*`, `pp-*`) must be globally unique.
- **Multi-line formatting**: Preserve line breaks in `.question-stem` (`white-space: pre-line`) so Statement A/B and `(1)(2)(3)` items render cleanly.

### Step 5: Keep the UI Calm, Minimal & ADHD-Friendly

- **Zero build dependencies**: Use plain HTML + CSS + script-tag JS modules (`window.DSE.registerSubject(...)`) so `index.html` works both via double-click `file://` and static hosting (GitHub Pages / Vercel).
- **Minimal Unit Workspace**: Max **2 tabs** per unit (`一圖懶人包與完整筆記` | `歷年真題與長問答`) plus 1 header button (`本單元測驗`).
- **Adaptive Mastery Loop**:
  - Offer both **multi-unit diagnostic** (3–4 questions per unit, with an **early-finish / partial-report** button so users never lose progress mid-test) and **per-unit diagnostic** (4 questions).
  - Auto-grade mastery (`<50%` weak / `50–79%` mid / `≥80%` strong), sort report from weakest to strongest, and let the learner freely choose which unit to study.
  - Preserve `<textarea>` drafts across re-renders (`draftAnswers`) and auto-collect missed MCQs / self-marked weak long questions into the Error Log (`錯題本`).
  - Include a sticky 5/15/25-minute focus timer and dark mode toggle.

### Step 6: Validate Before Delivering

Run an automated check across all JS files before finishing:
1. Verify balanced `{ }`, `( )`, `[ ]` in every `.js` file.
2. Verify **zero duplicate question IDs** (`DUPLICATES=0`).
3. Verify every unit has `infographic`, ≥ 3–4 `diagnosticQuestions`, and ≥ 2 `pastPapers`.
4. Confirm the new subject script is registered in `index.html` (and removed from `upcomingSubjects` in `js/subjects/registry.js` if it was a placeholder).

### Step 7: Optional One-Click Publish to GitHub Pages

If the user wants a shareable link for friends:
1. Use the GitHub CLI (`gh`) to create a public repo (`gh repo create <owner>/<repo> --public`).
2. Upload files (either via `git push` or via `gh api -X PUT repos/<owner>/<repo>/contents/<path> --input <payload.json>` when `git` is not installed).
3. Enable GitHub Pages on `main` (`/`):
   `gh api -X POST repos/<owner>/<repo>/pages -f "source[branch]=main" -f "source[path]=/"`
4. Verify `"status": "built"` and share `https://<owner>.github.io/<repo>/`.
