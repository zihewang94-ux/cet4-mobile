/* ============================================================================
 * dictation.js —— Tab 2「🎧 听写自测」
 * 支持：
 *   1. 词单范围底抽屉（当日词包 / 顽固错词 / 今日复习交接 / Cycle 汇总 / 自定义导入）
 *   2. 🎧 美音听写 / 👁️ 盲听进阶 / 📖 音节预习 三模式 + 分组筛选
 *   3. 默认内置无剧透键盘 + 一键切手机系统键盘（答题时自动折叠底栏）
 *   4. 2 阶音节提示 + 逐字符 Levenshtein Diff + 错词回炉 + 耗时登记与自动入箱
 * ============================================================================ */
(function (global) {
  "use strict";

  var App = global.MobileApp;

  var state = {
    scopeId: "",
    groupIdx: -1, // -1 = all groups
    mode: "preview", // "preview" | "dictation" | "blind"
    phase: "practice", // "practice" | "summary"
    activeWords: [],
    currentIndex: 0,
    wordState: "typing", // "typing" | "checked_correct" | "checked_wrong"
    hintStage: 0,
    blindRevealed: false,
    showPromptZh: false,
    inputDraft: "",
    lastCheckedInput: "",
    lastRetryMatched: false,
    results: [],
    startedAt: 0,
    elapsedMin: 0,
    summaryFilter: "all",
    totalStudyTimeInput: "",
    isMiniDrill: false,
    miniDrillWords: [],
    sessionReportId: "",
    scopeMeta: {
      baseName: "",
      groupShortName: "",
      fullCount: 0,
      isTodayReview: false
    }
  };

  var isSpeaking = false;

  function getDefaultScopeId() {
    var handoff = App.loadTodayReviewHandoff();
    var wb = global.WORDBANK;
    if (wb && Array.isArray(wb.decks) && wb.decks.length > 0) {
      var st = global.STUDY_STATUS;
      if (st && st.card && st.card.nextDeck) {
        var matched = wb.decks.find(function (d) {
          return d && st.card.nextDeck.indexOf(d.id) !== -1;
        });
        if (matched) return "deck:" + matched.id;
      }
      return "deck:" + wb.decks[wb.decks.length - 1].id;
    }
    if (handoff) return "today-review";
    return "stubborn";
  }

  function resolveScopeConfig(scopeId) {
    var wb = global.WORDBANK;
    var id = scopeId || getDefaultScopeId();

    if (id === "today-review") {
      var handoff = App.loadTodayReviewHandoff();
      if (handoff && handoff.words.length) {
        return {
          id: "today-review",
          label: "📅 今日复习队列（" + handoff.words.length + " 词）",
          baseName: handoff.deckIds && handoff.deckIds.length ? handoff.deckIds.join("+") : "今日复习",
          groups: [],
          words: handoff.words.slice(),
          isTodayReview: true
        };
      }
      id = getDefaultScopeId();
    }

    if (id === "stubborn") {
      var stubList = App.getActiveStubbornWords();
      return {
        id: "stubborn",
        label: "🔥 顽固错词专练（" + stubList.length + " 词）",
        baseName: "顽固错词专练",
        groups: [],
        words: stubList,
        isTodayReview: false
      };
    }

    if (id === "custom") {
      var cDeck = App.loadDictStore().customDeck;
      var cWords = cDeck && Array.isArray(cDeck.words) ? cDeck.words : [];
      return {
        id: "custom",
        label: "📋 自定义临时词单（" + cWords.length + " 词）",
        baseName: "自定义词单",
        groups: [],
        words: cWords.slice(),
        isTodayReview: false
      };
    }

    if (id.indexOf("week:") === 0) {
      var wkName = id.slice(5);
      var weeks = App.buildWeekDecks();
      var foundW = weeks.find(function (w) { return w.week === wkName; }) || weeks[0];
      if (foundW) {
        return {
          id: foundW.id,
          label: "🗓️ " + foundW.week + " 周期汇总（" + foundW.words.length + " 词）",
          baseName: foundW.week + " 周期汇总",
          groups: foundW.groups || [],
          words: foundW.words.slice(),
          isTodayReview: false
        };
      }
    }

    var deckId = id.indexOf("deck:") === 0 ? id.slice(5) : id;
    var deck = App.findDeckById(deckId);
    if (!deck && wb && Array.isArray(wb.decks) && wb.decks.length) {
      deck = wb.decks[wb.decks.length - 1];
    }
    if (deck) {
      return {
        id: "deck:" + deck.id,
        label: "📦 " + deck.id + "（" + (deck.words ? deck.words.length : 0) + " 词）",
        baseName: deck.id,
        groups: Array.isArray(deck.groups) ? deck.groups : [],
        words: Array.isArray(deck.words) ? deck.words.slice() : [],
        isTodayReview: false
      };
    }

    return {
      id: "stubborn",
      label: "🔥 顽固错词专练",
      baseName: "顽固错词专练",
      groups: [],
      words: [],
      isTodayReview: false
    };
  }

  function startSession(opts) {
    var o = opts || {};
    if (typeof o.scopeId === "string" && o.scopeId) {
      state.scopeId = o.scopeId;
      state.groupIdx = typeof o.groupIdx === "number" ? o.groupIdx : -1;
      state.isMiniDrill = false;
    } else if (!state.scopeId) {
      state.scopeId = getDefaultScopeId();
    }

    var cfg = resolveScopeConfig(state.scopeId);
    state.scopeId = cfg.id;

    var baseWords = cfg.words.slice();
    var groupShortName = "";
    if (!state.isMiniDrill && state.groupIdx >= 0 && cfg.groups[state.groupIdx]) {
      var g = cfg.groups[state.groupIdx];
      baseWords = cfg.words.slice(g.start, g.end);
      groupShortName = String(g.name || "").split("（")[0].trim();
    }
    if (state.isMiniDrill && state.miniDrillWords.length) {
      baseWords = state.miniDrillWords.slice();
    }

    var dStore = App.loadDictStore();
    if (dStore.prefs.shuffle && state.mode !== "preview") {
      baseWords = App.shuffleArray(baseWords);
    }

    state.activeWords = baseWords;
    state.currentIndex = 0;
    state.wordState = "typing";
    state.hintStage = 0;
    state.blindRevealed = false;
    state.showPromptZh = false;
    state.inputDraft = "";
    state.lastCheckedInput = "";
    state.lastRetryMatched = false;
    state.results = [];
    state.startedAt = Date.now();
    state.elapsedMin = 0;
    state.summaryFilter = "all";
    state.sessionReportId = "";
    state.phase = "practice";
    state.scopeMeta = {
      baseName: cfg.baseName,
      groupShortName: groupShortName,
      fullCount: cfg.words.length,
      isTodayReview: !!cfg.isTodayReview
    };

    if (global.StudyAudio && state.activeWords.length) {
      global.StudyAudio.preloadWords(state.activeWords, 12);
    }

    render();
    if (state.mode !== "preview" && state.activeWords.length && dStore.prefs.autoPlay) {
      speakCurrentWord();
    }
  }

  function speakCurrentWord() {
    var item = state.activeWords[state.currentIndex];
    if (!item || !global.StudyAudio) return;
    isSpeaking = true;
    updatePlayCircleState();
    global.StudyAudio.speakWord(item.word, {
      rate: App.getRatePref(),
      onStart: function () {
        isSpeaking = true;
        updatePlayCircleState();
      },
      onEnd: function () {
        isSpeaking = false;
        updatePlayCircleState();
      }
    });
  }

  function updatePlayCircleState() {
    var btn = document.getElementById("dictPlayBtn");
    if (btn) {
      if (isSpeaking) btn.classList.add("speaking");
      else btn.classList.remove("speaking");
    }
  }

  /* ============================================================================
   * Immersive Shell Sync (Bottom Nav / Built-in Keyboard)
   * ============================================================================ */
  function syncImmersiveChrome() {
    var isTabActive = App.getCurrentTab() === "dictation";
    var isImmersive = isTabActive && state.phase === "practice" && state.mode !== "preview" && state.activeWords.length > 0;
    var bottomNav = document.getElementById("bottomNav");
    var exitBtn = document.getElementById("exitImmersiveBtn");
    var searchBtn = document.getElementById("searchOpenBtn");
    var mPrefs = App.loadMobilePrefs();

    if (isImmersive) {
      if (bottomNav) bottomNav.classList.add("hidden");
      if (exitBtn) exitBtn.classList.remove("hidden");
      if (searchBtn) searchBtn.classList.add("hidden");
      if (App.Search && App.Search.isOpen()) App.Search.close();
      if (mPrefs.keyboardMode === "builtin") {
        var curItem = state.activeWords[state.currentIndex] || {};
        App.Keyboard.mount(document.getElementById("keyboardDock"), {
          onChar: function (ch) {
            if (state.wordState === "checked_correct") return;
            state.inputDraft += ch;
            updateSpellInputDom();
          },
          onBackspace: function () {
            if (state.wordState === "checked_correct") return;
            if (state.inputDraft.length > 0) {
              state.inputDraft = state.inputDraft.slice(0, -1);
              updateSpellInputDom();
            }
          },
          onReplay: speakCurrentWord,
          onHint: triggerHint,
          onSwitchSystem: function () {
            var mp = App.loadMobilePrefs();
            mp.keyboardMode = "system";
            App.saveMobilePrefs(mp);
            render();
            setTimeout(function () {
              var inp = document.getElementById("sysSpellInput");
              if (inp) inp.focus();
            }, 60);
          },
          onGiveUp: function () { submitSpelling(true); },
          onSubmit: function () { submitSpelling(false); }
        });
        App.Keyboard.updateState({
          wordState: state.wordState,
          hasText: App.normalizeWord(state.inputDraft).length > 0,
          targetWord: curItem.word || "",
          hintStage: state.hintStage,
          isLastWord: state.currentIndex + 1 >= state.activeWords.length
        });
        App.Keyboard.show();
      } else {
        App.Keyboard.hide();
      }
    } else {
      if (bottomNav) bottomNav.classList.remove("hidden");
      if (exitBtn && isTabActive) exitBtn.classList.add("hidden");
      if (searchBtn) searchBtn.classList.remove("hidden");
      App.Keyboard.hide();
    }
  }

  function updateSpellInputDom() {
    var slotText = document.getElementById("spellSlotText");
    var countEl = document.getElementById("spellLenBadge");
    var clearBtn = document.getElementById("clearSpellBtn");
    var ph = state.wordState === "checked_wrong" ? "重新拼写巩固，或点右下角下一词 →" : "听美音后点击下方字母拼写…";
    if (slotText) {
      if (state.inputDraft) {
        slotText.innerHTML = App.escapeHtml(state.inputDraft) + '<span class="spell-cursor"></span>';
      } else {
        slotText.innerHTML = '<span class="spell-placeholder">' + ph + '</span><span class="spell-cursor"></span>';
      }
    }
    if (countEl) {
      countEl.textContent = state.inputDraft.length ? state.inputDraft.length + " 字符" : "";
    }
    if (clearBtn) {
      if (state.inputDraft && state.wordState !== "checked_correct") clearBtn.classList.remove("hidden");
      else clearBtn.classList.add("hidden");
    }
    if (App.loadMobilePrefs().keyboardMode === "builtin") {
      var curItem = state.activeWords[state.currentIndex] || {};
      App.Keyboard.updateState({
        wordState: state.wordState,
        hasText: App.normalizeWord(state.inputDraft).length > 0,
        targetWord: curItem.word || "",
        hintStage: state.hintStage,
        isLastWord: state.currentIndex + 1 >= state.activeWords.length
      });
    }
  }

  /* ============================================================================
   * Evaluation & Progression
   * ============================================================================ */
  function triggerHint() {
    if (state.wordState !== "typing" || state.hintStage >= 2) return;
    state.hintStage++;
    render();
  }

  function advanceToNextWord() {
    if (state.currentIndex + 1 >= state.activeWords.length) {
      finishRound();
      return;
    }
    state.currentIndex++;
    state.wordState = "typing";
    state.hintStage = 0;
    state.blindRevealed = false;
    state.showPromptZh = false;
    state.inputDraft = "";
    state.lastCheckedInput = "";
    state.lastRetryMatched = false;
    render();
    if (App.loadDictStore().prefs.autoPlay) {
      speakCurrentWord();
    }
  }

  function finishRound() {
    if (state.results.length === 0) {
      App.showToast("至少完成 1 个单词才能结算");
      return;
    }
    state.elapsedMin = Math.max(1, Math.round((Date.now() - state.startedAt) / 60000));
    state.phase = "summary";
    if (global.StudyAudio) global.StudyAudio.stop();

    // Save summary record into local history & mobile report box
    var cleanCnt = state.results.filter(function (r) { return r.status === "clean"; }).length;
    var pct = ((cleanCnt / state.results.length) * 100).toFixed(1);
    var dStore = App.loadDictStore();
    dStore.history.unshift({
      date: App.todayStr(),
      scope: state.scopeMeta.baseName,
      total: state.results.length,
      clean: cleanCnt,
      accuracy: Number(pct)
    });
    if (dStore.history.length > 60) dStore.history = dStore.history.slice(0, 60);
    App.saveDictStore(dStore);

    saveOrUpdateReportInBox(false);
    render();
  }

  function getCurrentReportCtx() {
    return {
      date: App.todayStr(),
      baseName: state.scopeMeta.baseName,
      scopeId: state.scopeId,
      mode: state.mode,
      groupShortName: state.scopeMeta.groupShortName,
      plannedCount: state.activeWords.length,
      fullCount: state.scopeMeta.fullCount,
      isTodayReview: state.scopeMeta.isTodayReview,
      isMiniDrill: state.isMiniDrill,
      elapsedMin: state.elapsedMin,
      totalStudyTime: state.totalStudyTimeInput
    };
  }

  function saveOrUpdateReportInBox(copiedFlag) {
    if (!state.results.length) return "";
    var reportText = App.buildAiReportText(getCurrentReportCtx(), state.results);
    var cleanCnt = state.results.filter(function (r) { return r.status === "clean"; }).length;
    var pct = ((cleanCnt / state.results.length) * 100).toFixed(1);
    var kind = "dictation_full";
    if (state.scopeId === "stubborn") kind = "stubborn";
    else if (state.scopeId.indexOf("week:") === 0) kind = "cycle_r1";
    else if (state.isMiniDrill || state.scopeMeta.groupShortName || state.results.length < state.scopeMeta.fullCount) {
      kind = "dictation_partial";
    }

    if (!state.sessionReportId) {
      state.sessionReportId = "rpt_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6);
    }
    App.saveReportToBox({
      id: state.sessionReportId,
      date: App.todayStr(),
      kind: kind,
      title: state.scopeMeta.baseName + (state.scopeMeta.groupShortName ? " · " + state.scopeMeta.groupShortName : ""),
      summary: "一次全对 " + cleanCnt + "/" + state.results.length + " (" + pct + "%)",
      text: reportText,
      copied: !!copiedFlag
    });
    return reportText;
  }

  function submitSpelling(forceGiveUp) {
    if (state.phase !== "practice" || state.mode === "preview") return;
    var item = state.activeWords[state.currentIndex];
    if (!item) return;

    if (state.wordState === "checked_correct" && !forceGiveUp) {
      advanceToNextWord();
      return;
    }

    var mPrefs = App.loadMobilePrefs();
    var sysInput = document.getElementById("sysSpellInput");
    var rawSource = mPrefs.keyboardMode === "system" && sysInput ? sysInput.value : state.inputDraft;
    var rawVal = forceGiveUp ? "" : App.normalizeWord(rawSource);

    if (!forceGiveUp && state.wordState === "checked_wrong" && rawVal === "") {
      advanceToNextWord();
      return;
    }

    if (!forceGiveUp && state.wordState === "typing" && rawVal === "") {
      App.showToast("请先输入拼写，或点「不会」看答案");
      return;
    }

    // Non-ASCII guard for system keyboard mode
    var targetNorm = App.normalizeWord(item.word);
    if (!forceGiveUp && rawVal !== "" && /^[\x00-\x7F]+$/.test(targetNorm) && /[^\x00-\x7F]/.test(rawVal)) {
      App.showToast("⚠️ 检测到中文/全角字符，请切英文输入（本次未判错）");
      return;
    }

    var isExact = !forceGiveUp && rawVal.toLowerCase() === targetNorm.toLowerCase();
    var isFirstAttempt = state.results.length === state.currentIndex;

    if (isFirstAttempt) {
      var outcomeStatus = isExact ? (state.hintStage > 0 ? "assisted" : "clean") : "missed";
      var recRes = App.recordWordToLocalStorage(item, outcomeStatus, forceGiveUp ? "" : rawVal);
      state.results.push({
        word: item.word,
        wordObj: item,
        status: outcomeStatus,
        firstInput: forceGiveUp ? "" : rawVal,
        hintStage: state.hintStage,
        wasStubborn: recRes.wasActiveStubborn,
        stubbornOutcome: recRes.outcome
      });
      state.lastRetryMatched = false;
    } else {
      state.lastRetryMatched = isExact;
    }

    state.lastCheckedInput = forceGiveUp ? "" : rawVal;
    state.inputDraft = "";
    state.wordState = isExact ? "checked_correct" : "checked_wrong";
    App.triggerHaptic(isExact ? 10 : 24);
    render();
  }

  /* ============================================================================
   * Bottom Sheets: Scope Picker, Custom Import & Settings
   * ============================================================================ */
  function openScopePickerSheet() {
    var wb = global.WORDBANK;
    var decks = wb && Array.isArray(wb.decks) ? wb.decks.slice().reverse() : [];
    var weeks = App.buildWeekDecks().slice().reverse();
    var stubCnt = App.getActiveStubbornWords().length;
    var handoff = App.loadTodayReviewHandoff();
    var custom = App.loadDictStore().customDeck;

    var html = '<div style="display:flex;flex-direction:column;gap:8px;">';
    if (handoff) {
      html += '<button type="button" class="btn btn-block ' + (state.scopeId === "today-review" ? "btn-primary" : "btn-soft") + '" data-pick-scope="today-review">📅 今日复习队列（' + handoff.words.length + " 词）</button>";
    }
    html += '<button type="button" class="btn btn-block ' + (state.scopeId === "stubborn" ? "btn-primary" : "btn-warn") + '" data-pick-scope="stubborn">🔥 顽固错词专练（' + stubCnt + " 词）</button>";

    if (weeks.length) {
      html += '<div style="font-size:0.8rem;font-weight:700;color:var(--text-muted);margin-top:6px;">🗓️ 周期总复习汇总（R1 用）</div>';
      weeks.forEach(function (w) {
        html += '<button type="button" class="btn btn-block ' + (state.scopeId === w.id ? "btn-primary" : "") + '" data-pick-scope="' + App.escapeHtml(w.id) + '">' + App.escapeHtml(w.week) + " 周期汇总（" + w.words.length + " 词）</button>";
      });
    }

    html += '<div style="font-size:0.8rem;font-weight:700;color:var(--text-muted);margin-top:6px;">📦 每日词单（最新在前）</div>';
    decks.forEach(function (d) {
      var sid = "deck:" + d.id;
      html += '<button type="button" class="btn btn-block ' + (state.scopeId === sid ? "btn-primary" : "") + '" data-pick-scope="' + App.escapeHtml(sid) + '" style="justify-content:space-between;">' +
        "<span>" + App.escapeHtml(d.id) + "</span>" +
        '<span class="badge">' + (d.words ? d.words.length : 0) + " 词</span>" +
      "</button>";
    });

    html += '<div style="font-size:0.8rem;font-weight:700;color:var(--text-muted);margin-top:6px;">📋 临时词单</div>';
    if (custom && custom.words.length) {
      html += '<button type="button" class="btn btn-block ' + (state.scopeId === "custom" ? "btn-primary" : "") + '" data-pick-scope="custom">📋 已存自定义词单（' + custom.words.length + " 词）</button>";
    }
    html += '<button type="button" class="btn btn-soft btn-block" id="openCustomImportBtn">＋ 粘贴导入自定义词单</button>';
    html += "</div>";

    App.openSheet({
      titleHtml: "<span>📚 选择听写词单</span>",
      bodyHtml: html,
      onMount: function (bodyEl) {
        bodyEl.querySelectorAll("[data-pick-scope]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            var picked = btn.getAttribute("data-pick-scope");
            App.closeSheet();
            startSession({ scopeId: picked, groupIdx: -1 });
          });
        });
        var impBtn = bodyEl.querySelector("#openCustomImportBtn");
        if (impBtn) {
          impBtn.addEventListener("click", function () {
            openCustomImportSheet();
          });
        }
      }
    });
  }

  function openCustomImportSheet() {
    var existing = App.loadDictStore().customDeck;
    var raw = existing && existing.rawText ? existing.rawText : "";
    App.openSheet({
      titleHtml: "<span>📋 手动导入临时词单</span>",
      bodyHtml:
        '<div style="font-size:0.82rem;color:var(--text-secondary);">每行一词，支持 <code>word | 释义 | 音节 | 钩子</code>（词库已有词会自动补全音标与例句）：</div>' +
        '<textarea id="customImpTa" class="text-input" style="min-height:160px;font-family:var(--font-mono);font-size:14px;" placeholder="opportunity | 机会&#10;solution | 解决办法">' + App.escapeHtml(raw) + "</textarea>" +
        '<button type="button" class="btn btn-primary btn-block" id="customImpConfirmBtn">导入并开始练习</button>',
      onMount: function (bodyEl) {
        bodyEl.querySelector("#customImpConfirmBtn").addEventListener("click", function () {
          var txt = bodyEl.querySelector("#customImpTa").value;
          var parsed = App.parseManualImportText(txt);
          if (!parsed.length) {
            App.showToast("未识别到有效英文单词");
            return;
          }
          var ds = App.loadDictStore();
          ds.customDeck = { words: parsed, rawText: txt, updatedAt: App.todayStr() };
          App.saveDictStore(ds);
          App.closeSheet();
          startSession({ scopeId: "custom", groupIdx: -1 });
          App.showToast("已导入 " + parsed.length + " 词");
        });
      }
    });
  }

  function openSettingsSheet() {
    var ds = App.loadDictStore();
    var mp = App.loadMobilePrefs();
    var voiceOpts = global.StudyAudio ? global.StudyAudio.getSourceOptionsHtml() : "";

    App.openSheet({
      titleHtml: "<span>⚙️ 听写与语音设置</span>",
      bodyHtml:
        '<div class="detail-block">' +
          '<div class="detail-label"><span>⌨️ 听写键盘模式</span></div>' +
          '<div class="seg-group" style="width:100%;display:grid;grid-template-columns:1fr 1fr;">' +
            '<button type="button" class="seg-btn' + (mp.keyboardMode === "builtin" ? " active" : "") + '" data-set-kb="builtin">🛡️ 内置无剧透键盘</button>' +
            '<button type="button" class="seg-btn' + (mp.keyboardMode === "system" ? " active" : "") + '" data-set-kb="system">📱 手机系统键盘</button>' +
          "</div>" +
        "</div>" +
        '<div class="detail-block">' +
          '<div class="detail-label"><span>🌐 提示语言过滤</span></div>' +
          '<div class="seg-group" style="width:100%;display:grid;grid-template-columns:1fr 1fr 1fr;">' +
            '<button type="button" class="seg-btn' + (ds.prefs.promptLang === "both" ? " active" : "") + '" data-set-pl="both">🌐 双语</button>' +
            '<button type="button" class="seg-btn' + (ds.prefs.promptLang === "zh" ? " active" : "") + '" data-set-pl="zh">🇨🇳 只看中</button>' +
            '<button type="button" class="seg-btn' + (ds.prefs.promptLang === "en" ? " active" : "") + '" data-set-pl="en">🇬🇧 只看英</button>' +
          "</div>" +
        "</div>" +
        '<div class="detail-block">' +
          '<div class="detail-label"><span>⏩ 朗读语速</span></div>' +
          '<div class="seg-group" style="width:100%;display:grid;grid-template-columns:1fr 1fr 1fr;">' +
            '<button type="button" class="seg-btn' + (ds.prefs.rate === 0.75 ? " active" : "") + '" data-set-rate="0.75">0.75x</button>' +
            '<button type="button" class="seg-btn' + (ds.prefs.rate === 0.9 ? " active" : "") + '" data-set-rate="0.9">0.9x</button>' +
            '<button type="button" class="seg-btn' + (ds.prefs.rate === 1 ? " active" : "") + '" data-set-rate="1">1.0x</button>' +
          "</div>" +
        "</div>" +
        '<div class="detail-block">' +
          '<div class="detail-label"><span>🎙️ 美音播音员</span></div>' +
          '<select id="sheetVoiceSel" class="select-input">' + voiceOpts + "</select>" +
        "</div>" +
        '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">' +
          '<button type="button" class="btn btn-sm ' + (ds.prefs.autoPlay ? "btn-soft" : "") + '" id="setAutoPlayBtn">自动朗读：' + (ds.prefs.autoPlay ? "开" : "关") + "</button>" +
          '<button type="button" class="btn btn-sm ' + (ds.prefs.showCloze ? "btn-soft" : "") + '" id="setClozeBtn">显示例句：' + (ds.prefs.showCloze ? "开" : "关") + "</button>" +
          '<button type="button" class="btn btn-sm ' + (ds.prefs.shuffle ? "btn-soft" : "") + '" id="setShuffleBtn">乱序出题：' + (ds.prefs.shuffle ? "开" : "关") + "</button>" +
          '<button type="button" class="btn btn-sm ' + (mp.haptics ? "btn-soft" : "") + '" id="setHapticBtn">按键震动：' + (mp.haptics ? "开" : "关") + "</button>" +
        "</div>",
      onMount: function (bodyEl) {
        bodyEl.querySelectorAll("[data-set-kb]").forEach(function (b) {
          b.addEventListener("click", function () {
            var p = App.loadMobilePrefs();
            p.keyboardMode = b.getAttribute("data-set-kb");
            App.saveMobilePrefs(p);
            openSettingsSheet();
            render();
          });
        });
        bodyEl.querySelectorAll("[data-set-pl]").forEach(function (b) {
          b.addEventListener("click", function () {
            var s = App.loadDictStore();
            s.prefs.promptLang = b.getAttribute("data-set-pl");
            App.saveDictStore(s);
            openSettingsSheet();
            render();
          });
        });
        bodyEl.querySelectorAll("[data-set-rate]").forEach(function (b) {
          b.addEventListener("click", function () {
            var s = App.loadDictStore();
            s.prefs.rate = Number(b.getAttribute("data-set-rate"));
            App.saveDictStore(s);
            openSettingsSheet();
            render();
          });
        });
        var vs = bodyEl.querySelector("#sheetVoiceSel");
        if (vs && global.StudyAudio) {
          vs.addEventListener("change", function () {
            global.StudyAudio.setSource(vs.value);
            App.showToast("已切换播音员");
          });
        }
        bodyEl.querySelector("#setAutoPlayBtn").addEventListener("click", function () {
          var s = App.loadDictStore();
          s.prefs.autoPlay = !s.prefs.autoPlay;
          App.saveDictStore(s);
          openSettingsSheet();
        });
        bodyEl.querySelector("#setClozeBtn").addEventListener("click", function () {
          var s = App.loadDictStore();
          s.prefs.showCloze = !s.prefs.showCloze;
          App.saveDictStore(s);
          openSettingsSheet();
          render();
        });
        bodyEl.querySelector("#setShuffleBtn").addEventListener("click", function () {
          var s = App.loadDictStore();
          s.prefs.shuffle = !s.prefs.shuffle;
          App.saveDictStore(s);
          if (state.phase === "practice" && state.mode !== "preview" && state.results.length > 0) {
            openSettingsSheet();
            App.showToast("已保存乱序设置，下一轮听写生效");
          } else {
            App.closeSheet();
            startSession({ scopeId: state.scopeId, groupIdx: state.groupIdx });
          }
        });
        bodyEl.querySelector("#setHapticBtn").addEventListener("click", function () {
          var p = App.loadMobilePrefs();
          p.haptics = !p.haptics;
          App.saveMobilePrefs(p);
          openSettingsSheet();
        });
      }
    });
  }

  /* ============================================================================
   * Render Views (Practice, Preview, Summary)
   * ============================================================================ */
  function renderTopControls(cfg) {
    var groupsHtml = "";
    if (!state.isMiniDrill && cfg.groups && cfg.groups.length > 0) {
      groupsHtml =
        '<div class="h-scroll">' +
          '<button type="button" class="pill-btn' + (state.groupIdx === -1 ? " active" : "") + '" data-dict-grp="-1">全部 (' + cfg.words.length + ")</button>" +
          cfg.groups
            .map(function (g, i) {
              var shortName = String(g.name || "").split("（")[0].trim();
              return '<button type="button" class="pill-btn' + (state.groupIdx === i ? " active" : "") + '" data-dict-grp="' + i + '">' + App.escapeHtml(shortName) + "</button>";
            })
            .join("") +
        "</div>";
    }

    return (
      '<div class="dict-topbar">' +
        '<button type="button" class="scope-trigger" id="dictScopeBtn">' +
          '<span class="scope-trigger-text">' + App.escapeHtml(state.isMiniDrill ? "🔥 错词回炉精练" : cfg.label) + "</span>" +
          '<span style="color:var(--text-muted);font-size:0.8rem;">切换 ▾</span>' +
        "</button>" +
        '<button type="button" class="icon-btn" id="dictSettingsBtn" aria-label="听写设置">⚙️</button>' +
      "</div>" +
      '<div class="seg-group" style="width:100%;display:grid;grid-template-columns:1fr 1fr 1fr;">' +
        '<button type="button" class="seg-btn' + (state.mode === "preview" ? " active" : "") + '" data-dict-mode="preview">📖 预习</button>' +
        '<button type="button" class="seg-btn' + (state.mode === "dictation" ? " active" : "") + '" data-dict-mode="dictation">🎧 听写</button>' +
        '<button type="button" class="seg-btn' + (state.mode === "blind" ? " active" : "") + '" data-dict-mode="blind">👁️ 盲听</button>' +
      "</div>" +
      groupsHtml
    );
  }

  function renderPreviewView() {
    if (!state.activeWords.length) {
      return '<div class="card" style="text-align:center;padding:26px;">当前范围暂无单词。</div>';
    }
    var pv = App.loadDictStore().prefs.previewView || "full";
    var showEn = pv !== "hide_en";
    var showZh = pv !== "hide_zh";

    var toolbarHtml =
      '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">' +
        '<div class="seg-group" role="group" aria-label="预习遮罩切换">' +
          '<button type="button" class="seg-btn' + (pv === "full" ? " active" : "") + '" data-prev-view="full">🌐 双语</button>' +
          '<button type="button" class="seg-btn' + (pv === "hide_zh" ? " active" : "") + '" data-prev-view="hide_zh">🇬🇧 只看英文</button>' +
          '<button type="button" class="seg-btn' + (pv === "hide_en" ? " active" : "") + '" data-prev-view="hide_en">🇨🇳 只看中文</button>' +
        "</div>" +
        '<span class="badge">' + state.activeWords.length + " 词</span>" +
      "</div>";

    return (
      toolbarHtml +
      '<div class="word-wall">' +
        state.activeWords
          .map(function (w, i) {
            return (
              '<div class="wall-card" data-prev-idx="' + i + '">' +
                '<div class="wall-top">' +
                  '<div class="wall-word">' + (showEn ? App.escapeHtml(w.word) : '<span class="masked-chip">点看英文</span>') + "</div>" +
                  '<button type="button" class="wall-mini-btn" data-prev-speak="' + App.escapeHtml(w.word) + '">🔊</button>' +
                "</div>" +
                (showEn && w.ipa ? '<div class="ipa-tag" style="font-size:0.74rem;">' + App.escapeHtml(w.ipa) + "</div>" : "") +
                '<div class="wall-meaning">' + (showZh ? App.escapeHtml(w.meaning || "") : '<span class="masked-chip">点看中文</span>') + "</div>" +
                (showEn && w.syllables ? '<div style="font-size:0.74rem;color:var(--accent-text);font-family:var(--font-mono);">' + App.escapeHtml(w.syllables) + "</div>" : "") +
              "</div>"
            );
          })
          .join("") +
      "</div>"
    );
  }

  function renderPracticeCard() {
    var words = state.activeWords;
    if (!words.length) {
      return (
        '<div class="card" style="text-align:center;padding:28px 16px;">' +
          '<div style="font-size:2rem;">🎉</div>' +
          '<div style="font-weight:700;margin-top:6px;">当前范围内没有待练单词</div>' +
          '<div style="font-size:0.84rem;color:var(--text-muted);margin-top:4px;">可点击上方切换其他词单。</div>' +
        "</div>"
      );
    }

    var idx = state.currentIndex;
    var item = words[idx];
    var total = words.length;
    var isBlind = state.mode === "blind";
    var isChecked = state.wordState !== "typing";
    var showMeaning = !isBlind || state.blindRevealed || isChecked;
    var ds = App.loadDictStore();
    var mp = App.loadMobilePrefs();
    var promptLang = ds.prefs.promptLang || "both";

    var cClean = 0, cAssist = 0, cMiss = 0;
    state.results.forEach(function (r) {
      if (r.status === "clean") cClean++;
      else if (r.status === "assisted") cAssist++;
      else cMiss++;
    });
    var pct = Math.round(((idx + (isChecked ? 1 : 0)) / Math.max(1, total)) * 100);

    var curRes = state.results[idx];
    var liveStub = App.getActiveStubbornMeta(item.word);
    var stubTag = "";
    if (isChecked && curRes && curRes.stubbornOutcome === "graduated") {
      stubTag = '<span class="badge badge-success">🎉 毕业 3/3</span>';
    } else if (liveStub) {
      stubTag = '<span class="badge badge-danger">🔥 顽固 ' + (liveStub.streak || 0) + "/3</span>";
    }

    var promptBody = "";
    if (showMeaning) {
      var showZh = isChecked || promptLang !== "en" || state.blindRevealed;
      var showEn = isChecked || promptLang !== "zh";
      if (showZh) {
        promptBody +=
          '<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">' +
            (item.pos ? '<span class="pos-tag">' + App.escapeHtml(item.pos) + "</span>" : "") +
            '<span style="font-size:1.05rem;font-weight:700;">' + App.escapeHtml(item.meaning || "") + "</span>" +
          "</div>";
      } else {
        promptBody +=
          '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">' +
            '<span style="font-size:0.82rem;color:var(--text-muted);">🇬🇧 只看英文模式</span>' +
            '<button type="button" class="btn btn-sm" id="dictRevealZhBtn">偷看中文</button>' +
          "</div>";
      }
      if (item.collocation) {
        if (showEn) {
          var ch = isChecked ? App.highlightTargetInText(item.collocation, item.word) : App.maskTargetInText(item.collocation, item.word);
          var czh = (isChecked || state.showPromptZh) && item.collocationZh ? "（" + App.escapeHtml(item.collocationZh) + "）" : "";
          promptBody += '<div style="font-size:0.85rem;color:var(--text-secondary);">搭配：<code>' + ch + "</code>" + czh + "</div>";
        } else if (item.collocationZh) {
          promptBody += '<div style="font-size:0.85rem;color:var(--text-secondary);">搭配：' + App.escapeHtml(item.collocationZh) + "</div>";
        }
      }
      if (ds.prefs.showCloze && item.cloze) {
        if (showEn) {
          promptBody += '<div style="font-size:0.88rem;line-height:1.5;">' + App.renderClozeHtml(item.cloze, item.word, isChecked) + "</div>";
          if ((isChecked || state.showPromptZh) && item.clozeZh) {
            promptBody += '<div style="font-size:0.8rem;color:var(--text-muted);">🇨🇳 ' + App.escapeHtml(item.clozeZh) + "</div>";
          }
        } else if (item.clozeZh) {
          promptBody += '<div style="font-size:0.84rem;color:var(--text-secondary);">🇨🇳 ' + App.escapeHtml(item.clozeZh) + "</div>";
        }
      }
      if (!isChecked && promptLang === "both" && (item.collocationZh || item.clozeZh)) {
        promptBody += '<button type="button" class="btn btn-sm" id="dictToggleZhBtn" style="align-self:flex-start;">' + (state.showPromptZh ? "🙈 收起例句中文" : "👁️ 看例句中文") + "</button>";
      } else if (isChecked && ds.prefs.showCloze && item.cloze) {
        promptBody += '<button type="button" class="btn btn-sm btn-soft" id="dictPlayExBtn" style="align-self:flex-start;">🔊 听完整例句</button>';
      }
    } else {
      promptBody =
        '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">' +
          '<span style="font-size:0.86rem;color:var(--text-secondary);">👁️ 盲听进阶 · 先听美音拼写</span>' +
          '<button type="button" class="btn btn-sm" id="dictRevealZhBtn">偷看释义</button>' +
        "</div>";
    }

    var hintHtml = "";
    if (!isChecked && state.hintStage > 0) {
      if (state.hintStage === 1) {
        hintHtml =
          '<div class="detail-block" style="background:var(--warn-soft);border-color:var(--warn-border);">' +
            '<div style="font-family:var(--font-mono);font-weight:700;letter-spacing:0.06em;">' + App.escapeHtml(App.maskSyllables(item.word, item.syllables)) + "</div>" +
            '<div style="font-size:0.76rem;color:var(--warn);">提示 1/2（音节骨架 · ' + item.word.length + " 字母 · 计入需巩固）</div>" +
          "</div>";
      } else {
        hintHtml =
          '<div class="detail-block" style="background:var(--warn-soft);border-color:var(--warn-border);">' +
            App.buildSyllableChipsHtml(item.syllables, item.word) +
            '<div style="font-size:0.8rem;color:var(--warn);">💡 ' + App.escapeHtml(item.hint || "按音节分段拼读") + "</div>" +
          "</div>";
      }
    }

    var inputAreaHtml = "";
    if (mp.keyboardMode === "builtin") {
      var slotCls = "spell-slot" + (state.wordState === "checked_correct" ? " state-correct" : state.wordState === "checked_wrong" ? " state-wrong" : "");
      var shownVal = state.wordState === "checked_correct" ? item.word : state.inputDraft;
      var showClear = !!(shownVal && state.wordState !== "checked_correct");
      inputAreaHtml =
        '<div class="' + slotCls + '">' +
          '<div class="spell-slot-text" id="spellSlotText">' +
            (shownVal ? App.escapeHtml(shownVal) + (state.wordState !== "checked_correct" ? '<span class="spell-cursor"></span>' : "") : '<span class="spell-placeholder">' + (state.wordState === "checked_wrong" ? "重新拼写巩固，或点右下角下一词 →" : "听美音后点击下方字母拼写…") + '</span><span class="spell-cursor"></span>') +
          "</div>" +
          '<span id="spellLenBadge" style="font-size:0.74rem;color:var(--text-muted);flex-shrink:0;">' + (showClear ? shownVal.length + " 字符" : "") + "</span>" +
          '<button type="button" class="icon-btn' + (showClear ? "" : " hidden") + '" id="clearSpellBtn" style="min-width:34px;min-height:34px;" aria-label="清空">✕</button>' +
        "</div>";
    } else {
      var sysCls = "spell-sys-input" + (state.wordState === "checked_correct" ? " state-correct" : state.wordState === "checked_wrong" ? " state-wrong" : "");
      var sysVal = state.wordState === "checked_correct" ? item.word : state.inputDraft;
      var sysBtnsHtml = "";
      if (!isChecked) {
        sysBtnsHtml =
          '<button type="button" class="btn btn-warn btn-sm" id="sysHintBtn"' + (state.hintStage >= 2 ? " disabled" : "") + ">💡 提示</button>" +
          '<button type="button" class="btn btn-sm" id="sysGiveUpBtn">不会</button>' +
          '<button type="button" class="btn btn-primary btn-sm" style="flex:1;" id="sysSubmitBtn">✓ 检查拼写</button>';
      } else if (state.wordState === "checked_wrong") {
        sysBtnsHtml =
          '<button type="button" class="btn btn-soft btn-sm" style="flex:1;" id="sysRetryBtn">✓ 再试巩固</button>' +
          '<button type="button" class="btn btn-primary btn-sm" style="flex:1;" id="sysNextBtn">' + (idx + 1 >= total ? "查看报告 →" : "下一词 →") + "</button>";
      } else {
        sysBtnsHtml =
          '<button type="button" class="btn btn-primary btn-sm" style="flex:1;" id="sysNextBtn">' + (idx + 1 >= total ? "查看报告 →" : "下一词 →") + "</button>";
      }
      inputAreaHtml =
        '<div style="display:flex;flex-direction:column;gap:8px;">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;">' +
            '<button type="button" class="btn btn-sm btn-soft" id="backBuiltinKbBtn">🛡️ 切回无剧透键盘</button>' +
            '<span style="font-size:0.76rem;color:var(--text-muted);">系统输入法模式</span>' +
          "</div>" +
          '<input type="text" id="sysSpellInput" class="' + sysCls + '" value="' + App.escapeHtml(sysVal) + '" ' +
            (state.wordState === "checked_correct" ? "readonly " : "") +
            'placeholder="' + (state.wordState === "checked_wrong" ? "可重拼巩固，或直接点下一词" : "输入英文拼写") + '" autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false" enterkeyhint="done" inputmode="latin" />' +
          '<div style="display:flex;gap:8px;">' + sysBtnsHtml + "</div>" +
        "</div>";
    }

    var feedbackHtml = "";
    if (isChecked) {
      var firstRes = state.results[idx];
      var fbCls = "feedback-box ";
      var fbTitle = "";
      if (state.wordState === "checked_correct") {
        if (state.lastRetryMatched) {
          fbCls += "is-correct";
          fbTitle = "✓ 重拼正确！肌肉记忆已加深（本词仍记需巩固）";
        } else if (firstRes && firstRes.status === "assisted") {
          fbCls += "is-assisted";
          fbTitle = "✓ 拼对（用了提示，已入库巩固）";
        } else {
          fbCls += "is-correct";
          fbTitle = "✓ 一次全对！";
        }
      } else {
        fbCls += "is-wrong";
        fbTitle = state.lastCheckedInput ? "✕ 拼写有出入（对照红黄字母纠偏）" : "👀 标准拼写";
      }

      var diffHtml = state.wordState === "checked_wrong" && state.lastCheckedInput
        ? App.renderDiffHtml(state.lastCheckedInput, item.word)
        : "";

      feedbackHtml =
        '<div class="' + fbCls + '">' +
          '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">' +
            '<strong style="font-size:0.88rem;">' + fbTitle + "</strong>" +
            '<button type="button" class="btn btn-sm" id="fbSpeakBtn">🔊 再听</button>' +
          "</div>" +
          diffHtml +
          '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">' +
            '<strong style="font-family:var(--font-serif);font-size:1.15rem;">' + App.escapeHtml(item.word) + "</strong>" +
            App.buildSyllableChipsHtml(item.syllables, item.word) +
          "</div>" +
          (item.hint ? '<div style="font-size:0.8rem;color:var(--text-secondary);">💡 ' + App.escapeHtml(item.hint) + "</div>" : "") +
          (item.note ? '<div style="font-size:0.8rem;color:var(--text-secondary);">📖 ' + App.escapeHtml(item.note) + "</div>" : "") +
        "</div>";
    }

    return (
      '<div class="dict-stage-card">' +
        '<div class="progress-track"><div class="progress-fill" style="width:' + pct + '%;"></div></div>' +
        '<div class="dict-stage-head">' +
          '<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">' +
            '<span style="font-weight:800;font-size:0.9rem;">第 ' + (idx + 1) + " / " + total + " 词</span>" +
            stubTag +
          "</div>" +
          '<div style="display:flex;align-items:center;gap:8px;font-size:0.78rem;font-weight:700;">' +
            '<span style="color:var(--success);">✓' + cClean + "</span>" +
            '<span style="color:var(--warn);">💡' + cAssist + "</span>" +
            '<span style="color:var(--danger);">✕' + cMiss + "</span>" +
            (state.results.length > 0 ? '<button type="button" class="btn btn-sm" id="dictFinishEarlyBtn">结算(' + state.results.length + ")</button>" : "") +
          "</div>" +
        "</div>" +
        '<div class="prompt-card">' +
          '<div class="audio-hero-inline">' +
            '<button type="button" class="play-circle' + (isSpeaking ? " speaking" : "") + '" id="dictPlayBtn" aria-label="播放单词美音"><span class="soundwave" aria-hidden="true"><span></span><span></span><span></span><span></span></span></button>' +
            '<div style="flex:1 1 auto;min-width:0;">' +
              '<div style="font-weight:700;font-size:0.9rem;">点圆钮听美音（' + App.getRatePref() + "x）</div>" +
              '<div style="font-size:0.76rem;color:var(--text-muted);">' + (isBlind ? "👁️ 盲听模式 · 先辨音拼写" : "🎧 听音 + 词义/语境拼写") + "</div>" +
            "</div>" +
          "</div>" +
          promptBody +
        "</div>" +
        hintHtml +
        inputAreaHtml +
        feedbackHtml +
      "</div>"
    );
  }

  function renderSummaryView() {
    var results = state.results;
    var total = results.length;
    var clean = 0, assisted = 0, missed = 0;
    var issueWords = [];
    results.forEach(function (r) {
      if (r.status === "clean") clean++;
      else if (r.status === "assisted") { assisted++; issueWords.push(r.wordObj); }
      else { missed++; issueWords.push(r.wordObj); }
    });
    var acc = total > 0 ? (clean / total) * 100 : 0;
    var accStr = acc.toFixed(1) + "%";
    var reportText = App.buildAiReportText(getCurrentReportCtx(), results);

    var filtered = state.summaryFilter === "issues"
      ? results.filter(function (r) { return r.status !== "clean"; })
      : results;

    var rowsHtml = filtered.length === 0
      ? '<div style="text-align:center;padding:18px;color:var(--text-muted);">本轮零错词！🎉</div>'
      : filtered.map(function (r, idx) {
          var badge = r.status === "clean"
            ? '<span class="badge badge-success">全对</span>'
            : r.status === "assisted"
              ? '<span class="badge badge-warn">提示</span>'
              : '<span class="badge badge-danger">' + App.escapeHtml(r.firstInput ? "拼作 " + r.firstInput : "未拼出") + "</span>";
          return (
            '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:9px 0;border-bottom:1px solid var(--border);" data-sum-word-idx="' + idx + '">' +
              '<div style="display:flex;align-items:center;gap:8px;min-width:0;">' +
                '<button type="button" class="wall-mini-btn" data-sum-speak="' + App.escapeHtml(r.word) + '">🔊</button>' +
                '<div style="min-width:0;">' +
                  '<div style="font-weight:700;font-family:var(--font-serif);">' + App.escapeHtml(r.word) + "</div>" +
                  '<div style="font-size:0.76rem;color:var(--text-muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + App.escapeHtml(r.wordObj.meaning || "") + "</div>" +
                "</div>" +
              "</div>" +
              badge +
            "</div>"
          );
        }).join("");

    return (
      '<div class="card" style="display:flex;flex-direction:column;gap:12px;">' +
        '<div style="display:flex;align-items:center;justify-content:space-between;">' +
          '<div>' +
            '<div style="font-size:0.8rem;color:var(--text-muted);">' + App.escapeHtml(state.scopeMeta.baseName) + " · 结算</div>" +
            '<div style="font-size:2rem;font-weight:800;color:' + (acc < 75 ? "var(--danger)" : acc < 90 ? "var(--warn)" : "var(--success)") + ';">' + accStr + "</div>" +
          "</div>" +
          '<div class="badge">⏱️ 听写 ' + state.elapsedMin + "m</div>" +
        "</div>" +
        '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;text-align:center;">' +
          '<div class="kpi-box"><div class="kpi-val" style="color:var(--success);">' + clean + '</div><div class="kpi-lbl">一次全对</div></div>' +
          '<div class="kpi-box"><div class="kpi-val" style="color:var(--warn);">' + assisted + '</div><div class="kpi-lbl">提示拼出</div></div>' +
          '<div class="kpi-box"><div class="kpi-val" style="color:var(--danger);">' + missed + '</div><div class="kpi-lbl">错 / 跳</div></div>' +
        "</div>" +
        (acc < 75 ? '<div class="banner banner-warn"><strong>🛟 动态缓冲阀提醒（&lt;75%）</strong>先练一遍本轮错词巩固，无需急着推新课！</div>' : "") +
        '<div class="detail-block">' +
          '<div class="detail-label"><span>⏱️ 今日总耗时（选填，用于减压阀记录）</span></div>' +
          '<div class="h-scroll">' +
            ["1h20m", "1h35m", "1h45m", "2h"].map(function (t) {
              return '<button type="button" class="pill-btn' + (state.totalStudyTimeInput === t ? " active" : "") + '" data-time-chip="' + t + '">' + t + "</button>";
            }).join("") +
          "</div>" +
          '<input type="text" id="totalStudyTimeInput" class="text-input" value="' + App.escapeHtml(state.totalStudyTimeInput) + '" placeholder="手动输入如 1h40m" />' +
        "</div>" +
        '<div class="detail-block">' +
          '<div class="detail-label"><span>📋 发给 AI 的标准报告（已自动存入历史报告箱）</span></div>' +
          '<textarea id="sumReportTa" class="text-input" readonly style="min-height:92px;font-family:var(--font-mono);font-size:13px;">' + App.escapeHtml(reportText) + "</textarea>" +
          '<button type="button" class="btn btn-primary btn-block" id="sumCopyReportBtn">📋 复制报告发给 AI</button>' +
        "</div>" +
        (issueWords.length > 0 ? '<button type="button" class="btn btn-warn btn-block" id="sumDrillIssuesBtn">🔁 只把这 ' + issueWords.length + " 个错词回炉练一遍</button>" : "") +
        '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">' +
          '<button type="button" class="btn" id="sumRestartBtn">↻ 再练一轮</button>' +
          '<button type="button" class="btn" id="sumPreviewBtn">📖 回到预习</button>' +
        "</div>" +
        '<div style="display:flex;gap:6px;">' +
          '<button type="button" class="pill-btn' + (state.summaryFilter === "all" ? " active" : "") + '" data-sum-flt="all">全部 (' + total + ")</button>" +
          '<button type="button" class="pill-btn' + (state.summaryFilter === "issues" ? " active" : "") + '" data-sum-flt="issues">仅看错/提示 (' + issueWords.length + ")</button>" +
        "</div>" +
        "<div>" + rowsHtml + "</div>" +
      "</div>"
    );
  }

  function render() {
    var root = document.getElementById("tab-dictation");
    if (!root) return;
    if (!state.scopeId) {
      startSession({ scopeId: getDefaultScopeId(), groupIdx: -1 });
      return;
    }

    var cfg = resolveScopeConfig(state.scopeId);
    var topHtml = state.phase === "practice" ? renderTopControls(cfg) : "";
    var mainHtml = state.phase === "summary"
      ? renderSummaryView()
      : state.mode === "preview"
        ? renderPreviewView()
        : renderPracticeCard();

    root.innerHTML = topHtml + mainHtml;
    bindEvents(root, cfg);
    syncImmersiveChrome();
  }

  function bindEvents(root, cfg) {
    var scopeBtn = root.querySelector("#dictScopeBtn");
    if (scopeBtn) scopeBtn.addEventListener("click", openScopePickerSheet);

    var setBtn = root.querySelector("#dictSettingsBtn");
    if (setBtn) setBtn.addEventListener("click", openSettingsSheet);

    root.querySelectorAll("[data-dict-mode]").forEach(function (b) {
      b.addEventListener("click", function () {
        state.mode = b.getAttribute("data-dict-mode");
        state.isMiniDrill = false;
        startSession({ scopeId: state.scopeId, groupIdx: state.groupIdx });
      });
    });

    root.querySelectorAll("[data-dict-grp]").forEach(function (b) {
      b.addEventListener("click", function () {
        state.groupIdx = Number(b.getAttribute("data-dict-grp"));
        state.isMiniDrill = false;
        startSession({ scopeId: state.scopeId, groupIdx: state.groupIdx });
      });
    });

    if (state.phase === "practice" && state.mode === "preview") {
      root.querySelectorAll("[data-prev-view]").forEach(function (b) {
        b.addEventListener("click", function () {
          var ds = App.loadDictStore();
          ds.prefs.previewView = b.getAttribute("data-prev-view");
          App.saveDictStore(ds);
          render();
        });
      });
      root.querySelectorAll("[data-prev-speak]").forEach(function (b) {
        b.addEventListener("click", function (e) {
          e.stopPropagation();
          App.speakWordWithPref(b.getAttribute("data-prev-speak"));
        });
      });
      root.querySelectorAll("[data-prev-idx]").forEach(function (card) {
        card.addEventListener("click", function () {
          var i = Number(card.getAttribute("data-prev-idx"));
          App.openWordDetailSheet(state.activeWords, { index: i, sourceLabel: cfg.baseName, showFuzzy: false });
        });
      });
      return;
    }

    if (state.phase === "practice") {
      var playBtn = root.querySelector("#dictPlayBtn");
      if (playBtn) playBtn.addEventListener("click", speakCurrentWord);

      var revZh = root.querySelector("#dictRevealZhBtn");
      if (revZh) {
        revZh.addEventListener("click", function () {
          state.blindRevealed = true;
          render();
        });
      }
      var togZh = root.querySelector("#dictToggleZhBtn");
      if (togZh) {
        togZh.addEventListener("click", function () {
          state.showPromptZh = !state.showPromptZh;
          render();
        });
      }
      var playEx = root.querySelector("#dictPlayExBtn");
      if (playEx) {
        playEx.addEventListener("click", function () {
          var cur = state.activeWords[state.currentIndex];
          if (cur) App.speakExampleWithPref(cur.word, cur.cloze);
        });
      }
      var fbSpeak = root.querySelector("#fbSpeakBtn");
      if (fbSpeak) fbSpeak.addEventListener("click", speakCurrentWord);

      var finishEarly = root.querySelector("#dictFinishEarlyBtn");
      if (finishEarly) finishEarly.addEventListener("click", finishRound);

      var clearBtn = root.querySelector("#clearSpellBtn");
      if (clearBtn) {
        clearBtn.addEventListener("click", function () {
          state.inputDraft = "";
          updateSpellInputDom();
        });
      }

      var backBuiltin = root.querySelector("#backBuiltinKbBtn");
      if (backBuiltin) {
        backBuiltin.addEventListener("click", function () {
          var mp = App.loadMobilePrefs();
          mp.keyboardMode = "builtin";
          App.saveMobilePrefs(mp);
          render();
        });
      }
      var sysInp = root.querySelector("#sysSpellInput");
      if (sysInp) {
        sysInp.addEventListener("input", function () {
          state.inputDraft = sysInp.value;
        });
        sysInp.addEventListener("keydown", function (e) {
          if (e.key === "Enter") {
            e.preventDefault();
            submitSpelling(false);
          }
        });
      }
      var sysHint = root.querySelector("#sysHintBtn");
      if (sysHint) sysHint.addEventListener("click", triggerHint);
      var sysGiveUp = root.querySelector("#sysGiveUpBtn");
      if (sysGiveUp) sysGiveUp.addEventListener("click", function () { submitSpelling(true); });
      var sysSub = root.querySelector("#sysSubmitBtn");
      if (sysSub) sysSub.addEventListener("click", function () { submitSpelling(false); });
      var sysRetry = root.querySelector("#sysRetryBtn");
      if (sysRetry) sysRetry.addEventListener("click", function () { submitSpelling(false); });
      var sysNext = root.querySelector("#sysNextBtn");
      if (sysNext) sysNext.addEventListener("click", advanceToNextWord);
      return;
    }

    // Summary events
    var timeInp = root.querySelector("#totalStudyTimeInput");
    if (timeInp) {
      timeInp.addEventListener("input", function () {
        state.totalStudyTimeInput = timeInp.value;
        var txt = saveOrUpdateReportInBox(false);
        var ta = root.querySelector("#sumReportTa");
        if (ta) ta.value = txt;
      });
    }
    root.querySelectorAll("[data-time-chip]").forEach(function (chip) {
      chip.addEventListener("click", function () {
        var val = chip.getAttribute("data-time-chip");
        state.totalStudyTimeInput = state.totalStudyTimeInput === val ? "" : val;
        saveOrUpdateReportInBox(false);
        render();
      });
    });

    var copyBtn = root.querySelector("#sumCopyReportBtn");
    if (copyBtn) {
      copyBtn.addEventListener("click", function () {
        var txt = saveOrUpdateReportInBox(false);
        App.copyTextWithFallback(
          txt,
          function () {
            if (state.sessionReportId) App.markReportsCopied([state.sessionReportId]);
            App.showToast("📋 报告已复制，直接发给 AI 记档");
          },
          function () { App.showToast("复制受限，可长按上方文本框或去报告箱复制"); }
        );
      });
    }

    var drillBtn = root.querySelector("#sumDrillIssuesBtn");
    if (drillBtn) {
      drillBtn.addEventListener("click", function () {
        state.miniDrillWords = state.results.filter(function (r) { return r.status !== "clean"; }).map(function (r) { return r.wordObj; });
        state.isMiniDrill = true;
        startSession({ scopeId: state.scopeId, groupIdx: state.groupIdx });
      });
    }
    root.querySelector("#sumRestartBtn").addEventListener("click", function () {
      state.isMiniDrill = false;
      startSession({ scopeId: state.scopeId, groupIdx: state.groupIdx });
    });
    root.querySelector("#sumPreviewBtn").addEventListener("click", function () {
      state.isMiniDrill = false;
      state.mode = "preview";
      startSession({ scopeId: state.scopeId, groupIdx: state.groupIdx });
    });

    root.querySelectorAll("[data-sum-flt]").forEach(function (b) {
      b.addEventListener("click", function () {
        state.summaryFilter = b.getAttribute("data-sum-flt");
        render();
      });
    });
    root.querySelectorAll("[data-sum-speak]").forEach(function (b) {
      b.addEventListener("click", function (e) {
        e.stopPropagation();
        App.speakWordWithPref(b.getAttribute("data-sum-speak"));
      });
    });
    root.querySelectorAll("[data-sum-word-idx]").forEach(function (row) {
      row.addEventListener("click", function () {
        var filteredList = state.summaryFilter === "issues"
          ? state.results.filter(function (r) { return r.status !== "clean"; })
          : state.results;
        var i = Number(row.getAttribute("data-sum-word-idx"));
        if (filteredList[i]) {
          App.openWordDetailSheet(filteredList.map(function (r) { return r.wordObj; }), {
            index: i,
            sourceLabel: state.scopeMeta.baseName,
            showFuzzy: false
          });
        }
      });
    });
  }

  function doExitToPreview() {
    if (global.StudyAudio) global.StudyAudio.stop();
    state.isMiniDrill = false;
    state.mode = "preview";
    startSession({ scopeId: state.scopeId, groupIdx: state.groupIdx });
  }

  function exitImmersive() {
    if (state.phase === "practice" && state.mode !== "preview") {
      if (state.results.length > 0) {
        App.openSheet({
          titleHtml: "<span>⏸ 离开当前听写？</span>",
          bodyHtml:
            '<div style="font-size:0.88rem;color:var(--text-secondary);">本轮已完成 <strong>' + state.results.length + " / " + state.activeWords.length + "</strong> 词，请选择处理方式：</div>" +
            '<button type="button" class="btn btn-primary btn-block" id="exitSettleBtn">📋 结算已答 ' + state.results.length + " 词并生成报告</button>" +
            '<button type="button" class="btn btn-danger-ghost btn-block" id="exitDiscardBtn">🚪 不结算，直接回到预习</button>' +
            '<button type="button" class="btn btn-block" id="exitContinueBtn">🎧 继续听写</button>',
          onMount: function (bodyEl) {
            bodyEl.querySelector("#exitSettleBtn").addEventListener("click", function () {
              App.closeSheet();
              finishRound();
            });
            bodyEl.querySelector("#exitDiscardBtn").addEventListener("click", function () {
              App.closeSheet();
              doExitToPreview();
            });
            bodyEl.querySelector("#exitContinueBtn").addEventListener("click", function () {
              App.closeSheet();
            });
          }
        });
        return;
      }
      doExitToPreview();
    }
  }

  function onEnter(params) {
    if (params && params.scopeId) {
      if (typeof params.mode === "string") state.mode = params.mode;
      else if (state.mode === "preview") state.mode = "dictation";
      state.isMiniDrill = false;
      startSession({ scopeId: params.scopeId, groupIdx: typeof params.groupIdx === "number" ? params.groupIdx : -1 });
    } else if (!state.scopeId) {
      startSession({ scopeId: getDefaultScopeId(), groupIdx: -1 });
    } else {
      render();
    }
  }

  function onLeave() {
    if (global.StudyAudio) global.StudyAudio.stop();
    syncImmersiveChrome();
  }

  App.modules.dictation = {
    onEnter: onEnter,
    onLeave: onLeave,
    render: render,
    exitImmersive: exitImmersive
  };
})(typeof window !== "undefined" ? window : globalThis);
