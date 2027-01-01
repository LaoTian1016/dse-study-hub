/* ==========================================================================
   State & Persistence Manager (LocalStorage)
   Tracks mastery per unit, skill accuracy, flashcards, past papers & mistakes
   ========================================================================== */
(function () {
  const STORAGE_KEY = "dse_study_hub_state_v1";

  function createDefaultState() {
    return {
      activeSubjectId: "chinese",
      darkMode: false,
      xp: 0,
      focusSessionsDone: 0,
      // unitProgress[unitId] = { score: 0..100, testedAt, attempts, studiedNotes, flashcardsKnown: [], pastPaperGrades: { qId: 'full'|'partial'|'miss' } }
      unitProgress: {},
      // skillStats[skillName] = { correct: number, total: number }
      skillStats: {},
      // mistakes[questionId] = { questionId, subjectId, unitId, wrongAnswer, addedAt }
      mistakes: {},
      lastDiagnosticReport: null
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return createDefaultState();
      const parsed = JSON.parse(raw);
      return Object.assign(createDefaultState(), parsed);
    } catch (e) {
      return createDefaultState();
    }
  }

  function saveState(state) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      // Ignore storage quota errors
    }
  }

  const state = loadState();

  window.DSE = window.DSE || {};
  window.DSE.store = {
    getState: function () {
      return state;
    },

    save: function () {
      saveState(state);
    },

    resetAll: function () {
      const fresh = createDefaultState();
      Object.keys(state).forEach(function (k) { delete state[k]; });
      Object.assign(state, fresh);
      saveState(state);
    },

    ensureUnit: function (unitId) {
      if (!state.unitProgress[unitId]) {
        state.unitProgress[unitId] = {
          score: null,
          testedAt: null,
          attempts: 0,
          studiedNotes: false,
          flashcardsKnown: [],
          pastPaperGrades: {}
        };
      }
      return state.unitProgress[unitId];
    },

    getMasteryLevel: function (unitId) {
      const up = state.unitProgress[unitId];
      if (!up || up.score === null || up.score === undefined) {
        return { key: "untested", label: "未測試", badgeClass: "badge-untested", fillClass: "fill-untested", score: null };
      }
      if (up.score < 50) {
        return { key: "weak", label: "急需重溫", badgeClass: "badge-weak", fillClass: "fill-weak", score: up.score };
      }
      if (up.score < 80) {
        return { key: "mid", label: "尚需鞏固", badgeClass: "badge-mid", fillClass: "fill-mid", score: up.score };
      }
      return { key: "strong", label: "掌握良好", badgeClass: "badge-strong", fillClass: "fill-strong", score: up.score };
    },

    recordQuestionResult: function (subjectId, unitId, question, isCorrect, userAnswerText) {
      const skill = question.skill || "綜合理解";
      if (!state.skillStats[skill]) {
        state.skillStats[skill] = { correct: 0, total: 0 };
      }
      state.skillStats[skill].total += 1;
      if (isCorrect) {
        state.skillStats[skill].correct += 1;
        state.xp += 10;
        if (state.mistakes[question.id]) {
          delete state.mistakes[question.id];
        }
      } else {
        state.mistakes[question.id] = {
          questionId: question.id,
          subjectId: subjectId,
          unitId: unitId,
          wrongAnswer: userAnswerText || "",
          addedAt: new Date().toISOString()
        };
      }
      saveState(state);
    },

    updateUnitScore: function (unitId, percentage) {
      const up = this.ensureUnit(unitId);
      up.score = Math.round(percentage);
      up.testedAt = new Date().toISOString();
      up.attempts += 1;
      saveState(state);
    },

    toggleFlashcardKnown: function (unitId, cardIdx, isKnown) {
      const up = this.ensureUnit(unitId);
      const idx = up.flashcardsKnown.indexOf(cardIdx);
      if (isKnown && idx === -1) {
        up.flashcardsKnown.push(cardIdx);
        state.xp += 5;
      } else if (!isKnown && idx !== -1) {
        up.flashcardsKnown.splice(idx, 1);
      }
      saveState(state);
    },

    gradePastPaper: function (subjectId, unitId, question, grade) {
      const up = this.ensureUnit(unitId);
      up.pastPaperGrades[question.id] = grade;
      if (grade === "full") {
        state.xp += 20;
        delete state.mistakes[question.id];
      } else if (grade === "partial") {
        state.xp += 10;
      } else if (grade === "miss") {
        state.mistakes[question.id] = {
          questionId: question.id,
          subjectId: subjectId,
          unitId: unitId,
          wrongAnswer: "自評未掌握（長短答真題）",
          addedAt: new Date().toISOString()
        };
      }
      saveState(state);
    },

    removeMistake: function (questionId) {
      if (state.mistakes[questionId]) {
        delete state.mistakes[questionId];
        state.xp += 15;
        saveState(state);
      }
    },

    addFocusSession: function () {
      state.focusSessionsDone += 1;
      state.xp += 30;
      saveState(state);
    }
  };
})();
