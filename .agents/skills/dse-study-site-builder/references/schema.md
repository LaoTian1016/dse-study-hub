# DSE Study Hub — Subject Module Schema & Integration Reference

Use this reference when adding a new subject to `dse-study-hub` or scaffolding a new multi-subject study site.

## 1. Folder Layout

```text
dse-study-hub/
├── index.html
├── styles/main.css
└── js/
    ├── state.js
    ├── app.js
    └── subjects/
        ├── registry.js
        ├── chinese/
        │   ├── texts-part1.js
        │   ├── texts-part2.js
        │   ├── reading-writing.js
        │   └── subject.js
        └── <new-subject>/          # e.g., maths/, english/, physics/
            ├── units-part1.js
            └── subject.js
```

## 2. Subject Registration Contract

Create `js/subjects/<subject-id>/subject.js` and call `window.DSE.registerSubject(...)`:

```js
(function () {
  window.DSE = window.DSE || {};

  window.DSE.registerSubject({
    id: "physics", // lowercase, unique
    name: "物理", // full display name
    shortName: "Phy",
    tagline: "核心課題一圖懶人包 ＋ 5** 概念陷阱題 ＋ DSE 歷年長題",
    groups: [
      { id: "heat-gas", title: "熱和氣體", subtitle: "溫度、比熱容量、氣體定律" },
      { id: "mechanics", title: "力和運動", subtitle: "運動學、牛頓定律、動量與能量" }
    ],
    units: [ /* array of Unit objects below */ ],
    pastPaperMatrix: {
      years: ["2018", "2019", "2020", "2021", "2022", "2023", "2024", "2025"],
      rows: [
        {
          unitId: "phy-01-heat",
          label: "1. 溫度與比熱容量",
          hits: { "2021": "混合計算", "2023": "潛熱實驗誤差", "2025": "熱傳遞概念" }
        }
      ]
    }
  });
})();
```

## 3. Unit Object Schema

Every unit inside `units: []` must follow this exact structure:

```js
{
  id: "phy-01-heat",              // globally unique
  indexLabel: "課題 01",
  group: "heat-gas",              // matches a group.id above
  title: "溫度、熱與內能",
  author: "必修部分・第一冊",       // subtitle / syllabus tag
  estMinutes: 12,
  dseYears: ["2019", "2021", "2023", "2025"],
  summary: "One-sentence high-level summary of the unit.",

  // Visual One-Page Cheat Sheet (rendered at the top of the unit)
  infographic: {
    core: "Main principle / master equation / central framework",
    branches: [
      {
        title: "① Branch Heading",
        items: ["Concise point 1", "Concise point 2", "Concise point 3"]
      },
      {
        title: "② Branch Heading",
        items: ["Concise point 1", "Concise point 2"]
      }
    ],
    takeaway: "一句點睛：The single most exam-critical mental anchor."
  },

  // Context & structured chunk-by-chunk notes
  background: "Why this topic matters in the exam and how students usually get tricked.",
  sections: [
    {
      heading: "第一部分：核心概念／公式拆解",
      classical: "Key formula, theorem, quote, or structured rule (clickable).",
      translation: "Plain-language explanation / step-by-step derivation (hidden until clicked).",
      analysis: "Deep exam insight: common logic traps, marking scheme expectations."
    }
  ],
  techniques: ["Exam technique or solving framework 1", "Technique 2"],
  traps: ["Frequent DSE mark-deduction trap 1", "Trap 2"],

  // Inline self-test key terms / formulas (supports 1-click Mask to Self-Test)
  vocab: [
    {
      word: "比熱容量 c",
      context: "E = m【c】ΔT（單位：J kg⁻¹ °C⁻¹）",
      meaning: "使 1 kg 物質溫度升高 1 °C 所需的能量",
      tip: "與「熱容量 C = mc」區分，計算題必檢查單位 g vs kg。",
      dseTag: "高頻陷阱"
    }
  ],

  // >= 4 high-difficulty 5** MCQs (globally unique id starting with "dq-")
  diagnosticQuestions: [
    {
      id: "dq-phy01-1",
      skill: "陳述甲乙判斷",
      yearTag: "5** 概念陷阱",
      stem: "細閱以下兩項陳述：\n陳述甲：...\n陳述乙：...",
      quote: "Optional formula / diagram caption / source excerpt",
      options: ["只有陳述甲正確", "只有陳述乙正確", "兩者皆正確", "兩者皆錯誤"],
      answer: 0, // 0-indexed
      explanation: "Clear, matter-of-fact explanation of why the answer is right and why traps fail."
    }
  ],

  // >= 2-3 high-difficulty 4-6 mark structured/long questions (unique id "pp-")
  // Must NOT duplicate the exact angle tested in diagnosticQuestions!
  pastPapers: [
    {
      id: "pp-phy01-2023",
      year: "2023",
      type: "long",
      marks: 5,
      skill: "實驗誤差分析",
      stem: "【2023 DSE 改編・5分】...",
      quote: "Optional givens / scenario data",
      rubric: [
        "【得分點 1（1分）】...",
        "【得分點 2（2分）】...",
        "【得分點 3（2分）】..."
      ],
      modelAnswer: "Full 5** reference answer."
    }
  ]
}
```

## 4. Wiring a New Subject into `index.html` & `registry.js`

1. Add `<script>` tags in `index.html` right before `<script src="js/app.js"></script>`:
   ```html
   <script src="js/subjects/physics/units-part1.js"></script>
   <script src="js/subjects/physics/subject.js"></script>
   ```
2. If the subject was listed in `window.DSE.upcomingSubjects` inside `js/subjects/registry.js`, remove its placeholder entry so it appears as an active pill in the top subject switcher.
3. In `js/app.js`, ensure `startPrescribedDiagnostic` (or the default diagnostic button) adapts gracefully to any active subject's first group or full unit list when `subject.id !== "chinese"`.
