/* ============================================================================
 * readings.js —— Tab 3「📖 课文精读」（周期总课文 + 每日微短文）
 * 关键规则：
 *   - 长音频（周期总课文 & 每日微短文）严格使用独立原生 <audio> 实例，
 *     绝不经过 StudyAudio 的 25 秒超时保护器！
 *   - 正文高亮全部词库词与在库顽固词，点击任意高亮词立即暂停长音频并弹底部详解抽屉
 * ============================================================================ */
(function (global) {
  "use strict";

  var App = global.MobileApp;

  var state = {
    subTab: "daily", // "story" | "daily" (defaults to daily if CYCLE_STORIES has updates or user picks)
    cycleIdx: 0,
    dailyDeckIdx: 0, // index into reversed DAILY_READINGS.decks (0 = latest)
    activeTrackId: "",
    activeTrackTitle: "",
    activeTrackUrl: "",
    activeFallbackText: "",
    ttsTrackId: "",
    rate: 0.9,
    isPlaying: false,
    currentTime: 0,
    duration: 0,
    revealedQuickTests: {}
  };

  var longAudio = typeof Audio === "function" ? new Audio() : null;
  if (longAudio) {
    longAudio.preload = "metadata";
  }

  function formatDuration(sec) {
    if (!Number.isFinite(sec) || sec <= 0) return "0:00";
    var s = Math.floor(sec);
    var m = Math.floor(s / 60);
    var rem = s % 60;
    return m + ":" + String(rem).padStart(2, "0");
  }

  function applyLongAudioRate() {
    if (!longAudio) return;
    longAudio.playbackRate = state.rate;
    if ("preservesPitch" in longAudio) longAudio.preservesPitch = true;
    else if ("webkitPreservesPitch" in longAudio) longAudio.webkitPreservesPitch = true;
  }

  function stopLongAudio() {
    if (longAudio) {
      longAudio.onerror = null;
      if (!longAudio.paused) {
        try { longAudio.pause(); } catch (e) {}
      }
    }
    state.isPlaying = false;
    state.ttsTrackId = "";
    try {
      if (global.speechSynthesis && (global.speechSynthesis.speaking || global.speechSynthesis.pending)) {
        global.speechSynthesis.cancel();
      }
    } catch (e) {}
  }

  function resetTrackSelection() {
    stopLongAudio();
    state.activeTrackId = "";
    state.activeTrackTitle = "";
    state.activeTrackUrl = "";
    state.activeFallbackText = "";
    state.currentTime = 0;
    state.duration = 0;
  }

  function updateMediaSessionForTrack(title) {
    if (!("mediaSession" in global.navigator)) return;
    try {
      if (typeof global.MediaMetadata === "function") {
        global.navigator.mediaSession.metadata = new global.MediaMetadata({
          title: title || "四级精读美音",
          artist: "AvaNeural 美音",
          album: "四级课文精读"
        });
      }
      global.navigator.mediaSession.setActionHandler("play", function () {
        if (longAudio && state.activeTrackUrl) playTrack(state.activeTrackId, state.activeTrackTitle, state.activeTrackUrl);
      });
      global.navigator.mediaSession.setActionHandler("pause", function () {
        if (longAudio && !longAudio.paused) { longAudio.pause(); syncPlayerUi(); }
      });
    } catch (e) {}
  }

  function playTrack(trackId, title, url, fallbackText) {
    if (global.StudyAudio) global.StudyAudio.stop();

    // If currently speaking this same track via TTS fallback, clicking toggles stop
    if (state.ttsTrackId && state.ttsTrackId === trackId) {
      stopLongAudio();
      syncPlayerUi();
      return;
    }

    if (!longAudio || !url) {
      speakTextFallback(trackId, fallbackText);
      return;
    }

    // Cancel any leftover TTS before playing MP3
    if (state.ttsTrackId) {
      try { if (global.speechSynthesis) global.speechSynthesis.cancel(); } catch (e) {}
      state.ttsTrackId = "";
    }

    if (state.activeTrackId === trackId && longAudio.src && longAudio.src.indexOf(url) !== -1 && !longAudio.error) {
      if (longAudio.paused) {
        applyLongAudioRate();
        longAudio.play().catch(function () {
          if (fallbackText) speakTextFallback(trackId, fallbackText);
          else App.showToast("音频加载失败，请确认网络或离线缓存");
        });
      } else {
        longAudio.pause();
      }
      return;
    }

    var fellBack = false;
    function triggerFallback() {
      if (fellBack) return;
      fellBack = true;
      longAudio.onerror = null;
      if (fallbackText) {
        speakTextFallback(trackId, fallbackText);
      } else {
        state.isPlaying = false;
        syncPlayerUi();
        App.showToast("无法播放音频，离线时请先缓存美音");
      }
    }

    state.activeTrackId = trackId;
    state.activeTrackTitle = title;
    state.activeTrackUrl = url;
    state.activeFallbackText = fallbackText || "";
    state.currentTime = 0;
    state.duration = 0;
    longAudio.onerror = triggerFallback;
    longAudio.src = url;
    applyLongAudioRate();
    updateMediaSessionForTrack(title);
    longAudio.play().catch(triggerFallback);
    syncPlayerUi();
  }

  function speakTextFallback(trackId, txt) {
    if (!global.speechSynthesis || !txt) {
      state.isPlaying = false;
      state.ttsTrackId = "";
      syncPlayerUi();
      App.showToast("离线音频未缓存且系统语音不可用");
      return;
    }
    try {
      global.speechSynthesis.cancel();
      var u = new global.SpeechSynthesisUtterance(txt);
      u.lang = "en-US";
      u.rate = state.rate || 0.9;
      state.activeTrackId = trackId || state.activeTrackId;
      state.ttsTrackId = trackId || "tts";
      state.isPlaying = true;
      syncPlayerUi();
      u.onend = function () {
        if (state.ttsTrackId === (trackId || "tts")) {
          state.ttsTrackId = "";
          state.isPlaying = false;
          syncPlayerUi();
        }
      };
      u.onerror = u.onend;
      global.speechSynthesis.speak(u);
      App.showToast("未缓存 MP3，已切换系统美音朗读");
    } catch (e) {
      state.ttsTrackId = "";
      state.isPlaying = false;
      syncPlayerUi();
    }
  }

  function bindLongAudioEvents() {
    if (!longAudio || longAudio.__bound) return;
    longAudio.__bound = true;
    longAudio.addEventListener("play", function () {
      state.isPlaying = true;
      syncPlayerUi();
    });
    longAudio.addEventListener("pause", function () {
      state.isPlaying = false;
      syncPlayerUi();
    });
    longAudio.addEventListener("ended", function () {
      state.isPlaying = false;
      state.currentTime = 0;
      syncPlayerUi();
    });
    longAudio.addEventListener("loadedmetadata", function () {
      state.duration = longAudio.duration || 0;
      syncPlayerUi();
    });
    longAudio.addEventListener("timeupdate", function () {
      state.currentTime = longAudio.currentTime || 0;
      if (longAudio.duration) state.duration = longAudio.duration;
      syncPlayerTimeOnly();
    });
  }

  function syncPlayerTimeOnly() {
    var curEl = document.getElementById("longAudioCur");
    var durEl = document.getElementById("longAudioDur");
    var rngEl = document.getElementById("longAudioRange");
    if (curEl) curEl.textContent = formatDuration(state.currentTime);
    if (durEl) durEl.textContent = formatDuration(state.duration);
    if (rngEl && state.duration > 0) {
      rngEl.value = String(Math.round((state.currentTime / state.duration) * 1000));
    }
  }

  function syncPlayerUi() {
    var playBtn = document.getElementById("longAudioPlayBtn");
    var titleEl = document.getElementById("longAudioTitle");
    if (playBtn) playBtn.textContent = state.isPlaying ? "⏸ 暂停" : "▶ 播放";
    if (titleEl && state.activeTrackTitle) titleEl.textContent = state.activeTrackTitle;
    syncPlayerTimeOnly();

    var root = document.getElementById("tab-readings");
    if (root) {
      root.querySelectorAll("[data-track-id]").forEach(function (btn) {
        var tid = btn.getAttribute("data-track-id");
        if (tid === state.activeTrackId) btn.classList.add("active");
        else btn.classList.remove("active");
      });
      root.querySelectorAll("[data-daily-play]").forEach(function (btn) {
        var aid = btn.getAttribute("data-daily-play");
        btn.textContent = (aid === state.activeTrackId && state.isPlaying) ? "⏸ 暂停美音" : "🔊 听微短文美音";
      });
    }
  }

  /* ============================================================================
   * Interactive Text Highlighting
   * ============================================================================ */
  function extractMarkdownBoldSet(enMarkdown) {
    var set = new Set();
    var re = /\*\*([A-Za-z-]+)\*\*/g;
    var m;
    while ((m = re.exec(String(enMarkdown || ""))) !== null) {
      set.add(m[1].toLowerCase());
    }
    return set;
  }

  function renderInteractiveEnglish(text, formMap, masterMap, stubbornSet, boldFormSet) {
    var re = /([A-Za-z]+(?:-[A-Za-z]+)*)/g;
    var out = "";
    var last = 0;
    var m;
    while ((m = re.exec(String(text || ""))) !== null) {
      out += App.escapeHtml(text.slice(last, m.index));
      var token = m[1];
      var low = token.toLowerCase();
      var base = formMap[low];
      if (base && masterMap[base]) {
        var isStub = stubbornSet.has(base);
        var isTarget = boldFormSet && boldFormSet.has(low);
        var cls = "story-word" + (isStub ? " is-stubborn" : "") + (isTarget ? " is-target" : "");
        out += '<span class="' + cls + '" data-lookup-word="' + App.escapeHtml(base) + '">' + App.escapeHtml(token) + "</span>";
      } else {
        out += App.escapeHtml(token);
      }
      last = m.index + m[0].length;
    }
    out += App.escapeHtml(String(text || "").slice(last));
    return out;
  }

  function getStubbornSet() {
    var set = new Set();
    App.getActiveStubbornWords().forEach(function (w) {
      if (w && w.word) set.add(w.word.toLowerCase());
    });
    return set;
  }

  /* ============================================================================
   * Sub-View A: Cycle Stories
   * ============================================================================ */
  function renderStoryView(masterMap, stubbornSet) {
    var cs = global.CYCLE_STORIES;
    if (!cs || !Array.isArray(cs.cycles) || !cs.cycles.length) {
      return '<div class="card" style="text-align:center;padding:24px;">暂未生成周期总课文，周期满 5 课进入 R1 后自动生成。</div>';
    }
    var cycles = cs.cycles.slice().reverse(); // latest first
    if (state.cycleIdx >= cycles.length) state.cycleIdx = 0;
    var cyc = cycles[state.cycleIdx];
    var mPrefs = App.loadMobilePrefs();
    var showZh = mPrefs.storyShowZh !== false;
    var manifest = global.AUDIO_MANIFEST || {};
    var storyUrls = manifest.stories || {};

    var allTargetWords = [];
    (cyc.acts || []).forEach(function (a) {
      (a.targetWords || []).forEach(function (w) { allTargetWords.push(w); });
    });
    var formMap = App.buildFormToBaseMap(allTargetWords);

    var fullFallbackText = (cyc.acts || [])
      .map(function (a) { return (a.paragraphs || []).map(function (p) { return p.en || ""; }).join(" "); })
      .join(" ");
    var fullUrl = storyUrls[cyc.fullAudioId] || "";
    if (!state.activeTrackId && fullUrl) {
      state.activeTrackId = cyc.fullAudioId;
      state.activeTrackTitle = cyc.id + " 整篇总课文";
      state.activeTrackUrl = fullUrl;
      state.activeFallbackText = fullFallbackText;
    }

    var trackBtns = [];
    if (fullUrl) {
      trackBtns.push(
        '<button type="button" class="pill-btn' + (state.activeTrackId === cyc.fullAudioId ? " active" : "") + '" data-track-id="' + App.escapeHtml(cyc.fullAudioId) + '" data-track-title="' + App.escapeHtml(cyc.id + " 整篇") + '" data-track-url="' + App.escapeHtml(fullUrl) + '" data-track-text="' + App.escapeHtml(fullFallbackText) + '">🎧 整篇连播</button>'
      );
    }
    (cyc.acts || []).forEach(function (a) {
      var u = storyUrls[a.audioId] || "";
      var actTxt = (a.paragraphs || []).map(function (p) { return p.en || ""; }).join(" ");
      if (u) {
        trackBtns.push(
          '<button type="button" class="pill-btn' + (state.activeTrackId === a.audioId ? " active" : "") + '" data-track-id="' + App.escapeHtml(a.audioId) + '" data-track-title="' + App.escapeHtml("第 " + a.act + " 幕 · " + a.titleZh) + '" data-track-url="' + App.escapeHtml(u) + '" data-track-text="' + App.escapeHtml(actTxt) + '">第 ' + a.act + " 幕</button>"
        );
      }
    });

    var actsHtml = (cyc.acts || [])
      .map(function (act) {
        var parasHtml = (act.paragraphs || [])
          .map(function (p) {
            return (
              '<div style="display:flex;flex-direction:column;gap:6px;">' +
                '<div class="passage-en">' + renderInteractiveEnglish(p.en, formMap, masterMap, stubbornSet, null) + "</div>" +
                (showZh && p.zh ? '<div class="passage-zh">' + App.escapeHtml(p.zh) + "</div>" : "") +
              "</div>"
            );
          })
          .join("");

        var notesHtml = (act.grammarNotes || [])
          .map(function (g) {
            return (
              '<div class="grammar-item">' +
                "<strong>" + App.escapeHtml(g.title) + "</strong>" +
                (g.quote ? '<div style="font-family:var(--font-serif);color:var(--accent-text);">“' + App.escapeHtml(g.quote) + "”</div>" : "") +
                '<div style="color:var(--text-secondary);">' + App.escapeHtml(g.explain) + "</div>" +
              "</div>"
            );
          })
          .join("");

        return (
          '<div class="card" style="display:flex;flex-direction:column;gap:10px;">' +
            "<div>" +
              '<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:4px;">' +
                '<span class="badge badge-accent">' + App.escapeHtml(act.lesson) + "</span>" +
                '<span class="badge">' + App.escapeHtml(act.deckId) + "</span>" +
              "</div>" +
              '<div style="font-weight:700;font-size:1rem;">' + App.escapeHtml(act.title) + "</div>" +
              '<div style="font-size:0.84rem;color:var(--text-muted);">' + App.escapeHtml(act.titleZh) + "</div>" +
            "</div>" +
            parasHtml +
            (notesHtml
              ? '<details><summary style="font-weight:700;color:var(--accent-text);cursor:pointer;">📌 本幕核心语法与难点（' + act.grammarNotes.length + " 条）</summary>" +
                  '<div style="display:flex;flex-direction:column;gap:8px;margin-top:8px;">' + notesHtml + "</div>" +
                "</details>"
              : "") +
          "</div>"
        );
      })
      .join("");

    return (
      '<div class="card" style="display:flex;flex-direction:column;gap:10px;">' +
        '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">' +
          '<select id="storyCycleSel" class="select-input" style="flex:1;">' +
            cycles.map(function (c, i) {
              return '<option value="' + i + '"' + (i === state.cycleIdx ? " selected" : "") + ">" + App.escapeHtml(c.id + "（" + c.lessons + "）· " + c.titleZh) + "</option>";
            }).join("") +
          "</select>" +
          '<button type="button" class="btn btn-sm ' + (showZh ? "btn-soft" : "") + '" id="storyZhToggleBtn">' + (showZh ? "🇨🇳 含译文" : "🇬🇧 纯英文") + "</button>" +
        "</div>" +
        '<div style="font-size:0.82rem;color:var(--text-secondary);">' + App.escapeHtml(cyc.subtitle || "") + "</div>" +
        (cyc.grammarOverview && cyc.grammarOverview.length
          ? '<details><summary style="font-size:0.84rem;font-weight:700;color:var(--accent-text);cursor:pointer;">🗺️ 全周期语法地图（' + cyc.grammarOverview.length + " 课）</summary>" +
              '<ul style="margin:8px 0 0;padding-left:18px;font-size:0.82rem;color:var(--text-secondary);display:flex;flex-direction:column;gap:4px;">' +
                cyc.grammarOverview.map(function (item) { return "<li>" + App.escapeHtml(item) + "</li>"; }).join("") +
              "</ul>" +
            "</details>"
          : "") +
      "</div>" +
      '<div class="story-player-card">' +
        '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">' +
          '<div style="font-weight:700;font-size:0.88rem;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" id="longAudioTitle">' + App.escapeHtml(state.activeTrackTitle || "选择音轨播放") + "</div>" +
          '<div style="display:flex;gap:6px;flex-shrink:0;">' +
            '<button type="button" class="btn btn-sm" id="longAudioRateBtn">' + state.rate + "x</button>" +
            '<button type="button" class="btn btn-sm btn-primary" id="longAudioPlayBtn">' + (state.isPlaying ? "⏸ 暂停" : "▶ 播放") + "</button>" +
          "</div>" +
        "</div>" +
        '<input type="range" id="longAudioRange" class="audio-range" min="0" max="1000" value="' + (state.duration > 0 ? Math.round((state.currentTime / state.duration) * 1000) : 0) + '" />' +
        '<div style="display:flex;justify-content:space-between;font-size:0.75rem;color:var(--text-muted);font-family:var(--font-mono);">' +
          '<span id="longAudioCur">' + formatDuration(state.currentTime) + "</span>" +
          '<span id="longAudioDur">' + formatDuration(state.duration) + "</span>" +
        "</div>" +
        '<div class="h-scroll">' + trackBtns.join("") + "</div>" +
      "</div>" +
      actsHtml
    );
  }

  /* ============================================================================
   * Sub-View B: Daily Readings (每日微短文)
   * ============================================================================ */
  function renderDailyView(masterMap, stubbornSet) {
    var dr = global.DAILY_READINGS;
    if (!dr || !Array.isArray(dr.decks) || !dr.decks.length) {
      return '<div class="card" style="text-align:center;padding:24px;">未检测到每日微短文数据，请运行 <code>build-daily-readings.cjs</code>。</div>';
    }

    var decks = dr.decks.slice().reverse(); // latest first (e.g. Day007-L22)
    if (state.dailyDeckIdx >= decks.length) state.dailyDeckIdx = 0;
    var deck = decks[state.dailyDeckIdx];
    var mPrefs = App.loadMobilePrefs();
    var showZh = mPrefs.readingShowZh !== false;
    var manifest = global.AUDIO_MANIFEST || {};
    var readingUrls = manifest.readings || {};

    var allMasterKeys = Object.keys(masterMap);
    var formMap = App.buildFormToBaseMap(allMasterKeys);

    var groupsHtml = (deck.groups || [])
      .map(function (grp) {
        var boldSet = extractMarkdownBoldSet(grp.enMarkdown);
        var audioUrl = readingUrls[grp.audioId] || "";
        var isThisPlaying = state.activeTrackId === grp.audioId && state.isPlaying;

        var notesHtml = (grp.grammarNotes || [])
          .map(function (g) {
            return (
              '<div class="grammar-item">' +
                "<strong>" + App.formatInlineMd(g.title) + "</strong>" +
                (g.quote ? '<div style="font-family:var(--font-serif);color:var(--accent-text);">原句：' + App.formatInlineMd(g.quote) + "</div>" : "") +
                (g.formula ? '<div><span class="formula-tag">' + App.formatInlineMd(g.formula) + "</span></div>" : "") +
                '<div style="color:var(--text-secondary);">' + App.formatInlineMd(g.explain) + "</div>" +
              "</div>"
            );
          })
          .join("");

        var quickHtml = (grp.quickTests || [])
          .map(function (qt, qIdx) {
            var qtKey = deck.deckId + ":" + grp.index + ":" + qIdx;
            var isRev = !!state.revealedQuickTests[qtKey];
            return (
              '<div class="quick-test-item" data-qt-key="' + App.escapeHtml(qtKey) + '" data-qt-tip="' + App.escapeHtml(qt.tip || "") + '">' +
                '<div style="font-weight:600;font-size:0.86rem;">' + (qIdx + 1) + ". " + App.escapeHtml(qt.zh) + "</div>" +
                '<div style="font-family:var(--font-mono);font-size:0.86rem;color:var(--accent-text);margin-top:3px;">' + App.escapeHtml(qt.pattern) + "</div>" +
                (qt.tip ? '<div class="qt-tip-line" style="font-size:0.76rem;color:var(--text-muted);margin-top:3px;">' + (isRev ? "💡 " + App.formatInlineMd(qt.tip) : "👆 点一下看拼写提示") + "</div>" : "") +
              "</div>"
            );
          })
          .join("");

        return (
          '<div class="card" style="display:flex;flex-direction:column;gap:10px;">' +
            "<div>" +
              '<div style="font-weight:700;font-size:0.96rem;">' + App.escapeHtml(grp.title) + "</div>" +
              (grp.passageTag ? '<div style="font-size:0.76rem;color:var(--accent-text);margin-top:3px;">✨ ' + App.escapeHtml(grp.passageTag) + "</div>" : "") +
            "</div>" +
            '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">' +
              '<button type="button" class="btn btn-sm btn-soft" data-daily-play="' + App.escapeHtml(grp.audioId) + '" data-daily-url="' + App.escapeHtml(audioUrl) + '" data-daily-title="' + App.escapeHtml(deck.deckId + " 第" + grp.index + "组") + '" data-daily-text="' + App.escapeHtml(grp.en) + '">' +
                (isThisPlaying ? "⏸ 暂停美音" : "🔊 听微短文美音") +
              "</button>" +
              '<span style="font-size:0.74rem;color:var(--text-muted);">点文章内高亮词可直接查音节与发音</span>' +
            "</div>" +
            '<div class="passage-en">' + renderInteractiveEnglish(grp.en, formMap, masterMap, stubbornSet, boldSet) + "</div>" +
            (showZh && grp.zh ? '<div class="passage-zh"><strong>中文对照：</strong>' + App.formatInlineMd(grp.zh) + "</div>" : "") +
            (notesHtml
              ? '<details><summary style="font-weight:700;color:var(--accent-text);cursor:pointer;">📌 本段重点语法精讲（' + grp.grammarNotes.length + " 条）</summary>" +
                  '<div style="display:flex;flex-direction:column;gap:8px;margin-top:8px;">' + notesHtml + "</div>" +
                "</details>"
              : "") +
            (quickHtml
              ? '<details><summary style="font-weight:700;color:var(--warn);cursor:pointer;">⚡ 组内秒测（' + grp.quickTests.length + " 题）</summary>" +
                  '<div style="display:flex;flex-direction:column;gap:6px;margin-top:8px;">' + quickHtml + "</div>" +
                "</details>"
              : "") +
            '<button type="button" class="btn btn-primary btn-sm" data-daily-dict="' + App.escapeHtml(deck.deckId) + '" data-daily-grp="' + (grp.index - 1) + '">🎧 直接听写这一组</button>' +
          "</div>"
        );
      })
      .join("");

    return (
      '<div class="card" style="display:flex;flex-direction:column;gap:8px;">' +
        '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">' +
          '<select id="dailyDeckSel" class="select-input" style="flex:1;">' +
            decks.map(function (d, i) {
              return '<option value="' + i + '"' + (i === state.dailyDeckIdx ? " selected" : "") + ">" + App.escapeHtml(d.deckId + " · " + (d.cycle || "") + (d.stepLabel ? " " + d.stepLabel : "")) + "</option>";
            }).join("") +
          "</select>" +
          '<button type="button" class="btn btn-sm ' + (showZh ? "btn-soft" : "") + '" id="dailyZhToggleBtn">' + (showZh ? "🇨🇳 含译文" : "🇬🇧 纯英文") + "</button>" +
        "</div>" +
        '<div style="font-size:0.8rem;color:var(--text-secondary);">' + App.escapeHtml(deck.headerTitle || "") + "</div>" +
      "</div>" +
      groupsHtml
    );
  }

  /* ============================================================================
   * Main Render & Events
   * ============================================================================ */
  function render() {
    var root = document.getElementById("tab-readings");
    if (!root) return;
    bindLongAudioEvents();

    var masterMap = App.buildMasterWordMap();
    var stubbornSet = getStubbornSet();

    var segHtml =
      '<div class="seg-group" style="width:100%;display:grid;grid-template-columns:1fr 1fr;">' +
        '<button type="button" class="seg-btn' + (state.subTab === "daily" ? " active" : "") + '" data-read-sub="daily">📝 每日微短文</button>' +
        '<button type="button" class="seg-btn' + (state.subTab === "story" ? " active" : "") + '" data-read-sub="story">📜 周期总课文</button>' +
      "</div>";

    var bodyHtml = state.subTab === "story"
      ? renderStoryView(masterMap, stubbornSet)
      : renderDailyView(masterMap, stubbornSet);

    root.innerHTML = segHtml + bodyHtml;
    bindEvents(root, masterMap);
  }

  function bindEvents(root, masterMap) {
    root.querySelectorAll("[data-read-sub]").forEach(function (b) {
      b.addEventListener("click", function () {
        resetTrackSelection();
        state.subTab = b.getAttribute("data-read-sub");
        render();
      });
    });

    // Click any highlighted word to open bottom detail sheet (pauses long audio)
    root.querySelectorAll("[data-lookup-word]").forEach(function (span) {
      span.addEventListener("click", function () {
        var base = span.getAttribute("data-lookup-word");
        if (!base || !masterMap[base]) return;
        if (longAudio && !longAudio.paused) {
          longAudio.pause();
        }
        App.openWordDetailSheet(masterMap[base], { showFuzzy: false });
      });
    });

    if (state.subTab === "story") {
      var cycSel = root.querySelector("#storyCycleSel");
      if (cycSel) {
        cycSel.addEventListener("change", function () {
          resetTrackSelection();
          state.cycleIdx = Number(cycSel.value) || 0;
          render();
        });
      }
      var sZhBtn = root.querySelector("#storyZhToggleBtn");
      if (sZhBtn) {
        sZhBtn.addEventListener("click", function () {
          var mp = App.loadMobilePrefs();
          mp.storyShowZh = !(mp.storyShowZh !== false);
          App.saveMobilePrefs(mp);
          render();
        });
      }
      var playBtn = root.querySelector("#longAudioPlayBtn");
      if (playBtn) {
        playBtn.addEventListener("click", function () {
          if (!state.activeTrackUrl && !state.activeFallbackText) {
            App.showToast("当前周期暂无音频文件");
            return;
          }
          playTrack(state.activeTrackId, state.activeTrackTitle, state.activeTrackUrl, state.activeFallbackText);
        });
      }
      var rateBtn = root.querySelector("#longAudioRateBtn");
      if (rateBtn) {
        rateBtn.addEventListener("click", function () {
          var rates = [0.75, 0.9, 1.0, 1.15];
          state.rate = rates[(rates.indexOf(state.rate) + 1) % rates.length];
          applyLongAudioRate();
          rateBtn.textContent = state.rate + "x";
        });
      }
      var rng = root.querySelector("#longAudioRange");
      if (rng) {
        rng.addEventListener("input", function () {
          if (longAudio && state.duration > 0) {
            longAudio.currentTime = (Number(rng.value) / 1000) * state.duration;
          }
        });
      }
      root.querySelectorAll("[data-track-id]").forEach(function (b) {
        b.addEventListener("click", function () {
          playTrack(
            b.getAttribute("data-track-id"),
            b.getAttribute("data-track-title"),
            b.getAttribute("data-track-url"),
            b.getAttribute("data-track-text")
          );
        });
      });
    } else {
      var dSel = root.querySelector("#dailyDeckSel");
      if (dSel) {
        dSel.addEventListener("change", function () {
          resetTrackSelection();
          state.dailyDeckIdx = Number(dSel.value) || 0;
          render();
        });
      }
      var dZhBtn = root.querySelector("#dailyZhToggleBtn");
      if (dZhBtn) {
        dZhBtn.addEventListener("click", function () {
          var mp = App.loadMobilePrefs();
          mp.readingShowZh = !(mp.readingShowZh !== false);
          App.saveMobilePrefs(mp);
          render();
        });
      }
      root.querySelectorAll("[data-daily-play]").forEach(function (b) {
        b.addEventListener("click", function () {
          var aid = b.getAttribute("data-daily-play");
          var url = b.getAttribute("data-daily-url");
          var title = b.getAttribute("data-daily-title");
          var txt = b.getAttribute("data-daily-text");
          playTrack(aid, title, url, txt);
        });
      });
      root.querySelectorAll("[data-qt-key]").forEach(function (item) {
        item.addEventListener("click", function () {
          var k = item.getAttribute("data-qt-key");
          var tipRaw = item.getAttribute("data-qt-tip") || "";
          state.revealedQuickTests[k] = !state.revealedQuickTests[k];
          var tipEl = item.querySelector(".qt-tip-line");
          if (tipEl && tipRaw) {
            tipEl.innerHTML = state.revealedQuickTests[k]
              ? "💡 " + App.formatInlineMd(tipRaw)
              : "👆 点一下看拼写提示";
          }
        });
      });
      root.querySelectorAll("[data-daily-dict]").forEach(function (b) {
        b.addEventListener("click", function () {
          stopLongAudio();
          var deckId = b.getAttribute("data-daily-dict");
          var grpIdx = Number(b.getAttribute("data-daily-grp"));
          App.switchTab("dictation", { scopeId: "deck:" + deckId, groupIdx: grpIdx, mode: "dictation" });
        });
      });
    }
  }

  function onEnter(params) {
    if (params && (params.subTab === "story" || params.subTab === "daily")) {
      state.subTab = params.subTab;
    }
    render();
  }

  function onLeave() {
    stopLongAudio();
  }

  App.modules.readings = {
    onEnter: onEnter,
    onLeave: onLeave,
    render: render
  };
})(typeof window !== "undefined" ? window : globalThis);
