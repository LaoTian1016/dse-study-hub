/* ==========================================================================
   Extensible Multi-Subject Registry
   Adding a new subject (English, Maths, CSD, Physics...) only requires
   creating a new file that calls window.DSE.registerSubject(subjectDef).
   ========================================================================== */
(function () {
  window.DSE = window.DSE || {};
  window.DSE.subjects = {};
  window.DSE.subjectOrder = [];
  window.DSE.chineseParts = {};

  // Upcoming subject placeholders shown in the top switcher
  window.DSE.upcomingSubjects = [
    { id: "english", name: "英國語文", shortName: "英文", note: "Reading / Writing / Listening / Speaking 模組" },
    { id: "maths", name: "數學", shortName: "數學", note: "Core 甲(1)、甲(2)、乙部＋歷年 MC／長題" },
    { id: "csd", name: "公民與社會發展", shortName: "公社", note: "三大主題＋資料回應題拆題框架" }
  ];

  window.DSE.registerSubject = function (subjectDef) {
    if (!subjectDef || !subjectDef.id) return;
    window.DSE.subjects[subjectDef.id] = subjectDef;
    if (!window.DSE.subjectOrder.includes(subjectDef.id)) {
      window.DSE.subjectOrder.push(subjectDef.id);
    }
  };

  window.DSE.getSubject = function (subjectId) {
    return window.DSE.subjects[subjectId] || window.DSE.subjects[window.DSE.subjectOrder[0]];
  };

  window.DSE.getUnit = function (subjectId, unitId) {
    const subj = window.DSE.getSubject(subjectId);
    if (!subj) return null;
    return subj.units.find(function (u) { return u.id === unitId; }) || null;
  };
})();
