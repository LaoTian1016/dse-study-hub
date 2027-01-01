/* ==========================================================================
   DSE 專注溫習室 — Simplified, Calm, 濃老師教室-Style Controller
   ========================================================================== */
(function () {
  const store = window.DSE.store;

  const ui = {
    view: "dashboard", // dashboard | diagnostic | quiz | report | unit | pastpapers | mistakes
    filterLevel: "all",
    activeUnitId: null,
    activeUnitTab: "notes", // notes | pastpapers
    expandedTrans: {},
    vocabHideMeaning: false,
    vocabRevealed: {},
    quiz: null, // { title, mode, questions, idx, answered, selectedOpt, results }
    ppYearFilter: "all",
    ppTypeFilter: "all",
    ppRandomId: null,
    revealedRubrics: {},
    rubricChecks: {}, // { qid: { idx: true } }
    draftAnswers: {},
    // Focus timer
    timerPresets: [5, 15, 25],
    timerPresetIdx: 1,
    timerSecondsLeft: 15 * 60,
    timerRunning: false,
    timerInterval: null
  };

  function esc(str) {
    if (str === null || str === undefined) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function formatHighlight(text) {
    return esc(text).replace(/【([^】]+)】/g, "<mark>$1</mark>");
  }

  function getActiveSubject() {
    return window.DSE.getSubject(store.getState().activeSubjectId);
  }

  function findQuestionById(subject, questionId) {
    for (let i = 0; i < subject.units.length; i++) {
      const u = subject.units[i];
      const dq = (u.diagnosticQuestions || []).find(function (q) { return q.id === questionId; });
      if (dq) return { kind: "mcq", unit: u, question: dq };
      const pp = (u.pastPapers || []).find(function (q) { return q.id === questionId; });
      if (pp) return { kind: "pastpaper", unit: u, question: pp };
    }
    return null;
  }

  function showToast(msg) {
    const box = document.getElementById("toast-container");
    if (!box) return;
    const el = document.createElement("div");
    el.className = "toast";
    el.textContent = msg;
    box.appendChild(el);
    setTimeout(function () {
      if (el.parentNode) el.parentNode.removeChild(el);
    }, 2600);
  }

  function openModal(html) {
    const backdrop = document.getElementById("modal-backdrop");
    document.getElementById("modal-card").innerHTML = html;
    backdrop.classList.remove("hidden");
  }

  function closeModal() {
    document.getElementById("modal-backdrop").classList.add("hidden");
  }

  /* ------------------------------------------------------------------------
     Focus Timer
     ------------------------------------------------------------------------ */
  function updateTimerDisplay() {
    const m = Math.floor(ui.timerSecondsLeft / 60);
    const s = ui.timerSecondsLeft % 60;
    const disp = document.getElementById("timer-display");
    const dot = document.getElementById("timer-dot");
    const toggleBtn = document.getElementById("timer-toggle-btn");
    const presetBtn = document.getElementById("timer-preset-btn");

    if (disp) disp.textContent = String(m).padStart(2, "0") + ":" + String(s).padStart(2, "0");
    if (dot) dot.classList.toggle("running", ui.timerRunning);
    if (toggleBtn) toggleBtn.textContent = ui.timerRunning ? "暫停" : "開始";
    if (presetBtn) presetBtn.textContent = ui.timerPresets[ui.timerPresetIdx] + "分";
  }

  function toggleTimer() {
    if (ui.timerRunning) {
      clearInterval(ui.timerInterval);
      ui.timerRunning = false;
      updateTimerDisplay();
      return;
    }
    if (ui.timerSecondsLeft <= 0) {
      ui.timerSecondsLeft = ui.timerPresets[ui.timerPresetIdx] * 60;
    }
    ui.timerRunning = true;
    updateTimerDisplay();
    ui.timerInterval = setInterval(function () {
      ui.timerSecondsLeft -= 1;
      if (ui.timerSecondsLeft <= 0) {
        clearInterval(ui.timerInterval);
        ui.timerRunning = false;
        ui.timerSecondsLeft = ui.timerPresets[ui.timerPresetIdx] * 60;
        store.addFocusSession();
        showToast("🎉 專注時段完成！+30 XP，休息 2 分鐘再戰");
        render();
      }
      updateTimerDisplay();
    }, 1000);
  }

  function cycleTimerPreset() {
    if (ui.timerRunning) {
      clearInterval(ui.timerInterval);
      ui.timerRunning = false;
    }
    ui.timerPresetIdx = (ui.timerPresetIdx + 1) % ui.timerPresets.length;
    ui.timerSecondsLeft = ui.timerPresets[ui.timerPresetIdx] * 60;
    updateTimerDisplay();
    showToast("專注計時切換至 " + ui.timerPresets[ui.timerPresetIdx] + " 分鐘");
  }

  /* ------------------------------------------------------------------------
     Topbar
     ------------------------------------------------------------------------ */
  function renderTopbar() {
    const state = store.getState();
    const switcher = document.getElementById("subject-switcher");
    let html = "";

    window.DSE.subjectOrder.forEach(function (id) {
      const s = window.DSE.subjects[id];
      const active = id === state.activeSubjectId ? " active" : "";
      html += '<button class="subject-pill' + active + '" data-subject-id="' + esc(id) + '">' + esc(s.name) + "</button>";
    });

    window.DSE.upcomingSubjects.forEach(function (u) {
      html += '<button class="subject-pill upcoming" data-upcoming-id="' + esc(u.id) + '">+ ' + esc(u.shortName) + "</button>";
    });
    switcher.innerHTML = html;

    const mistakeCount = Object.keys(state.mistakes || {}).length;
    const badge = document.getElementById("mistakes-badge");
    if (badge) {
      badge.textContent = mistakeCount;
      badge.classList.toggle("hidden", mistakeCount === 0);
    }

    document.querySelectorAll("#main-nav .nav-tab").forEach(function (btn) {
      const v = btn.getAttribute("data-view");
      const isMatch =
        v === ui.view ||
        (v === "diagnostic" && (ui.view === "quiz" || ui.view === "report")) ||
        (v === "dashboard" && ui.view === "unit");
      btn.classList.toggle("active", isMatch);
    });

    document.body.classList.toggle("dark", !!state.darkMode);
    const themeBtn = document.getElementById("theme-toggle-btn");
    if (themeBtn) themeBtn.textContent = state.darkMode ? "☀" : "☾";
  }

  /* ------------------------------------------------------------------------
     View 1: Simplified Dashboard (溫習地圖)
     ------------------------------------------------------------------------ */
  function renderDashboard(subject) {
    const state = store.getState();
    const units = subject.units;

    let testedCount = 0;
    let totalScore = 0;
    let weakUnits = [];
    let midUnits = [];
    let untestedUnits = [];

    units.forEach(function (u) {
      const m = store.getMasteryLevel(u.id);
      if (m.score !== null) {
        testedCount += 1;
        totalScore += m.score;
        if (m.key === "weak") weakUnits.push({ unit: u, score: m.score });
        if (m.key === "mid") midUnits.push({ unit: u, score: m.score });
      } else {
        untestedUnits.push(u);
      }
    });

    weakUnits.sort(function (a, b) { return a.score - b.score; });
    midUnits.sort(function (a, b) { return a.score - b.score; });
    const avgScore = testedCount > 0 ? Math.round(totalScore / testedCount) : null;
    const mistakeCount = Object.keys(state.mistakes || {}).length;

    let heroHtml = "";
    if (testedCount === 0) {
      heroHtml = `
        <section class="hero-action">
          <div>
            <div class="hero-tag">🔥 DSE 5** 奪星難度・陳述甲乙／複合判斷／跨篇辨析</div>
            <h1 class="hero-title">開始 12 篇範文 5** 診斷測試（36 題・零重複）</h1>
            <p class="hero-desc">每篇範文配 4 題高階選擇 ＋ 3 題 4–6 分長問答（全站共 44 題長問答）。可先全測摸底，或直接點擊下方任一篇開始。</p>
          </div>
          <div class="hero-buttons">
            <button class="btn btn-white" data-action="start-prescribed-std">🎯 開始 36 題 5** 摸底</button>
            <button class="btn btn-white-outline" data-action="go-view" data-view="pastpapers">✍️ 刷 44 題長問答</button>
          </div>
        </section>
      `;
    } else {
      let recUnit = weakUnits[0] ? weakUnits[0].unit : midUnits[0] ? midUnits[0].unit : untestedUnits[0] || units[0];
      const recM = store.getMasteryLevel(recUnit.id);
      const recInfo = recM.score !== null ? "目前掌握度 " + recM.score + "%（" + recM.label + "）" : "尚未測試此部分";

      heroHtml = `
        <section class="hero-action">
          <div>
            <div class="hero-tag">⚡ 建議下一步</div>
            <h1 class="hero-title">先溫：${esc(recUnit.title)}</h1>
            <p class="hero-desc">${esc(recInfo)}・內含「一圖懶人包」＋濃老師式完整筆記（約 ${recUnit.estMinutes} 分鐘）。</p>
          </div>
          <div class="hero-buttons">
            <button class="btn btn-white" data-action="open-unit" data-unit-id="${esc(recUnit.id)}">📖 進入溫習 →</button>
            <button class="btn btn-white-outline" data-action="go-view" data-view="diagnostic">🎯 再做診斷</button>
          </div>
        </section>
      `;
    }

    const statusStrip = `
      <div class="status-strip">
        <div class="status-items">
          <span>已診斷 <strong>${testedCount}/${units.length}</strong></span>
          <span>平均掌握 <strong>${avgScore !== null ? avgScore + "%" : "未測"}</strong></span>
          <span>錯題本 <strong>${mistakeCount}</strong> 題</span>
          <span>專注積分 <strong>${state.xp} XP</strong></span>
        </div>
        <button class="btn btn-secondary btn-sm" data-action="confirm-reset">重設進度</button>
      </div>
    `;

    const filters = [
      { key: "all", label: "全部" },
      { key: "weak", label: "🔴 急需重溫" },
      { key: "mid", label: "🟡 尚需鞏固" },
      { key: "strong", label: "🟢 掌握良好" },
      { key: "untested", label: "⚪ 未測" }
    ];

    let filterHtml = '<div class="filter-bar" id="units-anchor"><div class="filter-pills">';
    filters.forEach(function (f) {
      filterHtml += '<button class="filter-pill' + (ui.filterLevel === f.key ? " active" : "") + '" data-filter="' + f.key + '">' + f.label + "</button>";
    });
    filterHtml += "</div></div>";

    let groupsHtml = "";
    subject.groups.forEach(function (g) {
      const groupUnits = units.filter(function (u) {
        if (u.group !== g.id) return false;
        if (ui.filterLevel === "all") return true;
        return store.getMasteryLevel(u.id).key === ui.filterLevel;
      });
      if (groupUnits.length === 0) return;

      groupsHtml += `
        <section class="module-section">
          <div class="module-header">
            <h2 class="module-title">${esc(g.title)}</h2>
            <span class="module-subtitle">${esc(g.subtitle)}</span>
          </div>
          <div class="units-grid">
      `;

      groupUnits.forEach(function (u) {
        const m = store.getMasteryLevel(u.id);
        const pct = m.score !== null ? m.score : 0;
        const badgeText = m.score !== null ? m.label + " " + m.score + "%" : "未測";
        const qCount = (u.diagnosticQuestions || []).length;

        groupsHtml += `
          <article class="unit-card level-${m.key}" data-action="open-unit" data-unit-id="${esc(u.id)}">
            <div class="unit-card-top">
              <div>
                <h3 class="unit-title">${esc(u.title)}</h3>
                <div class="unit-author">${esc(u.author)}</div>
              </div>
              <span class="mastery-badge ${m.badgeClass}">${badgeText}</span>
            </div>

            <div class="progress-track">
              <div class="progress-fill ${m.fillClass}" style="width:${m.score !== null ? Math.max(8, pct) : 0}%"></div>
            </div>

            <div class="unit-card-footer">
              <span>一圖懶人包・約 ${u.estMinutes} 分鐘</span>
              <button class="btn btn-secondary btn-sm" data-action="start-unit-diag" data-unit-id="${esc(u.id)}">🎯 測 ${qCount} 題</button>
            </div>
          </article>
        `;
      });

      groupsHtml += "</div></section>";
    });

    if (!groupsHtml) {
      groupsHtml = '<div class="empty-state"><p>此分類下暫無單元，點「全部」查看全部內容。</p></div>';
    }

    return heroHtml + statusStrip + filterHtml + groupsHtml;
  }

  /* ------------------------------------------------------------------------
     View 2: Diagnostic Center (加量：每篇 3–4 題，側重課文理解)
     ------------------------------------------------------------------------ */
  function renderDiagnosticCenter(subject) {
    const state = store.getState();
    const lastBtn = state.lastDiagnosticReport
      ? '<button class="btn btn-secondary btn-sm" data-action="go-view" data-view="report">📊 查看上次報告</button>'
      : "";

    let checkboxes = "";
    subject.units.forEach(function (u) {
      const m = store.getMasteryLevel(u.id);
      const qCount = (u.diagnosticQuestions || []).length;
      checkboxes += `
        <label class="unit-check-item">
          <input type="checkbox" class="custom-diag-check" value="${esc(u.id)}" />
          <span>${esc(u.title)} <small style="color:var(--text-muted)">(${qCount}題・${m.score !== null ? m.score + "%" : "未測"})</small></span>
        </label>
      `;
    });

    return `
      <div class="module-header">
        <div>
          <h1 class="module-title" style="font-size:22px;">🎯 診斷測試中心（側重課文理解與論證邏輯）</h1>
          <span class="module-subtitle">每篇範文至少 3–4 題（75% 課文理解＋25% 字詞句式）；長測驗支援隨時提前結算</span>
        </div>
        ${lastBtn}
      </div>

      <div class="scope-grid">
        <div class="scope-card" data-action="start-prescribed-std">
          <div class="unit-author">推薦・約 12 分鐘</div>
          <h3 class="unit-title">12 篇範文標準摸底（36 題）</h3>
          <p class="unit-author" style="margin:0;">每篇精選 3 題（以課文理解為主），準確判斷 12 篇掌握度。</p>
          <div style="margin-top:auto;padding-top:8px;"><span class="btn btn-primary btn-sm">開始 36 題測試 →</span></div>
        </div>

        <div class="scope-card" data-action="start-prescribed-deep">
          <div class="unit-author">完整深度・約 16 分鐘</div>
          <h3 class="unit-title">12 篇範文全題庫測試（48 題）</h3>
          <p class="unit-author" style="margin:0;">每篇完整 4 題全覆蓋，適合想一次徹底摸清盲點。</p>
          <div style="margin-top:auto;padding-top:8px;"><span class="btn btn-secondary btn-sm">開始 48 題測試 →</span></div>
        </div>

        <div class="scope-card" data-action="start-weak-diag">
          <div class="unit-author">針對補底・約 6–10 分鐘</div>
          <h3 class="unit-title">專攻未測或弱項單元</h3>
          <p class="unit-author" style="margin:0;">自動挑出未測或低於 70% 的單元，每單元出 3–4 題。</p>
          <div style="margin-top:auto;padding-top:8px;"><span class="btn btn-secondary btn-sm">開始弱項測試 →</span></div>
        </div>
      </div>

      <section class="card">
        <h3 style="margin:0 0 6px;">或：自選指定單元測試（每篇 4 題・每篇約 3 分鐘）</h3>
        <div class="unit-checkbox-grid">${checkboxes}</div>
        <button class="btn btn-primary" data-action="start-custom-diag">開始自選單元測試 →</button>
      </section>
    `;
  }

  /* ------------------------------------------------------------------------
     Quiz Builders & Runner
     ------------------------------------------------------------------------ */
  function launchQuiz(title, mode, items) {
    // Deduplicate strictly by question ID so no question ever repeats
    const seen = {};
    const uniqueItems = (items || []).filter(function (q) {
      if (!q || !q.id || seen[q.id]) return false;
      seen[q.id] = true;
      return true;
    });
    if (uniqueItems.length === 0) {
      showToast("沒有符合條件的題目");
      return;
    }
    ui.quiz = {
      title: title,
      mode: mode,
      questions: uniqueItems,
      idx: 0,
      answered: false,
      selectedOpt: null,
      results: []
    };
    ui.view = "quiz";
    render();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function startPrescribedDiagnostic(subject, perUnitCount) {
    const items = [];
    subject.units
      .filter(function (u) { return u.group === "prescribed"; })
      .forEach(function (u) {
        const qs = u.diagnosticQuestions || [];
        // Prioritize comprehension questions when taking 3 of 4
        const selected = perUnitCount === 3 && qs.length >= 4
          ? [qs[1], qs[2], qs[3]] // 3 comprehension-heavy questions!
          : qs.slice(0, perUnitCount);
        selected.forEach(function (q) {
          items.push(Object.assign({ unitId: u.id, unitTitle: u.title }, q));
        });
      });
    const label = perUnitCount === 3
      ? "12 篇範文標準診斷（36 題・課文理解為主）"
      : "12 篇範文深度全測（48 題）";
    launchQuiz(label, "full", items);
  }

  function startWeakDiagnostic(subject) {
    const items = [];
    subject.units.forEach(function (u) {
      const m = store.getMasteryLevel(u.id);
      if (m.score === null || m.score < 70) {
        (u.diagnosticQuestions || []).forEach(function (q) {
          items.push(Object.assign({ unitId: u.id, unitTitle: u.title }, q));
        });
      }
    });
    if (items.length === 0) {
      showToast("所有單元已達標，改為 12 篇標準複測");
      startPrescribedDiagnostic(subject, 3);
      return;
    }
    launchQuiz("弱項／未測單元重點測試", "full", items.slice(0, 20));
  }

  function startUnitDiagnostic(subject, unitId) {
    const u = window.DSE.getUnit(subject.id, unitId);
    if (!u || !u.diagnosticQuestions) return;
    const items = u.diagnosticQuestions.map(function (q) {
      return Object.assign({ unitId: u.id, unitTitle: u.title }, q);
    });
    launchQuiz(u.title + "（" + items.length + " 題診斷）", "unit", items);
  }

  function startMistakesQuiz(subject) {
    const state = store.getState();
    const items = [];
    Object.keys(state.mistakes || {}).forEach(function (qid) {
      const found = findQuestionById(subject, qid);
      if (found && found.kind === "mcq") {
        items.push(Object.assign({ unitId: found.unit.id, unitTitle: found.unit.title }, found.question));
      }
    });
    if (items.length === 0) {
      showToast("目前沒有待重做的選擇題錯題");
      return;
    }
    launchQuiz("錯題本重刷訓練", "mistakes", items);
  }

  function renderQuizRunner() {
    const qz = ui.quiz;
    if (!qz) return "";
    const cur = qz.questions[qz.idx];
    const total = qz.questions.length;
    const pct = Math.round(((qz.idx + (qz.answered ? 1 : 0)) / total) * 100);
    const keys = ["A", "B", "C", "D"];

    let optionsHtml = '<div class="options-list">';
    cur.options.forEach(function (opt, i) {
      let cls = "option-btn";
      if (qz.answered) {
        if (i === cur.answer) cls += " correct";
        else if (i === qz.selectedOpt) cls += " wrong";
      }
      optionsHtml += `
        <button class="${cls}" data-action="answer-opt" data-opt="${i}" ${qz.answered ? "disabled" : ""}>
          <span class="option-key">${keys[i]}</span>
          <span>${esc(opt)}</span>
        </button>
      `;
    });
    optionsHtml += "</div>";

    let feedbackHtml = "";
    if (qz.answered) {
      const isRight = qz.selectedOpt === cur.answer;
      feedbackHtml = `
        <div class="explanation-box ${isRight ? "is-correct" : "is-wrong"}">
          <strong>${isRight ? "✅ 答對了 (+10 XP)" : "❌ 正確答案為 " + keys[cur.answer] + "（已入錯題本）"}</strong>
          <div style="margin-top:5px;">${esc(cur.explanation)}</div>
        </div>
        <div style="margin-top:14px;display:flex;justify-content:flex-end;">
          <button class="btn btn-primary" data-action="next-question">
            ${qz.idx + 1 < total ? "下一題 →" : "查看掌握度報告 →"}
          </button>
        </div>
      `;
    }

    const canEarlyFinish = qz.results.length >= 1 && qz.idx + 1 < total;

    return `
      <div class="quiz-shell">
        <div class="quiz-progress-row">
          <span>${esc(qz.title)}</span>
          <span>第 ${qz.idx + 1} / ${total} 題</span>
        </div>
        <div class="progress-track" style="margin-bottom:16px;">
          <div class="progress-fill fill-strong" style="width:${pct}%"></div>
        </div>

        <div class="quiz-card">
          <div class="question-badges">
            <span class="q-badge">${esc(cur.unitTitle)}</span>
            <span class="q-badge q-badge-skill">${esc(cur.skill || "課文理解")}</span>
            ${cur.yearTag ? '<span class="q-badge q-badge-year">' + esc(cur.yearTag) + "</span>" : ""}
          </div>

          <p class="question-stem">${esc(cur.stem)}</p>
          ${cur.quote ? '<div class="question-quote">' + esc(cur.quote) + "</div>" : ""}

          ${optionsHtml}
          ${feedbackHtml}
        </div>

        <div style="margin-top:14px;display:flex;justify-content:center;gap:10px;flex-wrap:wrap;">
          ${canEarlyFinish ? '<button class="btn btn-secondary btn-sm" data-action="finish-quiz-early">📊 提前結算已答的 ' + qz.results.length + " 題</button>" : ""}
          <button class="btn btn-secondary btn-sm" data-action="go-view" data-view="dashboard">暫時返回首頁</button>
        </div>
      </div>
    `;
  }

  function finishQuiz(subject) {
    const qz = ui.quiz;
    if (!qz || qz.results.length === 0) {
      ui.quiz = null;
      ui.view = "dashboard";
      render();
      return;
    }

    const perUnit = {};
    const perSkill = {};
    let totalCorrect = 0;

    qz.results.forEach(function (r) {
      if (r.isCorrect) totalCorrect += 1;
      if (!perUnit[r.unitId]) {
        perUnit[r.unitId] = { unitId: r.unitId, unitTitle: r.unitTitle, correct: 0, total: 0 };
      }
      perUnit[r.unitId].total += 1;
      if (r.isCorrect) perUnit[r.unitId].correct += 1;

      if (!perSkill[r.skill]) perSkill[r.skill] = { correct: 0, total: 0 };
      perSkill[r.skill].total += 1;
      if (r.isCorrect) perSkill[r.skill].correct += 1;
    });

    const unitBreakdown = Object.keys(perUnit).map(function (uid) {
      const item = perUnit[uid];
      const pct = Math.round((item.correct / item.total) * 100);
      if (qz.mode !== "mistakes") {
        store.updateUnitScore(uid, pct);
      }
      return { unitId: uid, unitTitle: item.unitTitle, correct: item.correct, total: item.total, pct: pct };
    });

    unitBreakdown.sort(function (a, b) { return a.pct - b.pct; });

    const report = {
      title: qz.title,
      completedAt: new Date().toLocaleString("zh-HK"),
      totalCorrect: totalCorrect,
      totalQuestions: qz.results.length,
      overallPct: Math.round((totalCorrect / qz.results.length) * 100),
      unitBreakdown: unitBreakdown,
      skillBreakdown: perSkill
    };

    store.getState().lastDiagnosticReport = report;
    store.save();
    ui.quiz = null;
    ui.view = "report";
    render();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function renderReport(subject) {
    const report = store.getState().lastDiagnosticReport;
    if (!report) {
      return '<div class="empty-state"><p>尚未有診斷報告</p><button class="btn btn-primary" data-action="go-view" data-view="diagnostic">前往測試</button></div>';
    }

    let skillBars = "";
    Object.keys(report.skillBreakdown || {}).forEach(function (sk) {
      const s = report.skillBreakdown[sk];
      const p = Math.round((s.correct / s.total) * 100);
      const cls = p < 50 ? "fill-weak" : p < 80 ? "fill-mid" : "fill-strong";
      skillBars += `
        <div class="skill-row">
          <span>${esc(sk)}</span>
          <div class="progress-track"><div class="progress-fill ${cls}" style="width:${Math.max(8, p)}%"></div></div>
          <strong>${p}%</strong>
        </div>
      `;
    });

    let unitRows = "";
    report.unitBreakdown.forEach(function (u) {
      const m = store.getMasteryLevel(u.unitId);
      unitRows += `
        <div class="pastpaper-item" style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:14px 16px;margin-bottom:10px;">
          <div>
            <span class="mastery-badge ${m.badgeClass}" style="margin-right:8px;">${m.label} ${u.pct}%</span>
            <strong>${esc(u.unitTitle)}</strong>
            <span style="font-size:13px;color:var(--text-muted);margin-left:6px;">(${u.correct}/${u.total} 題)</span>
          </div>
          <button class="btn btn-primary btn-sm" data-action="open-unit" data-unit-id="${esc(u.unitId)}">📖 溫習這部分 →</button>
        </div>
      `;
    });

    return `
      <div class="reading-shell">
        <section class="hero-action">
          <div>
            <div class="hero-tag">📊 診斷報告・${esc(report.completedAt)}</div>
            <h1 class="hero-title">${esc(report.title)}：${report.totalCorrect} / ${report.totalQuestions}（${report.overallPct}%）</h1>
            <p class="hero-desc">下方已由最弱排到最強，點任意一篇即可查看「一圖懶人包＋完整筆記」。</p>
          </div>
          <div class="hero-buttons">
            <button class="btn btn-white" data-action="go-view" data-view="dashboard">🗺️ 返回溫習地圖</button>
            <button class="btn btn-white-outline" data-action="go-view" data-view="mistakes">📌 查看錯題</button>
          </div>
        </section>

        <div class="card" style="margin-bottom:20px;">
          <h3 style="margin:0 0 12px;font-size:15px;">能力分項準確率</h3>
          ${skillBars}
        </div>

        <h2 class="module-title" style="margin-bottom:12px;">各部分掌握程度（自由揀選溫習次序）</h2>
        ${unitRows}
      </div>
    `;
  }

  /* ------------------------------------------------------------------------
     View 3: Simplified Unit Workspace (濃老師教室模式：一圖懶人包＋完整筆記)
     ------------------------------------------------------------------------ */
  function renderUnitWorkspace(subject) {
    const unit = window.DSE.getUnit(subject.id, ui.activeUnitId);
    if (!unit) return renderDashboard(subject);

    const m = store.getMasteryLevel(unit.id);
    const up = store.ensureUnit(unit.id);
    const qCount = (unit.diagnosticQuestions || []).length;

    const bodyHtml = ui.activeUnitTab === "notes"
      ? renderNongTeacherNotes(unit)
      : renderUnitPastPapers(unit, up);

    return `
      <div class="reading-shell">
        <div class="workspace-header">
          <div>
            <button class="breadcrumb-btn" data-action="go-view" data-view="dashboard">← 返回溫習地圖</button>
            <h1 class="workspace-title">${esc(unit.title)}</h1>
            <div class="unit-author" style="font-size:13.5px;">${esc(unit.author)} ・ 曾考 DSE ${esc((unit.dseYears || []).join(" / "))}</div>
          </div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <span class="mastery-badge ${m.badgeClass}" style="padding:5px 11px;">
              ${m.score !== null ? m.label + " " + m.score + "%" : "未測"}
            </span>
            <button class="btn btn-primary btn-sm" data-action="start-unit-diag" data-unit-id="${esc(unit.id)}">🎯 本篇測驗（${qCount} 題）</button>
          </div>
        </div>

        <div class="segment-tabs">
          <button class="segment-tab ${ui.activeUnitTab === "notes" ? "active" : ""}" data-unit-tab="notes">🗺️ 一圖懶人包與完整筆記</button>
          <button class="segment-tab ${ui.activeUnitTab === "pastpapers" ? "active" : ""}" data-unit-tab="pastpapers">📜 DSE 歷年真題（${(unit.pastPapers || []).length} 題）</button>
        </div>

        ${bodyHtml}
      </div>
    `;
  }

  function renderNongTeacherNotes(unit) {
    const info = unit.infographic;
    let infographicHtml = "";
    if (info) {
      const branchesHtml = (info.branches || []).map(function (b) {
        const lis = (b.items || []).map(function (it) { return "<li>" + esc(it) + "</li>"; }).join("");
        return `
          <div class="branch-card">
            <h4 class="branch-title">${esc(b.title)}</h4>
            <ul class="branch-list">${lis}</ul>
          </div>
        `;
      }).join("");

      infographicHtml = `
        <section class="infographic-board">
          <div class="infographic-head">
            <div class="infographic-kicker">🗺️ 一圖懶人包・一分鐘睇通全篇邏輯鏈</div>
            <div class="infographic-core">${esc(info.core)}</div>
          </div>
          <div class="infographic-branches">${branchesHtml}</div>
          <div class="infographic-takeaway">💡 ${esc(info.takeaway)}</div>
        </section>
      `;
    }

    // Background
    const bgHtml = unit.background ? `
      <section class="note-section">
        <h2 class="note-section-title">① 背景與情感之錨（點解作者要寫這篇？）</h2>
        <div class="note-bg-box">${esc(unit.background)}</div>
      </section>
    ` : "";

    // Chunk-by-chunk detailed notes
    const chunksHtml = (unit.sections || []).map(function (sec, idx) {
      const key = unit.id + "-sec-" + idx;
      const open = !!ui.expandedTrans[key];
      return `
        <div class="chunk-card">
          <h3 class="chunk-heading">${esc(sec.heading)}</h3>
          <div class="chunk-quote" data-action="toggle-trans" data-trans-key="${key}">
            ${esc(sec.classical)}
            <div><span class="chunk-trans-toggle">${open ? "▲ 收合白話語譯" : "▼ 點擊核對白話語譯"}</span></div>
          </div>
          ${open ? '<div class="chunk-translation"><strong>白話語譯：</strong>' + esc(sec.translation) + "</div>" : ""}
          <div class="chunk-analysis">${esc(sec.analysis)}</div>
        </div>
      `;
    }).join("");

    // Techniques & Traps
    const techLis = (unit.techniques || []).map(function (t) { return "<li>" + esc(t) + "</li>"; }).join("");
    const trapLis = (unit.traps || []).map(function (t) { return "<li>" + esc(t) + "</li>"; }).join("");

    // Inline Self-Test Vocab Table
    const vocabRows = (unit.vocab || []).map(function (v, idx) {
      const vKey = unit.id + "-v-" + idx;
      const hiddenNow = ui.vocabHideMeaning && !ui.vocabRevealed[vKey];
      return `
        <tr>
          <td class="vocab-word">${esc(v.word)}</td>
          <td class="vocab-context">${formatHighlight(v.context)}</td>
          <td>
            ${hiddenNow
              ? '<button class="vocab-mask" data-action="reveal-vocab" data-vkey="' + vKey + '">點擊顯示解釋</button>'
              : "<strong>" + esc(v.meaning) + '</strong><div style="font-size:12.5px;color:var(--text-muted);margin-top:2px;">' + esc(v.tip) + "</div>"}
          </td>
        </tr>
      `;
    }).join("");

    const qCount = (unit.diagnosticQuestions || []).length;

    return `
      ${infographicHtml}
      ${bgHtml}

      <section class="note-section">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
          <h2 class="note-section-title" style="margin:0;">② 逐段切餅精讀（脈絡＋濃老師拆解）</h2>
          <button class="btn btn-secondary btn-sm" data-action="toggle-all-trans" data-unit-id="${esc(unit.id)}">全部展開／收合語譯</button>
        </div>
        ${chunksHtml}
      </section>

      <section class="note-section">
        <h2 class="note-section-title">③ 手法歸納與考評紅線</h2>
        <div class="two-col-notes">
          <div class="note-list-box">
            <h4>✨ 必考寫作／說理手法</h4>
            <ul>${techLis}</ul>
          </div>
          <div class="note-list-box">
            <h4>⚠️ 常見失分陷阱</h4>
            <ul>${trapLis}</ul>
          </div>
        </div>
      </section>

      <section class="note-section">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;flex-wrap:wrap;gap:8px;">
          <h2 class="note-section-title" style="margin:0;">④ 高頻字詞速查（整合自測）</h2>
          <button class="btn btn-secondary btn-sm" data-action="toggle-vocab-mask">
            ${ui.vocabHideMeaning ? "👁️ 顯示全部解釋" : "🙈 遮蓋解釋自測"}
          </button>
        </div>
        <table class="vocab-table">
          <thead><tr><th>字詞</th><th>原文語境</th><th>詞義與考點</th></tr></thead>
          <tbody>${vocabRows}</tbody>
        </table>
      </section>

      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;padding-top:8px;">
        <button class="btn btn-secondary" data-unit-tab="pastpapers">📜 去做本篇 DSE 真題</button>
        <button class="btn btn-primary" data-action="start-unit-diag" data-unit-id="${esc(unit.id)}">🎯 溫完了！立刻測 ${qCount} 題更新掌握度 →</button>
      </div>
    `;
  }

  function renderPastPaperCard(unit, q, up) {
    const revealed = !!ui.revealedRubrics[q.id];
    const grade = up && up.pastPaperGrades ? up.pastPaperGrades[q.id] : null;
    const gradeLabels = { full: "✅ 已掌握", partial: "🟡 部分得分", miss: "🔴 待重溫" };
    const checks = ui.rubricChecks[q.id] || {};
    const rubricArr = q.rubric || [];
    let checkedCount = 0;
    rubricArr.forEach(function (_, idx) { if (checks[idx]) checkedCount += 1; });

    const checklistHtml = rubricArr.map(function (r, idx) {
      const isChecked = !!checks[idx];
      return `
        <label class="rubric-check-item ${isChecked ? "checked" : ""}">
          <input type="checkbox" data-rubric-qid="${esc(q.id)}" data-rubric-idx="${idx}" ${isChecked ? "checked" : ""} />
          <span>${esc(r)}</span>
        </label>
      `;
    }).join("");

    return `
      <article class="pastpaper-item">
        <div class="question-badges" style="justify-content:space-between;align-items:center;">
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <span class="q-badge q-badge-year">DSE ${esc(q.year)}</span>
            <span class="q-badge">${esc(unit.title)}</span>
            <span class="q-badge q-badge-skill">${esc(q.skill || "長問答")}・${q.marks} 分</span>
          </div>
          ${grade ? '<span class="q-badge">' + gradeLabels[grade] + "</span>" : ""}
        </div>

        <p class="question-stem" style="font-size:15.5px;margin-bottom:10px;">${esc(q.stem)}</p>
        ${q.quote ? '<div class="question-quote" style="font-size:15.5px;">' + esc(q.quote) + "</div>" : ""}

        <textarea class="answer-textarea" data-draft-qid="${esc(q.id)}" placeholder="先按得分點寫下你的論點與原文例證（建議每分寫 1 個完整論點）...">${esc(ui.draftAnswers[q.id] || "")}</textarea>

        <button class="btn btn-primary btn-sm" data-action="toggle-rubric" data-qid="${esc(q.id)}">
          ${revealed ? "收合評分準則" : "👀 核對評分要點與 5** 範答"}
        </button>

        ${revealed ? `
          <div class="rubric-box">
            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;">
              <strong>📋 逐點自評核對（勾選你答中的得分點）：</strong>
              <span style="font-size:13px;font-weight:700;color:var(--primary);">已命中 ${checkedCount} / ${rubricArr.length} 項得分點</span>
            </div>
            <div class="rubric-checklist">${checklistHtml}</div>
            <div style="margin-top:12px;padding-top:10px;border-top:1px dashed var(--border-strong);">
              <strong>✍️ 5** 參考範答：</strong>
              <div style="margin-top:4px;white-space:pre-line;">${esc(q.modelAnswer)}</div>
            </div>
            <div style="margin-top:12px;display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
              <button class="btn btn-success btn-sm" data-action="grade-pp" data-unit-id="${esc(unit.id)}" data-qid="${esc(q.id)}" data-grade="full">✅ 完全掌握 (+20 XP)</button>
              <button class="btn btn-secondary btn-sm" data-action="grade-pp" data-unit-id="${esc(unit.id)}" data-qid="${esc(q.id)}" data-grade="partial">🟡 部分得分 (+10 XP)</button>
              <button class="btn btn-warning btn-sm" data-action="grade-pp" data-unit-id="${esc(unit.id)}" data-qid="${esc(q.id)}" data-grade="miss">🔴 未掌握・入錯題本</button>
            </div>
          </div>
        ` : ""}
      </article>
    `;
  }

  function renderUnitPastPapers(unit, up) {
    let html = (unit.pastPapers || []).map(function (q) {
      return renderPastPaperCard(unit, q, up);
    }).join("");

    html += `
      <div style="margin-top:14px;display:flex;justify-content:space-between;flex-wrap:wrap;gap:10px;">
        <button class="btn btn-secondary" data-unit-tab="notes">← 返回懶人包與筆記</button>
        <button class="btn btn-primary" data-action="start-unit-diag" data-unit-id="${esc(unit.id)}">🎯 做本篇 4 題測驗 →</button>
      </div>
    `;
    return html;
  }

  /* ------------------------------------------------------------------------
     View 4: Past Papers Hub (2018–2026)
     ------------------------------------------------------------------------ */
  function renderPastPapersHub(subject) {
    const matrix = subject.pastPaperMatrix;
    const state = store.getState();

    let tableHtml = '<div class="matrix-wrap"><table class="matrix-table"><thead><tr><th>十二篇範文（點考點直達）</th>';
    matrix.years.forEach(function (y) { tableHtml += "<th>" + esc(y) + "</th>"; });
    tableHtml += "</tr></thead><tbody>";

    matrix.rows.forEach(function (row) {
      tableHtml += '<tr><td><button class="breadcrumb-btn" style="margin:0;font-size:13px;" data-action="open-unit-pp" data-unit-id="' + esc(row.unitId) + '">' + esc(row.label) + "</button></td>";
      matrix.years.forEach(function (y) {
        const hit = row.hits[y];
        tableHtml += hit
          ? '<td><button class="matrix-hit" data-action="open-unit-pp" data-unit-id="' + esc(row.unitId) + '">' + esc(hit) + "</button></td>"
          : '<td style="color:var(--text-muted);">—</td>';
      });
      tableHtml += "</tr>";
    });
    tableHtml += "</tbody></table></div>";

    const years = ["all", "2026", "2025", "2024", "2023", "2022", "2021", "2020", "2019", "2018"];
    let yearPills = '<div class="filter-pills" style="margin-bottom:10px;">';
    years.forEach(function (y) {
      yearPills += '<button class="filter-pill' + (ui.ppYearFilter === y ? " active" : "") + '" data-pp-year="' + y + '">' + (y === "all" ? "全部年份" : y) + "</button>";
    });
    yearPills += "</div>";

    const typeFilters = [
      { key: "all", label: "全部長問答" },
      { key: "cross", label: "🔥 跨篇比較" },
      { key: "critique", label: "🧠 批判／評鑑" },
      { key: "craft", label: "✨ 手法／煉字／結構" }
    ];
    let typePills = '<div class="filter-bar"><div class="filter-pills">';
    typeFilters.forEach(function (tf) {
      typePills += '<button class="filter-pill' + (ui.ppTypeFilter === tf.key ? " active" : "") + '" data-pp-type="' + tf.key + '">' + tf.label + "</button>";
    });
    typePills += '</div><button class="btn btn-primary btn-sm" data-action="random-pp">🎲 隨機抽 1 題 5** 長問答</button></div>';

    let allPP = [];
    subject.units.forEach(function (u) {
      const up = state.unitProgress[u.id] || {};
      (u.pastPapers || []).forEach(function (q) {
        allPP.push({ unit: u, q: q, up: up });
      });
    });

    const filteredPP = allPP.filter(function (item) {
      if (ui.ppRandomId) return item.q.id === ui.ppRandomId;
      if (ui.ppYearFilter !== "all" && item.q.year !== ui.ppYearFilter) return false;
      if (ui.ppTypeFilter === "cross") return (item.q.skill || "").includes("跨");
      if (ui.ppTypeFilter === "critique") return /批判|評鑑|思辨|深讀/.test(item.q.skill || "");
      if (ui.ppTypeFilter === "craft") return /手法|煉字|結構|對比|修辭|風格|語言|用典|反襯/.test(item.q.skill || "");
      return true;
    });

    let cardsHtml = "";
    if (ui.ppRandomId) {
      cardsHtml += '<div style="margin-bottom:10px;"><button class="btn btn-secondary btn-sm" data-action="clear-random-pp">← 顯示全部篩選結果</button></div>';
    }
    filteredPP.forEach(function (item) {
      cardsHtml += renderPastPaperCard(item.unit, item.q, item.up);
    });

    return `
      <div class="module-header">
        <div>
          <h1 class="module-title" style="font-size:22px;">📜 DSE 5** 歷年真題與高階長問答（共 ${allPP.length} 題）</h1>
          <span class="module-subtitle">點擊表格內任意年份考點直達該篇真題，或按題型特訓 4–6 分高階長問答</span>
        </div>
      </div>
      ${tableHtml}
      <h2 class="module-title" style="margin-bottom:10px;">5** 長問答實戰題庫（目前顯示 ${filteredPP.length} 題）</h2>
      ${yearPills}
      ${typePills}
      ${cardsHtml || '<div class="empty-state"><p>此篩選條件下無題目，請點「全部年份／全部長問答」。</p></div>'}
    `;
  }

  /* ------------------------------------------------------------------------
     View 5: Mistakes Notebook
     ------------------------------------------------------------------------ */
  function renderMistakes(subject) {
    const state = store.getState();
    const keys = Object.keys(state.mistakes || {});
    if (keys.length === 0) {
      return `
        <div class="empty-state">
          <h2 style="margin:0 0 6px;">🎉 錯題本目前清空</h2>
          <p style="color:var(--text-secondary);margin:0 0 16px;">診斷測試答錯或真題標記「待重溫」的題目會自動收錄在這裡。</p>
          <button class="btn btn-primary" data-action="go-view" data-view="diagnostic">🎯 去做診斷測試</button>
        </div>
      `;
    }

    let mcqCount = 0;
    let itemsHtml = "";
    const optLabels = ["A", "B", "C", "D"];

    keys.forEach(function (qid) {
      const found = findQuestionById(subject, qid);
      if (!found) return;
      if (found.kind === "mcq") {
        mcqCount += 1;
        const q = found.question;
        itemsHtml += `
          <article class="pastpaper-item">
            <div class="question-badges">
              <span class="q-badge">${esc(found.unit.title)}</span>
              <span class="q-badge q-badge-skill">${esc(q.skill)}</span>
            </div>
            <p class="question-stem" style="font-size:16px;margin-bottom:8px;">${esc(q.stem)}</p>
            <div style="font-size:14px;color:var(--strong);font-weight:600;margin-bottom:4px;">✅ 正解：${optLabels[q.answer]}. ${esc(q.options[q.answer])}</div>
            <div style="font-size:14px;color:var(--text-secondary);margin-bottom:12px;">💡 ${esc(q.explanation)}</div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button class="btn btn-success btn-sm" data-action="clear-mistake" data-qid="${esc(qid)}">✓ 已學會</button>
              <button class="btn btn-secondary btn-sm" data-action="open-unit" data-unit-id="${esc(found.unit.id)}">📖 看這篇懶人包</button>
            </div>
          </article>
        `;
      } else {
        const q = found.question;
        itemsHtml += `
          <article class="pastpaper-item">
            <div class="question-badges">
              <span class="q-badge q-badge-year">DSE ${esc(q.year)}</span>
              <span class="q-badge">${esc(found.unit.title)}</span>
            </div>
            <p class="question-stem" style="font-size:16px;margin-bottom:8px;">${esc(q.stem)}</p>
            <div class="rubric-box" style="margin-bottom:12px;">
              <strong>📋 評分要點：</strong>
              <ul>${(q.rubric || []).map(function (r) { return "<li>" + esc(r) + "</li>"; }).join("")}</ul>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button class="btn btn-success btn-sm" data-action="clear-mistake" data-qid="${esc(qid)}">✓ 已掌握</button>
              <button class="btn btn-secondary btn-sm" data-action="open-unit-pp" data-unit-id="${esc(found.unit.id)}">📜 重做此題</button>
            </div>
          </article>
        `;
      }
    });

    return `
      <div class="reading-shell">
        <div class="module-header">
          <h1 class="module-title" style="font-size:22px;">📌 錯題本（${keys.length} 題）</h1>
          ${mcqCount > 0 ? '<button class="btn btn-primary btn-sm" data-action="start-mistakes-quiz">🔥 重刷全部選擇錯題（' + mcqCount + " 題）</button>" : ""}
        </div>
        ${itemsHtml}
      </div>
    `;
  }

  /* ------------------------------------------------------------------------
     Render Dispatcher & Events
     ------------------------------------------------------------------------ */
  function render() {
    const subject = getActiveSubject();
    renderTopbar();
    const main = document.getElementById("main-content");

    if (ui.view === "dashboard") main.innerHTML = renderDashboard(subject);
    else if (ui.view === "diagnostic") main.innerHTML = renderDiagnosticCenter(subject);
    else if (ui.view === "quiz") main.innerHTML = renderQuizRunner();
    else if (ui.view === "report") main.innerHTML = renderReport(subject);
    else if (ui.view === "unit") main.innerHTML = renderUnitWorkspace(subject);
    else if (ui.view === "pastpapers") main.innerHTML = renderPastPapersHub(subject);
    else if (ui.view === "mistakes") main.innerHTML = renderMistakes(subject);
  }

  function handleAction(target) {
    const subject = getActiveSubject();
    const action = target.getAttribute("data-action");
    const unitId = target.getAttribute("data-unit-id");

    if (action === "go-view") {
      ui.view = target.getAttribute("data-view");
      render();
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    if (action === "scroll-to-units") {
      const el = document.getElementById("units-anchor");
      if (el) el.scrollIntoView({ behavior: "smooth" });
      return;
    }
    if (action === "start-prescribed-std") { startPrescribedDiagnostic(subject, 3); return; }
    if (action === "start-prescribed-deep") { startPrescribedDiagnostic(subject, 4); return; }
    if (action === "start-weak-diag") { startWeakDiagnostic(subject); return; }

    if (action === "start-custom-diag") {
      const checked = Array.from(document.querySelectorAll(".custom-diag-check:checked")).map(function (c) { return c.value; });
      if (checked.length === 0) { showToast("請先勾選最少 1 個單元"); return; }
      const items = [];
      checked.forEach(function (uid) {
        const u = window.DSE.getUnit(subject.id, uid);
        if (u && u.diagnosticQuestions) {
          u.diagnosticQuestions.forEach(function (q) {
            items.push(Object.assign({ unitId: u.id, unitTitle: u.title }, q));
          });
        }
      });
      launchQuiz("自選單元診斷（" + checked.length + " 個部分・" + items.length + " 題）", "full", items);
      return;
    }

    if (action === "start-unit-diag") { startUnitDiagnostic(subject, unitId); return; }

    if (action === "open-unit") {
      ui.activeUnitId = unitId;
      ui.activeUnitTab = "notes";
      ui.vocabHideMeaning = false;
      ui.vocabRevealed = {};
      ui.view = "unit";
      render();
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    if (action === "open-unit-pp") {
      ui.activeUnitId = unitId;
      ui.activeUnitTab = "pastpapers";
      ui.view = "unit";
      render();
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    if (action === "toggle-trans") {
      const key = target.getAttribute("data-trans-key");
      ui.expandedTrans[key] = !ui.expandedTrans[key];
      render();
      return;
    }

    if (action === "toggle-all-trans") {
      const u = window.DSE.getUnit(subject.id, unitId);
      if (!u) return;
      const anyClosed = (u.sections || []).some(function (_, i) { return !ui.expandedTrans[unitId + "-sec-" + i]; });
      (u.sections || []).forEach(function (_, i) { ui.expandedTrans[unitId + "-sec-" + i] = anyClosed; });
      render();
      return;
    }

    if (action === "toggle-vocab-mask") {
      ui.vocabHideMeaning = !ui.vocabHideMeaning;
      ui.vocabRevealed = {};
      render();
      return;
    }

    if (action === "reveal-vocab") {
      ui.vocabRevealed[target.getAttribute("data-vkey")] = true;
      render();
      return;
    }

    if (action === "answer-opt") {
      if (!ui.quiz || ui.quiz.answered) return;
      const optIdx = parseInt(target.getAttribute("data-opt"), 10);
      const cur = ui.quiz.questions[ui.quiz.idx];
      const isCorrect = optIdx === cur.answer;

      ui.quiz.answered = true;
      ui.quiz.selectedOpt = optIdx;
      ui.quiz.results.push({
        unitId: cur.unitId,
        unitTitle: cur.unitTitle,
        skill: cur.skill || "課文理解",
        isCorrect: isCorrect,
        questionId: cur.id
      });
      store.recordQuestionResult(subject.id, cur.unitId, cur, isCorrect, cur.options[optIdx]);
      render();
      return;
    }

    if (action === "next-question") {
      if (!ui.quiz) return;
      if (ui.quiz.idx + 1 < ui.quiz.questions.length) {
        ui.quiz.idx += 1;
        ui.quiz.answered = false;
        ui.quiz.selectedOpt = null;
        render();
      } else {
        finishQuiz(subject);
      }
      return;
    }

    if (action === "finish-quiz-early") {
      finishQuiz(subject);
      return;
    }

    if (action === "random-pp") {
      const pool = [];
      subject.units.forEach(function (u) {
        (u.pastPapers || []).forEach(function (q) { pool.push(q.id); });
      });
      if (pool.length > 0) {
        const pick = pool[Math.floor(Math.random() * pool.length)];
        ui.ppRandomId = pick;
        showToast("🎲 已隨機抽出 1 題 5** 長問答！");
        render();
      }
      return;
    }

    if (action === "clear-random-pp") {
      ui.ppRandomId = null;
      render();
      return;
    }

    if (action === "toggle-rubric") {
      const qid = target.getAttribute("data-qid");
      ui.revealedRubrics[qid] = !ui.revealedRubrics[qid];
      render();
      return;
    }

    if (action === "grade-pp") {
      const qid = target.getAttribute("data-qid");
      const grade = target.getAttribute("data-grade");
      const found = findQuestionById(subject, qid);
      if (!found) return;
      store.gradePastPaper(subject.id, unitId, found.question, grade);
      showToast(grade === "full" ? "✅ 已記錄完全掌握 (+20 XP)" : grade === "partial" ? "🟡 已記錄部分得分 (+10 XP)" : "📌 已加入錯題本");
      render();
      return;
    }

    if (action === "clear-mistake") {
      store.removeMistake(target.getAttribute("data-qid"));
      showToast("🎉 錯題已移出 (+15 XP)");
      render();
      return;
    }

    if (action === "start-mistakes-quiz") { startMistakesQuiz(subject); return; }

    if (action === "confirm-reset") {
      openModal(`
        <h3 style="margin:0 0 8px;">確定重設所有學習紀錄？</h3>
        <p style="font-size:14px;color:var(--text-secondary);margin:0 0 18px;">將清除診斷分數、錯題本與 XP，無法復原。</p>
        <div style="display:flex;justify-content:flex-end;gap:10px;">
          <button class="btn btn-secondary btn-sm" data-action="close-modal">取消</button>
          <button class="btn btn-warning btn-sm" data-action="do-reset">確定重設</button>
        </div>
      `);
      return;
    }

    if (action === "do-reset") {
      store.resetAll();
      closeModal();
      ui.view = "dashboard";
      showToast("已重設所有學習紀錄");
      render();
      return;
    }

    if (action === "close-modal") { closeModal(); return; }
  }

  function bindEvents() {
    document.getElementById("brand-home-btn").addEventListener("click", function () {
      ui.view = "dashboard";
      render();
    });
    document.getElementById("timer-toggle-btn").addEventListener("click", toggleTimer);
    document.getElementById("timer-preset-btn").addEventListener("click", cycleTimerPreset);
    document.getElementById("theme-toggle-btn").addEventListener("click", function () {
      const s = store.getState();
      s.darkMode = !s.darkMode;
      store.save();
      renderTopbar();
    });

    document.getElementById("main-nav").addEventListener("click", function (e) {
      const tab = e.target.closest(".nav-tab");
      if (!tab) return;
      ui.view = tab.getAttribute("data-view");
      render();
    });

    document.getElementById("subject-switcher").addEventListener("click", function (e) {
      const btn = e.target.closest(".subject-pill");
      if (!btn) return;
      const subjId = btn.getAttribute("data-subject-id");
      const upcomingId = btn.getAttribute("data-upcoming-id");
      if (subjId) {
        store.getState().activeSubjectId = subjId;
        store.save();
        ui.view = "dashboard";
        render();
      } else if (upcomingId) {
        const up = window.DSE.upcomingSubjects.find(function (x) { return x.id === upcomingId; });
        openModal(`
          <h3 style="margin:0 0 8px;">📚 ${esc(up.name)}（預留接口）</h3>
          <p style="font-size:14px;color:var(--text-secondary);margin:0 0 14px;">隨時在對話叫我加入「${esc(up.name)}」，我會把 <strong>${esc(up.note)}</strong> 掛入頂部學科欄，中文紀錄完整保留。</p>
          <div style="text-align:right;"><button class="btn btn-primary btn-sm" data-action="close-modal">明白</button></div>
        `);
      }
    });

    document.getElementById("modal-backdrop").addEventListener("click", function (e) {
      if (e.target.id === "modal-backdrop") closeModal();
      const act = e.target.closest("[data-action]");
      if (act) handleAction(act);
    });

    document.getElementById("main-content").addEventListener("input", function (e) {
      const ta = e.target.closest("[data-draft-qid]");
      if (!ta) return;
      ui.draftAnswers[ta.getAttribute("data-draft-qid")] = ta.value;
    });

    document.getElementById("main-content").addEventListener("change", function (e) {
      const cb = e.target.closest("[data-rubric-qid]");
      if (!cb) return;
      const qid = cb.getAttribute("data-rubric-qid");
      const idx = cb.getAttribute("data-rubric-idx");
      ui.rubricChecks[qid] = ui.rubricChecks[qid] || {};
      ui.rubricChecks[qid][idx] = cb.checked;
      render();
    });

    document.getElementById("main-content").addEventListener("click", function (e) {
      const filterBtn = e.target.closest("[data-filter]");
      if (filterBtn) { ui.filterLevel = filterBtn.getAttribute("data-filter"); render(); return; }

      const unitTabBtn = e.target.closest("[data-unit-tab]");
      if (unitTabBtn) { ui.activeUnitTab = unitTabBtn.getAttribute("data-unit-tab"); render(); window.scrollTo({ top: 0, behavior: "smooth" }); return; }

      const ppYearBtn = e.target.closest("[data-pp-year]");
      if (ppYearBtn) { ui.ppYearFilter = ppYearBtn.getAttribute("data-pp-year"); ui.ppRandomId = null; render(); return; }

      const ppTypeBtn = e.target.closest("[data-pp-type]");
      if (ppTypeBtn) { ui.ppTypeFilter = ppTypeBtn.getAttribute("data-pp-type"); ui.ppRandomId = null; render(); return; }

      // Prioritize innermost [data-action] (e.g., unit card's inner "測 4 題" button over card's open-unit)
      const actEl = e.target.closest("[data-action]");
      if (actEl) {
        e.stopPropagation();
        handleAction(actEl);
      }
    });

    document.addEventListener("keydown", function (e) {
      if (ui.view !== "quiz" || !ui.quiz) return;
      if (["1", "2", "3", "4"].includes(e.key) && !ui.quiz.answered) {
        const idx = parseInt(e.key, 10) - 1;
        const btn = document.querySelector('[data-action="answer-opt"][data-opt="' + idx + '"]');
        if (btn) btn.click();
      } else if (e.key === "Enter" && ui.quiz.answered) {
        const nextBtn = document.querySelector('[data-action="next-question"]');
        if (nextBtn) nextBtn.click();
      }
    });
  }

  document.addEventListener("DOMContentLoaded", function () {
    bindEvents();
    updateTimerDisplay();
    render();
  });
})();
