/* ============================================================================
 * review.js —— Tab 1「📅 今日复习」
 * 支持：
 *   1. 自动按 status.js 计算艾宾浩斯 +1/+2/+4 到期词包 + 在库顽固错词
 *   2. 双视图一键切换：单卡大字速刷（支持横滑标熟/模糊） + 双列极简卡片墙
 *   3. 逐词连播吸底迷你播控条 + Media Session 锁屏/耳机切词
 *   4. 一键送去全量/模糊+顽固词听写 & 复制轻复习打卡（同步写入历史报告箱）
 * ============================================================================ */
(function (global) {
  "use strict";

  var App = global.MobileApp;

  var state = {
    targetDay: 1,
    filterMode: "all", // "all" | "fuzzy" | "stubborn"
    cardIdx: 0,
    flipped: false,
    completed: false,
    autoList: {
      active: false,
      paused: false,
      idx: 0,
      words: [],
      timer: null
    }
  };

  function buildSectionsAndPool() {
    var prefs = App.loadReviewPrefs();
    var fuzzyMap = prefs.fuzzyMap || {};
    var stubbornList = App.getActiveStubbornWords().map(function (w) {
      return Object.assign({}, w, {
        _sourceLabel: "🔥 顽固 " + ((w._stubborn && w._stubborn.streak) || 0) + "/3",
        _isStubborn: true
      });
    });

    var dueInfo = App.computeDueDecksForDay(state.targetDay);
    var dueSections = [];
    var dueWords = [];

    dueInfo.active.forEach(function (d) {
      var deck = App.findDeckById(d.deckId);
      if (!deck || !Array.isArray(deck.words)) return;
      var words = deck.words.map(function (w) {
        return Object.assign({}, w, {
          _deckId: deck.id,
          _sourceLabel: deck.id + " · " + d.nodeLabels.join("/"),
          _isStubborn: !!App.getActiveStubbornMeta(w.word)
        });
      });
      dueSections.push({
        deckId: deck.id,
        nodeLabels: d.nodeLabels,
        groupLabel: "全部",
        words: words
      });
      dueWords = dueWords.concat(words);
    });

    // Deduplicate flat pool for flashcard / auto-play while preserving stubborn priority
    var seen = new Set();
    var allPool = [];
    stubbornList.concat(dueWords).forEach(function (w) {
      var k = App.normalizeWord(w.word).toLowerCase();
      if (!k || seen.has(k)) return;
      seen.add(k);
      allPool.push(w);
    });

    var fuzzyPool = allPool.filter(function (w) {
      return !!fuzzyMap[App.normalizeWord(w.word).toLowerCase()];
    });

    var filteredPool = allPool;
    if (state.filterMode === "fuzzy") filteredPool = fuzzyPool;
    else if (state.filterMode === "stubborn") filteredPool = stubbornList;

    return {
      stubbornList: stubbornList,
      dueSections: dueSections,
      allPool: allPool,
      fuzzyPool: fuzzyPool,
      filteredPool: filteredPool,
      fuzzyMap: fuzzyMap
    };
  }

  function toggleFuzzyWord(word) {
    var key = App.normalizeWord(word).toLowerCase();
    if (!key) return false;
    var prefs = App.loadReviewPrefs();
    if (!App.isPlainObject(prefs.fuzzyMap)) prefs.fuzzyMap = {};
    if (prefs.fuzzyMap[key]) delete prefs.fuzzyMap[key];
    else prefs.fuzzyMap[key] = true;
    App.saveReviewPrefs(prefs);
    App.triggerHaptic(10);
    return !!prefs.fuzzyMap[key];
  }

  function setFuzzyWord(word, isFuzzy) {
    var key = App.normalizeWord(word).toLowerCase();
    if (!key) return;
    var prefs = App.loadReviewPrefs();
    if (!App.isPlainObject(prefs.fuzzyMap)) prefs.fuzzyMap = {};
    if (isFuzzy) prefs.fuzzyMap[key] = true;
    else delete prefs.fuzzyMap[key];
    App.saveReviewPrefs(prefs);
  }

  /* ============================================================================
   * Auto-Play List + Media Session API
   * ============================================================================ */
  function updateMediaSession(wordObj, idx, total) {
    if (!("mediaSession" in global.navigator)) return;
    try {
      if (typeof global.MediaMetadata === "function") {
        global.navigator.mediaSession.metadata = new global.MediaMetadata({
          title: wordObj.word,
          artist: (wordObj.ipa ? wordObj.ipa + " · " : "") + (wordObj.meaning || ""),
          album: "四级今日复习 · 学习日 #" + state.targetDay + " (" + (idx + 1) + "/" + total + ")"
        });
      }
      global.navigator.mediaSession.setActionHandler("play", function () {
        if (state.autoList.active && state.autoList.paused) resumeAutoList();
      });
      global.navigator.mediaSession.setActionHandler("pause", function () {
        if (state.autoList.active && !state.autoList.paused) pauseAutoList();
      });
      global.navigator.mediaSession.setActionHandler("previoustrack", function () {
        stepAutoList(-1);
      });
      global.navigator.mediaSession.setActionHandler("nexttrack", function () {
        stepAutoList(1);
      });
    } catch (e) {}
  }

  function stopAutoList() {
    if (state.autoList.timer) {
      clearTimeout(state.autoList.timer);
      state.autoList.timer = null;
    }
    state.autoList.active = false;
    state.autoList.paused = false;
    if (global.StudyAudio) global.StudyAudio.stop();
    renderMiniPlayer();
    updateSpeakingHighlight();
  }

  function pauseAutoList() {
    if (state.autoList.timer) {
      clearTimeout(state.autoList.timer);
      state.autoList.timer = null;
    }
    state.autoList.paused = true;
    if (global.StudyAudio) global.StudyAudio.stop();
    renderMiniPlayer();
  }

  function resumeAutoList() {
    if (!state.autoList.active) return;
    state.autoList.paused = false;
    playAutoCurrent();
  }

  function stepAutoList(delta) {
    if (!state.autoList.active || !state.autoList.words.length) return;
    if (state.autoList.timer) {
      clearTimeout(state.autoList.timer);
      state.autoList.timer = null;
    }
    var n = state.autoList.words.length;
    state.autoList.idx = (state.autoList.idx + delta + n) % n;
    state.autoList.paused = false;
    playAutoCurrent();
  }

  function playAutoCurrent() {
    if (!state.autoList.active || state.autoList.paused) return;
    var list = state.autoList.words;
    if (!list.length || state.autoList.idx >= list.length) {
      stopAutoList();
      App.showToast("✅ 逐词连播已完成");
      return;
    }

    var item = list[state.autoList.idx];
    var mPrefs = App.loadMobilePrefs();
    renderMiniPlayer();
    updateSpeakingHighlight(item.word);
    updateMediaSession(item, state.autoList.idx, list.length);

    if (global.StudyAudio && state.autoList.idx + 1 < list.length) {
      global.StudyAudio.preloadWordAndExample(list[state.autoList.idx + 1].word);
    }

    App.speakWordWithPref(item.word, function () {
      if (!state.autoList.active || state.autoList.paused) return;
      if (mPrefs.autoListMode === "word_example" && item.cloze) {
        state.autoList.timer = setTimeout(function () {
          if (!state.autoList.active || state.autoList.paused) return;
          App.speakExampleWithPref(item.word, item.cloze, function () {
            if (!state.autoList.active || state.autoList.paused) return;
            scheduleNextAuto();
          });
        }, 420);
      } else {
        scheduleNextAuto();
      }
    });
  }

  function scheduleNextAuto() {
    state.autoList.timer = setTimeout(function () {
      if (!state.autoList.active || state.autoList.paused) return;
      state.autoList.idx++;
      if (state.autoList.idx >= state.autoList.words.length) {
        stopAutoList();
        App.showToast("✅ 本轮逐词连播完毕");
        return;
      }
      playAutoCurrent();
    }, 650);
  }

  function startAutoList(words) {
    if (!words || !words.length) {
      App.showToast("当前列表暂无可连播的单词");
      return;
    }
    stopAutoList();
    state.autoList.active = true;
    state.autoList.paused = false;
    state.autoList.idx = 0;
    state.autoList.words = words.slice();
    playAutoCurrent();
  }

  function updateSpeakingHighlight(word) {
    var container = document.getElementById("tab-review");
    if (!container) return;
    var low = word ? App.normalizeWord(word).toLowerCase() : "";
    container.querySelectorAll(".wall-card.is-speaking").forEach(function (el) {
      el.classList.remove("is-speaking");
    });
    if (low) {
      container.querySelectorAll('.wall-card[data-word-key="' + CSS.escape(low) + '"]').forEach(function (el) {
        el.classList.add("is-speaking");
      });
    }
  }

  function renderMiniPlayer() {
    var slot = document.getElementById("miniPlayerSlot");
    if (!slot) return;
    if (!state.autoList.active || App.getCurrentTab() !== "review") {
      slot.classList.add("hidden");
      slot.innerHTML = "";
      return;
    }
    var item = state.autoList.words[state.autoList.idx] || {};
    var mPrefs = App.loadMobilePrefs();
    var rate = App.getRatePref();
    slot.classList.remove("hidden");
    slot.innerHTML =
      '<div style="min-width:0;flex:1 1 auto;">' +
        '<div style="font-weight:700;font-size:0.92rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' +
          "🎙️ " + App.escapeHtml(item.word || "") +
          ' <span style="font-size:0.76rem;color:var(--text-muted);font-weight:500;">(' + (state.autoList.idx + 1) + "/" + state.autoList.words.length + ")</span>" +
        "</div>" +
        '<div style="font-size:0.75rem;color:var(--text-secondary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' +
          App.escapeHtml(item.meaning || "") +
        "</div>" +
      "</div>" +
      '<div style="display:flex;align-items:center;gap:4px;flex-shrink:0;">' +
        '<button type="button" class="btn btn-sm" id="mpModeBtn" title="切换只读词或词+例句">' + (mPrefs.autoListMode === "word_example" ? "词+句" : "只读词") + "</button>" +
        '<button type="button" class="btn btn-sm" id="mpRateBtn">' + rate + "x</button>" +
        '<button type="button" class="btn btn-sm" id="mpPrevBtn" aria-label="上一词">⏮</button>' +
        '<button type="button" class="btn btn-sm btn-primary" id="mpToggleBtn" aria-label="播放暂停">' + (state.autoList.paused ? "▶" : "⏸") + "</button>" +
        '<button type="button" class="btn btn-sm" id="mpNextBtn" aria-label="下一词">⏭</button>' +
        '<button type="button" class="btn btn-sm" id="mpCloseBtn" aria-label="关闭连播">✕</button>' +
      "</div>";

    slot.querySelector("#mpModeBtn").addEventListener("click", function () {
      var mp = App.loadMobilePrefs();
      mp.autoListMode = mp.autoListMode === "word_example" ? "word" : "word_example";
      App.saveMobilePrefs(mp);
      renderMiniPlayer();
    });
    slot.querySelector("#mpRateBtn").addEventListener("click", function () {
      var rates = [0.75, 0.9, 1.0];
      var cur = App.getRatePref();
      var next = rates[(rates.indexOf(cur) + 1) % rates.length];
      var ds = App.loadDictStore();
      ds.prefs.rate = next;
      App.saveDictStore(ds);
      var rp = App.loadReviewPrefs();
      rp.rate = next;
      App.saveReviewPrefs(rp);
      renderMiniPlayer();
    });
    slot.querySelector("#mpPrevBtn").addEventListener("click", function () { stepAutoList(-1); });
    slot.querySelector("#mpToggleBtn").addEventListener("click", function () {
      if (state.autoList.paused) resumeAutoList();
      else pauseAutoList();
    });
    slot.querySelector("#mpNextBtn").addEventListener("click", function () { stepAutoList(1); });
    slot.querySelector("#mpCloseBtn").addEventListener("click", stopAutoList);
  }

  /* ============================================================================
   * Handoff & Light Review Report
   * ============================================================================ */
  function sendToDictation(onlyWeak, poolData) {
    stopAutoList();
    var targetWords = [];
    var seen = new Set();
    if (onlyWeak) {
      poolData.stubbornList.concat(poolData.fuzzyPool).forEach(function (w) {
        var k = App.normalizeWord(w.word).toLowerCase();
        if (k && !seen.has(k)) { seen.add(k); targetWords.push(w); }
      });
    } else {
      poolData.allPool.forEach(function (w) {
        var k = App.normalizeWord(w.word).toLowerCase();
        if (k && !seen.has(k)) { seen.add(k); targetWords.push(w); }
      });
    }
    if (!targetWords.length) {
      App.showToast(onlyWeak ? "当前没有模糊词或顽固词" : "当前学习日没有到期单词");
      return;
    }

    var deckIds = poolData.dueSections.map(function (s) { return s.deckId; });
    App.saveTodayReviewHandoff({
      createdAt: new Date().toISOString(),
      label: (onlyWeak ? "模糊+顽固词精练" : "今日到期复习全量") + "（学习日 #" + state.targetDay + "）",
      deckIds: deckIds,
      words: targetWords,
      isTodayReview: true
    });
    App.switchTab("dictation", { scopeId: "today-review", mode: "dictation" });
  }

  function copyLightReport(poolData) {
    var fuzzyWords = [];
    poolData.allPool.forEach(function (w) {
      var k = App.normalizeWord(w.word).toLowerCase();
      if (k && poolData.fuzzyMap[k]) fuzzyWords.push(w.word);
    });
    var text = App.buildLightReviewReportText({
      date: App.todayStr(),
      targetDay: state.targetDay,
      stubbornCount: poolData.stubbornList.length,
      dueSections: poolData.dueSections,
      fuzzyWords: fuzzyWords
    });
    var saved = App.saveReportToBox({
      date: App.todayStr(),
      kind: "light_review",
      title: "艾宾浩斯轻复习 · 学习日 #" + state.targetDay,
      summary: "顽固 " + poolData.stubbornList.length + " 词 + 到期 " + poolData.dueSections.length + " 包",
      text: text,
      copied: false
    });
    App.copyTextWithFallback(
      text,
      function () {
        if (saved && saved.id) App.markReportsCopied([saved.id]);
        App.showToast("📋 已复制轻复习打卡（已存报告箱）");
      },
      function () { App.showToast("已写入历史报告箱，请到看板复制"); }
    );
  }

  /* ============================================================================
   * Render Flashcard View & Wall View
   * ============================================================================ */
  function renderFlashcardSection(poolData) {
    var list = poolData.filteredPool;
    var rPrefs = App.loadReviewPrefs();
    var viewMode = rPrefs.viewMode || "full";

    if (!list.length) {
      return (
        '<div class="card" style="text-align:center;padding:28px 16px;">' +
          '<div style="font-size:2rem;">🎉</div>' +
          '<div style="font-weight:700;margin-top:6px;">' +
            (state.filterMode === "fuzzy" ? "目前没有标为模糊的单词" : "当前学习日暂无到期复习词") +
          "</div>" +
          '<div style="font-size:0.84rem;color:var(--text-muted);margin-top:4px;">可切换上方学习日，或到听写自测继续练词。</div>' +
        "</div>"
      );
    }

    if (state.completed) {
      var fuzzyCnt = poolData.fuzzyPool.length;
      return (
        '<div class="card" style="text-align:center;padding:22px 16px;display:flex;flex-direction:column;gap:12px;">' +
          '<div style="font-size:2.2rem;">✨</div>' +
          '<div style="font-size:1.15rem;font-weight:700;">本轮速刷完成！共过 ' + list.length + " 词</div>" +
          '<div style="font-size:0.86rem;color:var(--text-secondary);">其中已标模糊 <strong>' + fuzzyCnt + "</strong> 词 · 在库顽固词 <strong>" + poolData.stubbornList.length + "</strong> 词</div>" +
          '<button type="button" class="btn btn-primary btn-block" id="fcFinishWeakBtn">🔖 仅送模糊+顽固词去听写</button>' +
          '<button type="button" class="btn btn-soft btn-block" id="fcFinishAllBtn">🎧 送全部到期词去听写</button>' +
          '<button type="button" class="btn btn-block" id="fcFinishReportBtn">📋 复制轻复习打卡发给 AI</button>' +
          '<button type="button" class="btn btn-sm" id="fcRestartBtn" style="align-self:center;">↻ 再刷一遍卡片</button>' +
        "</div>"
      );
    }

    if (state.cardIdx >= list.length) state.cardIdx = list.length - 1;
    if (state.cardIdx < 0) state.cardIdx = 0;

    var item = list[state.cardIdx];
    var low = App.normalizeWord(item.word).toLowerCase();
    var isFuzzy = !!poolData.fuzzyMap[low];
    var pct = Math.round(((state.cardIdx + 1) / list.length) * 100);

    var frontHtml = "";
    if (!state.flipped) {
      var showWord = viewMode !== "hide_en";
      var showZh = viewMode !== "hide_zh";
      frontHtml =
        '<div class="flashcard-front">' +
          (showWord
            ? '<div class="fc-word">' + App.escapeHtml(item.word) + "</div>" +
              (item.ipa ? '<div class="ipa-tag">' + App.escapeHtml(item.ipa) + "</div>" : "")
            : '<div class="masked-chip" style="font-size:0.95rem;padding:8px 16px;">🙈 英文已遮罩（听音或翻面揭晓）</div>') +
          '<button type="button" class="fc-speak-btn" id="fcSpeakBtn" aria-label="播放单词美音">🔊</button>' +
          (showZh
            ? '<div class="fc-meaning">' + (item.pos ? '<span class="pos-tag" style="margin-right:6px;">' + App.escapeHtml(item.pos) + "</span>" : "") + App.escapeHtml(item.meaning || "") + "</div>"
            : '<div class="masked-chip">🙈 中文释义已遮罩</div>') +
          '<div class="fc-hint-tip">点卡片空白处翻看详解 · 右滑熟了 / 左滑标模糊</div>' +
        "</div>";
    } else {
      frontHtml =
        '<div class="flashcard-back">' +
          '<div class="fc-back-head">' +
            "<div>" +
              '<div style="font-family:var(--font-serif);font-size:1.55rem;font-weight:700;">' + App.escapeHtml(item.word) + "</div>" +
              (item.ipa ? '<div class="ipa-tag">' + App.escapeHtml(item.ipa) + "</div>" : "") +
            "</div>" +
            '<button type="button" class="btn btn-sm btn-primary" id="fcSpeakBtn">🔊 美音</button>' +
          "</div>" +
          '<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">' +
            (item.pos ? '<span class="pos-tag">' + App.escapeHtml(item.pos) + "</span>" : "") +
            '<span style="font-weight:700;font-size:1rem;">' + App.escapeHtml(item.meaning || "") + "</span>" +
          "</div>" +
          '<div class="detail-block">' +
            '<div class="detail-label"><span>🧩 音节与钩子</span></div>' +
            App.buildSyllableChipsHtml(item.syllables, item.word) +
            (item.hint ? '<div style="font-size:0.82rem;color:var(--text-secondary);">💡 ' + App.escapeHtml(item.hint) + "</div>" : "") +
          "</div>" +
          (item.collocation
            ? '<div class="detail-block">' +
                '<div class="detail-label"><span>🔗 搭配</span></div>' +
                '<div style="font-size:0.9rem;">' + App.highlightTargetInText(item.collocation, item.word) + "</div>" +
                (item.collocationZh ? '<div style="font-size:0.8rem;color:var(--text-secondary);">' + App.escapeHtml(item.collocationZh) + "</div>" : "") +
              "</div>"
            : "") +
          (item.cloze
            ? '<div class="detail-block">' +
                '<div class="detail-label"><span>📝 例句</span><button type="button" class="btn btn-sm btn-soft" id="fcSpeakExBtn">🔊 听例句</button></div>' +
                '<div style="font-size:0.88rem;">' + App.renderClozeHtml(item.cloze, item.word, true) + "</div>" +
                (item.clozeZh ? '<div style="font-size:0.8rem;color:var(--text-secondary);">' + App.escapeHtml(item.clozeZh) + "</div>" : "") +
              "</div>"
            : "") +
          (item.note
            ? '<div class="detail-block" style="border-left:3px solid var(--accent);">' +
                '<div style="font-size:0.82rem;"><strong>📖 精讲：</strong>' + App.escapeHtml(item.note) + "</div>" +
              "</div>"
            : "") +
        "</div>";
    }

    return (
      '<div class="flashcard-stage">' +
        '<div class="progress-track"><div class="progress-fill" style="width:' + pct + '%;"></div></div>' +
        '<div class="flashcard-meta-row">' +
          '<span class="badge ' + (item._isStubborn ? "badge-danger" : "badge-accent") + '">' + App.escapeHtml(item._sourceLabel || "复习") + "</span>" +
          '<span>' + (isFuzzy ? '<span class="badge badge-warn">🔖 已标模糊</span> ' : "") + (state.cardIdx + 1) + " / " + list.length + "</span>" +
        "</div>" +
        '<div class="flashcard" id="reviewFlashcard">' +
          '<div class="fc-swipe-stamp hidden" id="swipeStamp"></div>' +
          frontHtml +
        "</div>" +
        '<div class="fc-actions">' +
          '<button type="button" class="btn" id="fcPrevBtn"' + (state.cardIdx <= 0 ? " disabled" : "") + ">← 上一词</button>" +
          '<button type="button" class="btn btn-warn" id="fcFuzzyBtn">🔖 模糊</button>' +
          '<button type="button" class="btn btn-success" id="fcKnownBtn">✅ 熟了</button>' +
        "</div>" +
      "</div>"
    );
  }

  function renderWallSection(poolData) {
    var rPrefs = App.loadReviewPrefs();
    var viewMode = rPrefs.viewMode || "full";
    var sections = [];

    if (state.filterMode === "all" || state.filterMode === "stubborn") {
      if (poolData.stubbornList.length) {
        sections.push({
          title: "🔥 在库顽固错词（" + poolData.stubbornList.length + " 词）",
          sourceLabel: "🔥 在库顽固错词",
          words: poolData.stubbornList
        });
      }
    }
    if (state.filterMode !== "stubborn") {
      poolData.dueSections.forEach(function (sec) {
        var words = state.filterMode === "fuzzy"
          ? sec.words.filter(function (w) { return !!poolData.fuzzyMap[App.normalizeWord(w.word).toLowerCase()]; })
          : sec.words;
        if (words.length) {
          sections.push({
            title: "📦 " + sec.deckId + "（" + sec.nodeLabels.join("/") + " · " + words.length + " 词）",
            sourceLabel: sec.deckId,
            words: words
          });
        }
      });
    }

    if (state.filterMode === "fuzzy" && poolData.stubbornList.length) {
      var fuzzyStub = poolData.stubbornList.filter(function (w) {
        return !!poolData.fuzzyMap[App.normalizeWord(w.word).toLowerCase()];
      });
      if (fuzzyStub.length) {
        sections.unshift({
          title: "🔥 模糊的顽固词（" + fuzzyStub.length + " 词）",
          sourceLabel: "🔥 在库顽固错词",
          words: fuzzyStub
        });
      }
    }

    if (!sections.length) {
      return (
        '<div class="card" style="text-align:center;padding:24px 16px;">' +
          "暂无符合当前筛选条件的词卡。" +
        "</div>"
      );
    }

    return sections
      .map(function (sec, sIdx) {
        var cards = sec.words
          .map(function (w, wIdx) {
            var low = App.normalizeWord(w.word).toLowerCase();
            var isFuzzy = !!poolData.fuzzyMap[low];
            var showEn = viewMode !== "hide_en";
            var showZh = viewMode !== "hide_zh";
            return (
              '<div class="wall-card' + (isFuzzy ? " is-fuzzy" : "") + '" data-wall-sec="' + sIdx + '" data-wall-idx="' + wIdx + '" data-word-key="' + App.escapeHtml(low) + '">' +
                '<div class="wall-top">' +
                  '<div class="wall-word">' + (showEn ? App.escapeHtml(w.word) : '<span class="masked-chip">点看英文</span>') + "</div>" +
                  '<button type="button" class="wall-mini-btn" data-quick-speak="' + App.escapeHtml(w.word) + '" aria-label="朗读">🔊</button>' +
                "</div>" +
                (showEn && w.ipa ? '<div class="ipa-tag" style="font-size:0.74rem;">' + App.escapeHtml(w.ipa) + "</div>" : "") +
                '<div class="wall-meaning">' + (showZh ? App.escapeHtml(w.meaning || "") : '<span class="masked-chip">点看中文</span>') + "</div>" +
                '<div class="wall-foot">' +
                  '<span style="font-size:0.7rem;color:var(--text-muted);">' + (w._isStubborn ? "🔥 顽固" : App.escapeHtml(w.pos || "")) + "</span>" +
                  '<button type="button" class="wall-mini-btn" data-toggle-fuzzy="' + App.escapeHtml(low) + '" aria-label="标模糊">' + (isFuzzy ? "🔖" : "☆") + "</button>" +
                "</div>" +
              "</div>"
            );
          })
          .join("");

        return (
          '<div style="display:flex;flex-direction:column;gap:8px;">' +
            '<div style="font-size:0.86rem;font-weight:700;color:var(--text-secondary);padding:2px 2px;">' + App.escapeHtml(sec.title) + "</div>" +
            '<div class="word-wall">' + cards + "</div>" +
          "</div>"
        );
      })
      .join("");
  }

  /* ============================================================================
   * Main Render & Events
   * ============================================================================ */
  function render() {
    var root = document.getElementById("tab-review");
    if (!root) return;

    var st = global.STUDY_STATUS;
    var rPrefs = App.loadReviewPrefs();
    var mPrefs = App.loadMobilePrefs();
    var poolData = buildSectionsAndPool();
    var viewMode = rPrefs.viewMode || "full";
    var displayMode = mPrefs.reviewDisplay || "flashcard";

    var cycleStr = (st && st.card && st.card.cycle) || "Cycle";
    var revState = (st && st.card && st.card.reviewState) || "未触发";

    var cycleBanner = "";
    if (revState === "待跑 R1" || revState === "待跑 R2") {
      cycleBanner =
        '<div class="banner banner-accent">' +
          "<div><strong>🌟 当前处于周期复习状态：" + App.escapeHtml(revState) + "</strong>（本轮汇总听写与总课文阅读）</div>" +
          '<div style="display:flex;gap:8px;flex-wrap:wrap;">' +
            '<button type="button" class="btn btn-sm" id="revGoStoryBtn">📖 读周期总课文</button>' +
            '<button type="button" class="btn btn-sm btn-primary" id="revGoCycleDictBtn">🎧 去汇总听写</button>' +
          "</div>" +
        "</div>";
    }

    var heroCard =
      '<div class="card hero-gradient-card" style="display:flex;flex-direction:column;gap:7px;padding:10px 11px;">' +
        '<div class="day-switcher">' +
          '<div class="day-center">' +
            '<button type="button" class="btn btn-sm" id="revPrevDayBtn" style="min-width:30px;padding:3px 7px;"' + (state.targetDay <= 1 ? " disabled" : "") + ">◀</button>" +
            '<span class="badge badge-accent">学习日 #' + state.targetDay + " · " + poolData.allPool.length + "词</span>" +
            '<button type="button" class="btn btn-sm" id="revNextDayBtn" style="min-width:30px;padding:3px 7px;">▶</button>' +
          "</div>" +
          '<button type="button" class="btn btn-sm ' + (state.autoList.active ? "btn-primary" : "") + '" id="revAutoPlayBtn">' + (state.autoList.active ? "⏹ 停播" : "▶ 连播") + "</button>" +
        "</div>" +
        '<div class="rev-cta-row">' +
          '<button type="button" class="btn btn-primary btn-sm" id="revSendAllBtn">▶ 全量听写</button>' +
          '<button type="button" class="btn btn-soft btn-sm" id="revSendWeakBtn">🔖 模糊+顽固</button>' +
          '<button type="button" class="btn btn-sm" id="revCopyLightBtn">📋 打卡</button>' +
        "</div>" +
        '<div class="review-toolbar">' +
          '<div class="seg-group" role="tablist">' +
            '<button type="button" class="seg-btn' + (displayMode === "flashcard" ? " active" : "") + '" data-rev-display="flashcard">🃏 单卡</button>' +
            '<button type="button" class="seg-btn' + (displayMode === "wall" ? " active" : "") + '" data-rev-display="wall">🧱 卡片墙</button>' +
          "</div>" +
          '<div class="seg-group">' +
            '<button type="button" class="seg-btn' + (viewMode === "full" ? " active" : "") + '" data-rev-view="full">🌐 双语</button>' +
            '<button type="button" class="seg-btn' + (viewMode === "hide_zh" ? " active" : "") + '" data-rev-view="hide_zh">🇬🇧 英</button>' +
            '<button type="button" class="seg-btn' + (viewMode === "hide_en" ? " active" : "") + '" data-rev-view="hide_en">🇨🇳 中</button>' +
          "</div>" +
        "</div>" +
        '<div class="rev-filter-row">' +
          '<button type="button" class="pill-btn' + (state.filterMode === "all" ? " active" : "") + '" data-rev-filter="all">全部 (' + poolData.allPool.length + ")</button>" +
          '<button type="button" class="pill-btn' + (state.filterMode === "fuzzy" ? " active" : "") + '" data-rev-filter="fuzzy">🔖 模糊 (' + poolData.fuzzyPool.length + ")</button>" +
          '<button type="button" class="pill-btn' + (state.filterMode === "stubborn" ? " active" : "") + '" data-rev-filter="stubborn">🔥 顽固 (' + poolData.stubbornList.length + ")</button>" +
        "</div>" +
      "</div>";

    var bodyHtml = displayMode === "flashcard"
      ? renderFlashcardSection(poolData)
      : renderWallSection(poolData);

    root.innerHTML = cycleBanner + heroCard + bodyHtml;
    bindEvents(root, poolData, displayMode);
    renderMiniPlayer();
  }

  function advanceFlashcard(listLen, markAsFuzzy) {
    var poolData = buildSectionsAndPool();
    var list = poolData.filteredPool;
    var cur = list[state.cardIdx];
    var removedFromCurrentFilter = false;
    if (cur) {
      if (markAsFuzzy === true) {
        setFuzzyWord(cur.word, true);
        App.triggerHaptic(12);
      } else if (markAsFuzzy === false) {
        if (state.filterMode === "fuzzy") removedFromCurrentFilter = true;
        setFuzzyWord(cur.word, false);
        App.triggerHaptic(8);
      }
    }
    state.flipped = false;
    if (removedFromCurrentFilter) {
      var nextListAfterRemove = buildSectionsAndPool().filteredPool;
      if (nextListAfterRemove.length === 0 || state.cardIdx >= nextListAfterRemove.length) {
        state.completed = true;
      }
    } else if (state.cardIdx + 1 >= listLen) {
      state.completed = true;
    } else {
      state.cardIdx++;
    }
    render();
    // Auto-speak next card gently when flipping forward
    if (!state.completed) {
      var nextPool = buildSectionsAndPool().filteredPool;
      var nextItem = nextPool[state.cardIdx];
      if (nextItem) App.speakWordWithPref(nextItem.word);
    }
  }

  function bindEvents(root, poolData, displayMode) {
    var goStory = root.querySelector("#revGoStoryBtn");
    if (goStory) goStory.addEventListener("click", function () { App.switchTab("readings", { subTab: "story" }); });
    var goCycDict = root.querySelector("#revGoCycleDictBtn");
    if (goCycDict) {
      goCycDict.addEventListener("click", function () {
        var cyc = global.STUDY_STATUS && global.STUDY_STATUS.card && global.STUDY_STATUS.card.cycle;
        App.switchTab("dictation", { scopeId: cyc ? "week:" + cyc : "", mode: "dictation" });
      });
    }

    root.querySelector("#revPrevDayBtn").addEventListener("click", function () {
      if (state.targetDay > 1) {
        state.targetDay--;
        state.cardIdx = 0;
        state.flipped = false;
        state.completed = false;
        stopAutoList();
        render();
      }
    });
    root.querySelector("#revNextDayBtn").addEventListener("click", function () {
      state.targetDay++;
      state.cardIdx = 0;
      state.flipped = false;
      state.completed = false;
      stopAutoList();
      render();
    });

    root.querySelector("#revSendAllBtn").addEventListener("click", function () { sendToDictation(false, poolData); });
    root.querySelector("#revSendWeakBtn").addEventListener("click", function () { sendToDictation(true, poolData); });
    root.querySelector("#revCopyLightBtn").addEventListener("click", function () { copyLightReport(poolData); });

    root.querySelectorAll("[data-rev-display]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var mp = App.loadMobilePrefs();
        mp.reviewDisplay = btn.getAttribute("data-rev-display");
        App.saveMobilePrefs(mp);
        state.flipped = false;
        state.completed = false;
        render();
      });
    });

    root.querySelectorAll("[data-rev-view]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var rp = App.loadReviewPrefs();
        rp.viewMode = btn.getAttribute("data-rev-view");
        App.saveReviewPrefs(rp);
        render();
      });
    });

    root.querySelectorAll("[data-rev-filter]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.filterMode = btn.getAttribute("data-rev-filter");
        state.cardIdx = 0;
        state.flipped = false;
        state.completed = false;
        render();
      });
    });

    root.querySelector("#revAutoPlayBtn").addEventListener("click", function () {
      if (state.autoList.active) stopAutoList();
      else startAutoList(poolData.filteredPool);
    });

    if (displayMode === "flashcard") {
      if (state.completed) {
        var fw = root.querySelector("#fcFinishWeakBtn");
        var fa = root.querySelector("#fcFinishAllBtn");
        var fr = root.querySelector("#fcFinishReportBtn");
        var rs = root.querySelector("#fcRestartBtn");
        if (fw) fw.addEventListener("click", function () { sendToDictation(true, poolData); });
        if (fa) fa.addEventListener("click", function () { sendToDictation(false, poolData); });
        if (fr) fr.addEventListener("click", function () { copyLightReport(poolData); });
        if (rs) rs.addEventListener("click", function () {
          state.cardIdx = 0;
          state.flipped = false;
          state.completed = false;
          render();
        });
        return;
      }

      var fc = root.querySelector("#reviewFlashcard");
      var list = poolData.filteredPool;
      var curItem = list[state.cardIdx];
      if (!fc || !curItem) return;

      var speakBtn = fc.querySelector("#fcSpeakBtn");
      if (speakBtn) {
        speakBtn.addEventListener("click", function (e) {
          e.stopPropagation();
          App.speakWordWithPref(curItem.word);
        });
      }
      var speakExBtn = fc.querySelector("#fcSpeakExBtn");
      if (speakExBtn) {
        speakExBtn.addEventListener("click", function (e) {
          e.stopPropagation();
          App.speakExampleWithPref(curItem.word, curItem.cloze);
        });
      }

      // Tap card to flip (unless swipe occurred)
      var swipeMoved = false;
      var startX = 0;
      var startY = 0;
      var lastDx = 0;
      var trackingHorizontal = null; // null | true | false
      var stamp = fc.querySelector("#swipeStamp");

      fc.addEventListener("touchstart", function (e) {
        if (!e.touches || !e.touches[0]) return;
        startX = e.touches[0].clientX;
        startY = e.touches[0].clientY;
        lastDx = 0;
        swipeMoved = false;
        trackingHorizontal = null;
        fc.style.transition = "none";
      }, { passive: true });

      fc.addEventListener("touchmove", function (e) {
        if (!e.touches || !e.touches[0]) return;
        var dx = e.touches[0].clientX - startX;
        var dy = e.touches[0].clientY - startY;
        if (trackingHorizontal === null) {
          if (Math.abs(dx) > 10 || Math.abs(dy) > 10) {
            trackingHorizontal = Math.abs(dx) > Math.abs(dy) * 1.2;
          }
        }
        if (!trackingHorizontal) return;
        swipeMoved = true;
        lastDx = dx;
        fc.style.transform = "translateX(" + (dx * 0.55) + "px) rotate(" + (dx * 0.02) + "deg)";
        if (stamp) {
          if (dx > 50) {
            stamp.textContent = "✅ 熟了";
            stamp.className = "fc-swipe-stamp known";
          } else if (dx < -50) {
            stamp.textContent = "🔖 标为模糊";
            stamp.className = "fc-swipe-stamp fuzzy";
          } else {
            stamp.className = "fc-swipe-stamp hidden";
          }
        }
      }, { passive: true });

      fc.addEventListener("touchend", function () {
        fc.style.transition = "";
        fc.style.transform = "";
        if (stamp) stamp.className = "fc-swipe-stamp hidden";
        if (trackingHorizontal && lastDx > 72) {
          advanceFlashcard(list.length, false);
        } else if (trackingHorizontal && lastDx < -72) {
          advanceFlashcard(list.length, true);
        }
        trackingHorizontal = null;
      });

      fc.addEventListener("click", function (e) {
        if (swipeMoved) { swipeMoved = false; return; }
        if (e.target.closest("button")) return;
        state.flipped = !state.flipped;
        render();
        if (state.flipped) App.speakWordWithPref(curItem.word);
      });

      root.querySelector("#fcPrevBtn").addEventListener("click", function () {
        if (state.cardIdx > 0) {
          state.cardIdx--;
          state.flipped = false;
          render();
        }
      });
      root.querySelector("#fcFuzzyBtn").addEventListener("click", function () {
        advanceFlashcard(list.length, true);
      });
      root.querySelector("#fcKnownBtn").addEventListener("click", function () {
        advanceFlashcard(list.length, false);
      });
    } else {
      // Wall view delegation
      var sectionsForLookup = [];
      if (state.filterMode === "all" || state.filterMode === "stubborn") {
        if (poolData.stubbornList.length) sectionsForLookup.push({ label: "🔥 在库顽固错词", words: poolData.stubbornList });
      }
      if (state.filterMode !== "stubborn") {
        poolData.dueSections.forEach(function (sec) {
          var words = state.filterMode === "fuzzy"
            ? sec.words.filter(function (w) { return !!poolData.fuzzyMap[App.normalizeWord(w.word).toLowerCase()]; })
            : sec.words;
          if (words.length) sectionsForLookup.push({ label: sec.deckId, words: words });
        });
      }
      if (state.filterMode === "fuzzy" && poolData.stubbornList.length) {
        var fStub = poolData.stubbornList.filter(function (w) {
          return !!poolData.fuzzyMap[App.normalizeWord(w.word).toLowerCase()];
        });
        if (fStub.length) sectionsForLookup.unshift({ label: "🔥 在库顽固错词", words: fStub });
      }

      root.querySelectorAll("[data-quick-speak]").forEach(function (btn) {
        btn.addEventListener("click", function (e) {
          e.stopPropagation();
          stopAutoList();
          App.speakWordWithPref(btn.getAttribute("data-quick-speak"));
        });
      });

      root.querySelectorAll("[data-toggle-fuzzy]").forEach(function (btn) {
        btn.addEventListener("click", function (e) {
          e.stopPropagation();
          toggleFuzzyWord(btn.getAttribute("data-toggle-fuzzy"));
          render();
        });
      });

      root.querySelectorAll(".wall-card").forEach(function (card) {
        card.addEventListener("click", function () {
          var sIdx = Number(card.getAttribute("data-wall-sec"));
          var wIdx = Number(card.getAttribute("data-wall-idx"));
          var sec = sectionsForLookup[sIdx];
          if (!sec || !sec.words[wIdx]) return;
          stopAutoList();
          App.openWordDetailSheet(sec.words, {
            index: wIdx,
            sourceLabel: sec.label,
            onFuzzyChange: function () { render(); }
          });
        });
      });
    }
  }

  function init() {
    state.targetDay = App.detectDefaultTargetDay();
  }

  function onEnter() {
    render();
  }

  function onLeave() {
    stopAutoList();
    renderMiniPlayer();
  }

  App.modules.review = {
    init: init,
    render: render,
    onEnter: onEnter,
    onLeave: onLeave
  };
})(typeof window !== "undefined" ? window : globalThis);
