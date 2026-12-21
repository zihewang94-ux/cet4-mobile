/* ============================================================================
 * core.js —— 手机端公共核心引擎（命名空间 window.MobileApp）
 * 包含：
 *   1. 全站 6 个 localStorage 键读写与主题管理
 *   2. 文本/变位遮罩、Levenshtein 逐字符 Diff、音节提示骨架
 *   3. 顽固错词双源合并 + 跨日 3 连胜毕业引擎（100% 对齐电脑版）
 *   4. 艾宾浩斯 +1/+2/+4 到期引擎
 *   5. AI 标准听写/轻复习报告生成 + 历史报告箱（最多 30 条）
 *   6. 通用 Bottom Sheet 与全站复用「单词全套详解大卡」
 * ============================================================================ */
(function (global) {
  "use strict";

  var App = (global.MobileApp = global.MobileApp || {});

  var KEYS = {
    DICT: "cet4_dictation_studio_v1",
    REVIEW_PREFS: "cet4_today_review_prefs_v1",
    HANDOFF: "cet4_today_review_handoff_v1",
    AUDIO_SOURCE: "cet4_audio_source_v2",
    MOBILE_PREFS: "cet4_mobile_prefs_v1",
    REPORT_BOX: "cet4_mobile_report_box_v1",
    SEARCH_HISTORY: "cet4_mobile_search_history_v1"
  };

  var DEFAULT_DICT_STORE = {
    prefs: {
      theme: "light",
      voiceURI: "",
      rate: 0.9,
      autoPlay: true,
      showCloze: true,
      shuffle: false,
      promptLang: "both",
      previewView: "full"
    },
    wrongWords: {},
    history: [],
    customDeck: null
  };

  var DEFAULT_REVIEW_PREFS = {
    viewMode: "full",
    rate: 0.9,
    fuzzyMap: {},
    groupPicks: {}
  };

  var DEFAULT_MOBILE_PREFS = {
    keyboardMode: "builtin", // "builtin" | "system"
    haptics: true,
    reviewDisplay: "flashcard", // "flashcard" | "wall"
    storyShowZh: true,
    readingShowZh: true,
    lastTab: "dictation",
    autoListMode: "word" // "word" | "word_example"
  };

  function isPlainObject(v) {
    return !!v && typeof v === "object" && !Array.isArray(v);
  }

  function cloneJson(v) {
    return JSON.parse(JSON.stringify(v));
  }

  function lsGet(key) {
    try {
      return global.localStorage ? global.localStorage.getItem(key) : null;
    } catch (e) {
      return null;
    }
  }

  function lsSet(key, val) {
    try {
      if (global.localStorage) global.localStorage.setItem(key, val);
    } catch (e) {}
  }

  function lsRemove(key) {
    try {
      if (global.localStorage) global.localStorage.removeItem(key);
    } catch (e) {}
  }

  function loadDictStore() {
    try {
      var raw = lsGet(KEYS.DICT);
      if (!raw) return cloneJson(DEFAULT_DICT_STORE);
      var parsed = JSON.parse(raw);
      if (!isPlainObject(parsed)) return cloneJson(DEFAULT_DICT_STORE);
      var rp = isPlainObject(parsed.prefs) ? parsed.prefs : {};
      var rateNum = Number(rp.rate);
      var safePrefs = {
        theme: rp.theme === "dark" ? "dark" : "light",
        voiceURI: typeof rp.voiceURI === "string" ? rp.voiceURI : "",
        rate: Number.isFinite(rateNum) && rateNum >= 0.5 && rateNum <= 2 ? rateNum : 0.9,
        autoPlay: typeof rp.autoPlay === "boolean" ? rp.autoPlay : true,
        showCloze: typeof rp.showCloze === "boolean" ? rp.showCloze : true,
        shuffle: typeof rp.shuffle === "boolean" ? rp.shuffle : false,
        promptLang: rp.promptLang === "zh" || rp.promptLang === "en" || rp.promptLang === "both" ? rp.promptLang : "both",
        previewView: rp.previewView === "hide_zh" || rp.previewView === "hide_en" || rp.previewView === "full" ? rp.previewView : "full"
      };
      var safeWrong = {};
      if (isPlainObject(parsed.wrongWords)) {
        Object.keys(parsed.wrongWords).forEach(function (k) {
          var rec = parsed.wrongWords[k];
          if (isPlainObject(rec) && typeof rec.word === "string" && rec.word.trim()) {
            safeWrong[k.toLowerCase()] = rec;
          }
        });
      }
      var safeHist = Array.isArray(parsed.history) ? parsed.history.filter(isPlainObject) : [];
      var safeCustom = null;
      if (isPlainObject(parsed.customDeck) && Array.isArray(parsed.customDeck.words)) {
        var vw = parsed.customDeck.words.filter(function (w) {
          return isPlainObject(w) && typeof w.word === "string" && w.word.trim();
        });
        if (vw.length > 0) {
          safeCustom = {
            words: vw,
            rawText: typeof parsed.customDeck.rawText === "string" ? parsed.customDeck.rawText : "",
            updatedAt: typeof parsed.customDeck.updatedAt === "string" ? parsed.customDeck.updatedAt : ""
          };
        }
      }
      return { prefs: safePrefs, wrongWords: safeWrong, history: safeHist, customDeck: safeCustom };
    } catch (e) {
      return cloneJson(DEFAULT_DICT_STORE);
    }
  }

  function saveDictStore(obj) {
    lsSet(KEYS.DICT, JSON.stringify(obj));
  }

  function loadReviewPrefs() {
    try {
      var raw = lsGet(KEYS.REVIEW_PREFS);
      if (!raw) return cloneJson(DEFAULT_REVIEW_PREFS);
      var p = JSON.parse(raw);
      if (!isPlainObject(p)) return cloneJson(DEFAULT_REVIEW_PREFS);
      var r = Number(p.rate);
      return {
        viewMode: p.viewMode === "hide_zh" || p.viewMode === "hide_en" ? p.viewMode : "full",
        rate: Number.isFinite(r) && r >= 0.5 && r <= 2 ? r : 0.9,
        fuzzyMap: isPlainObject(p.fuzzyMap) ? p.fuzzyMap : {},
        groupPicks: isPlainObject(p.groupPicks) ? p.groupPicks : {}
      };
    } catch (e) {
      return cloneJson(DEFAULT_REVIEW_PREFS);
    }
  }

  function saveReviewPrefs(obj) {
    lsSet(KEYS.REVIEW_PREFS, JSON.stringify(obj));
  }

  function loadMobilePrefs() {
    try {
      var raw = lsGet(KEYS.MOBILE_PREFS);
      if (!raw) return cloneJson(DEFAULT_MOBILE_PREFS);
      var p = JSON.parse(raw);
      if (!isPlainObject(p)) return cloneJson(DEFAULT_MOBILE_PREFS);
      return {
        keyboardMode: p.keyboardMode === "system" ? "system" : "builtin",
        haptics: typeof p.haptics === "boolean" ? p.haptics : true,
        reviewDisplay: p.reviewDisplay === "wall" ? "wall" : "flashcard",
        storyShowZh: typeof p.storyShowZh === "boolean" ? p.storyShowZh : true,
        readingShowZh: typeof p.readingShowZh === "boolean" ? p.readingShowZh : true,
        lastTab: p.lastTab === "review" || p.lastTab === "readings" || p.lastTab === "dashboard" ? p.lastTab : "dictation",
        autoListMode: p.autoListMode === "word_example" ? "word_example" : "word"
      };
    } catch (e) {
      return cloneJson(DEFAULT_MOBILE_PREFS);
    }
  }

  function saveMobilePrefs(obj) {
    lsSet(KEYS.MOBILE_PREFS, JSON.stringify(obj));
  }

  function loadTodayReviewHandoff() {
    try {
      var raw = lsGet(KEYS.HANDOFF);
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      if (!isPlainObject(parsed) || !Array.isArray(parsed.words) || parsed.words.length === 0) return null;
      var master = buildMasterWordMap();
      var valid = parsed.words
        .filter(function (w) {
          return isPlainObject(w) && typeof w.word === "string" && w.word.trim();
        })
        .map(function (w) {
          var base = master[normalizeWord(w.word).toLowerCase()] || null;
          if (!base) return w;
          return {
            word: w.word,
            ipa: w.ipa || base.ipa || "",
            syllables: w.syllables || base.syllables || w.word,
            hint: w.hint || base.hint || "",
            pos: w.pos || base.pos || "",
            meaning: w.meaning || base.meaning || "",
            collocation: w.collocation || base.collocation || "",
            collocationZh: w.collocationZh || base.collocationZh || "",
            cloze: w.cloze || base.cloze || "",
            clozeZh: w.clozeZh || base.clozeZh || "",
            note: w.note || base.note || ""
          };
        });
      if (!valid.length) return null;
      parsed.words = valid;
      return parsed;
    } catch (e) {
      return null;
    }
  }

  function saveTodayReviewHandoff(payload) {
    lsSet(KEYS.HANDOFF, JSON.stringify(payload));
  }

  function clearTodayReviewFuzzyWord(wordStr) {
    var key = normalizeWord(wordStr).toLowerCase();
    if (!key) return;
    var p = loadReviewPrefs();
    if (p.fuzzyMap && p.fuzzyMap[key]) {
      delete p.fuzzyMap[key];
      saveReviewPrefs(p);
    }
  }

  /* ============================================================================
   * Pure Helpers
   * ============================================================================ */
  function escapeHtml(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function escapeRegExp(str) {
    return String(str).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }

  function normalizeWord(str) {
    return String(str == null ? "" : str).trim().replace(/\s+/g, " ");
  }

  function todayStr(dateObj) {
    var d = dateObj instanceof Date ? dateObj : new Date();
    var m = String(d.getMonth() + 1).padStart(2, "0");
    var day = String(d.getDate()).padStart(2, "0");
    return d.getFullYear() + "-" + m + "-" + day;
  }

  function formatInlineMd(text) {
    var esc = escapeHtml(text || "");
    esc = esc.replace(/`([^`]+)`/g, "<code>$1</code>");
    esc = esc.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
    return esc;
  }

  function buildWordInflectionRegex(targetWord) {
    var w = normalizeWord(targetWord);
    if (!w) return null;
    if (!/^[a-zA-Z]+$/.test(w) || w.length < 3) {
      var prefix = /^\w/.test(w) ? "\\b" : "";
      var suffix = /\w$/.test(w) ? "\\b" : "";
      return new RegExp(prefix + escapeRegExp(w) + suffix, "gi");
    }
    var lower = w.toLowerCase();
    var variants = [escapeRegExp(w) + "(?:s|es|ed|d|ing|er|est)?"];
    if (lower.endsWith("e") && !/(?:ee|oe|ye)$/.test(lower)) {
      variants.push(escapeRegExp(w.slice(0, -1)) + "(?:ing|ed|er|ers|es|est)");
    }
    if (/[^aeiou]y$/i.test(lower)) {
      variants.push(escapeRegExp(w.slice(0, -1)) + "(?:ies|ied|ier|iest)");
    }
    if (/[aeiou][bcdfghjklmnpqrstvz]$/i.test(lower) && !/[aeiou]{2}[bcdfghjklmnpqrstvz]$/i.test(lower)) {
      var lastCh = w.slice(-1);
      variants.push(escapeRegExp(w + lastCh) + "(?:ed|ing|en|er|ers|est)");
    }
    if (/ie$/i.test(lower)) {
      variants.push(escapeRegExp(w.slice(0, -2)) + "ying");
    }
    return new RegExp("\\b(?:" + variants.join("|") + ")\\b", "gi");
  }

  function replaceRawMatchesToHtml(rawText, regex, renderMatchFn) {
    var text = String(rawText == null ? "" : rawText);
    if (!text) return "";
    if (!regex) return escapeHtml(text);
    regex.lastIndex = 0;
    var out = "";
    var lastIdx = 0;
    var m;
    while ((m = regex.exec(text)) !== null) {
      if (m.index > lastIdx) out += escapeHtml(text.slice(lastIdx, m.index));
      out += renderMatchFn(m[0]);
      lastIdx = m.index + m[0].length;
      if (m[0].length === 0) regex.lastIndex++;
    }
    if (lastIdx < text.length) out += escapeHtml(text.slice(lastIdx));
    return out;
  }

  function maskTargetInText(text, targetWord) {
    if (!text) return "";
    if (!targetWord) return escapeHtml(text);
    return replaceRawMatchesToHtml(text, buildWordInflectionRegex(targetWord), function () {
      return "_______";
    });
  }

  function highlightTargetInText(text, targetWord) {
    if (!text) return "";
    if (!targetWord) return escapeHtml(text);
    return replaceRawMatchesToHtml(text, buildWordInflectionRegex(targetWord), function (matched) {
      return '<mark class="hl">' + escapeHtml(matched) + "</mark>";
    });
  }

  function renderClozeHtml(cloze, targetWord, revealed) {
    if (!cloze) return "";
    if (!revealed) return maskTargetInText(cloze, targetWord);
    var raw = String(cloze);
    if (/_{3,}/.test(raw)) {
      return replaceRawMatchesToHtml(raw, /_{3,}/g, function () {
        return '<mark class="hl">' + escapeHtml(targetWord) + "</mark>";
      });
    }
    return highlightTargetInText(raw, targetWord);
  }

  function buildSyllableChipsHtml(syllables, word) {
    var parts = String(syllables || word || "").split(/[·\-]/).filter(Boolean);
    return (
      '<div class="syl-row">' +
      parts
        .map(function (p) {
          return '<span class="syl-chip">' + escapeHtml(p) + "</span>";
        })
        .join('<span style="color:var(--text-muted);font-weight:700;">·</span>') +
      "</div>"
    );
  }

  function maskSyllables(word, syllables) {
    var raw = String(syllables || word || "").trim();
    var parts = raw.split(/([·\-\s])/).filter(function (x) { return x.length > 0; });
    var revealedFirst = false;
    return parts
      .map(function (seg) {
        if (seg === "·" || seg === "-" || /^\s+$/.test(seg)) return seg === "·" ? " · " : seg;
        return seg
          .split("")
          .map(function (ch) {
            if (!/[a-zA-Z]/.test(ch)) return ch;
            if (!revealedFirst) {
              revealedFirst = true;
              return ch;
            }
            return "_";
          })
          .join(" ");
      })
      .join("");
  }

  function computeCharDiff(userInput, targetWord) {
    var a = String(userInput || "").toLowerCase().split("");
    var b = String(targetWord || "").toLowerCase().split("");
    var m = a.length;
    var n = b.length;
    var dp = Array.from({ length: m + 1 }, function () {
      return new Array(n + 1).fill(0);
    });
    for (var i = 0; i <= m; i++) dp[i][0] = i;
    for (var j = 0; j <= n; j++) dp[0][j] = j;
    for (var r = 1; r <= m; r++) {
      for (var c = 1; c <= n; c++) {
        if (a[r - 1] === b[c - 1]) dp[r][c] = dp[r - 1][c - 1];
        else dp[r][c] = 1 + Math.min(dp[r - 1][c - 1], dp[r - 1][c], dp[r][c - 1]);
      }
    }
    var ops = [];
    var ri = m;
    var ci = n;
    while (ri > 0 || ci > 0) {
      if (ri > 0 && ci > 0 && a[ri - 1] === b[ci - 1] && dp[ri][ci] === dp[ri - 1][ci - 1]) {
        ops.push({ type: "match", char: b[ci - 1] });
        ri--;
        ci--;
      } else if (ri > 0 && ci > 0 && dp[ri][ci] === dp[ri - 1][ci - 1] + 1) {
        ops.push({ type: "sub", typed: a[ri - 1], expected: b[ci - 1] });
        ri--;
        ci--;
      } else if (ci > 0 && dp[ri][ci] === dp[ri][ci - 1] + 1) {
        ops.push({ type: "miss", expected: b[ci - 1] });
        ci--;
      } else {
        ops.push({ type: "extra", typed: a[ri - 1] });
        ri--;
      }
    }
    ops.reverse();
    return ops;
  }

  function renderDiffHtml(userInput, targetWord) {
    return (
      '<div class="diff-strip" aria-label="逐字母拼写对比">' +
      computeCharDiff(userInput, targetWord)
        .map(function (op) {
          var ch;
          if (op.type === "match") {
            ch = op.char === " " ? "␣" : op.char;
            return '<span class="diff-cell diff-match"><span class="ch-main">' + escapeHtml(ch) + '</span><span class="ch-sub">✓</span></span>';
          }
          if (op.type === "sub") {
            var dt = op.typed === " " ? "␣" : op.typed;
            var de = op.expected === " " ? "␣" : op.expected;
            return '<span class="diff-cell diff-sub"><span class="ch-typed">' + escapeHtml(dt) + '</span><span class="ch-main">' + escapeHtml(de) + '</span><span class="ch-sub">误</span></span>';
          }
          if (op.type === "miss") {
            ch = op.expected === " " ? "␣" : op.expected;
            return '<span class="diff-cell diff-miss"><span class="ch-main">' + escapeHtml(ch) + '</span><span class="ch-sub">漏</span></span>';
          }
          ch = op.typed === " " ? "␣" : op.typed;
          return '<span class="diff-cell diff-extra"><span class="ch-main">' + escapeHtml(ch) + '</span><span class="ch-sub">多</span></span>';
        })
        .join("") +
      "</div>"
    );
  }

  function shuffleArray(list) {
    var arr = list.slice();
    for (var i = arr.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = arr[i];
      arr[i] = arr[j];
      arr[j] = t;
    }
    return arr;
  }

  function parseManualImportText(rawText) {
    var master = buildMasterWordMap();
    var lines = String(rawText || "").split(/\r?\n/);
    var seen = new Set();
    var words = [];
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i].trim();
      if (!line || line.startsWith("#") || line.startsWith("//")) continue;
      var parts = line.split(/\s*[|｜\t]\s*/).map(function (s) { return s.trim(); });
      var w = normalizeWord(parts[0]);
      if (!w) continue;
      var key = w.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      var base = master[key] || null;
      words.push({
        word: base ? base.word : w,
        ipa: (base && base.ipa) || "",
        syllables: parts[2] || (base && base.syllables) || w,
        hint: parts[3] || (base && base.hint) || "",
        pos: (base && base.pos) || "",
        meaning: parts[1] || (base && base.meaning) || "（自定义导入词）",
        collocation: (base && base.collocation) || "",
        collocationZh: (base && base.collocationZh) || "",
        cloze: (base && base.cloze) || "",
        clozeZh: (base && base.clozeZh) || "",
        note: (base && base.note) || ""
      });
    }
    return words;
  }

  /* ============================================================================
   * Wordbank Catalog & Form-to-Base Lookup
   * ============================================================================ */
  function buildMasterWordMap() {
    var wb = global.WORDBANK;
    var map = {};
    if (wb && Array.isArray(wb.decks)) {
      wb.decks.forEach(function (deck) {
        if (!deck || !Array.isArray(deck.words)) return;
        deck.words.forEach(function (w) {
          if (!w || !w.word) return;
          var key = normalizeWord(w.word).toLowerCase();
          if (key && !map[key]) map[key] = w;
        });
      });
    }
    var custom = loadDictStore().customDeck;
    if (custom && Array.isArray(custom.words)) {
      custom.words.forEach(function (w) {
        if (!w || !w.word) return;
        var key = normalizeWord(w.word).toLowerCase();
        if (key && !map[key]) map[key] = w;
      });
    }
    return map;
  }

  function buildWordDeckMap() {
    var wb = global.WORDBANK;
    var map = {};
    if (!wb || !Array.isArray(wb.decks)) return map;
    wb.decks.forEach(function (deck) {
      if (!deck || !Array.isArray(deck.words)) return;
      deck.words.forEach(function (w) {
        if (!w || !w.word) return;
        var key = normalizeWord(w.word).toLowerCase();
        if (key && !map[key]) map[key] = deck.id || "";
      });
    });
    return map;
  }

  function buildFormToBaseMap(targetWords) {
    var map = {};
    var irregular = {
      lost: "lose",
      chose: "choose",
      chosen: "choose",
      hid: "hide",
      hidden: "hide",
      forbade: "forbid",
      forbidden: "forbid",
      fed: "feed",
      bit: "bite",
      bitten: "bite",
      dug: "dig",
      driven: "drive",
      drove: "drive",
      preferred: "prefer",
      preferring: "prefer",
      admitted: "admit",
      admitting: "admit",
      permitted: "permit",
      permitting: "permit",
      worried: "worry",
      worries: "worry",
      relied: "rely",
      relies: "rely",
      took: "take",
      taken: "take",
      gave: "give",
      given: "give",
      knew: "know",
      known: "know",
      made: "make",
      found: "find",
      kept: "keep",
      felt: "feel",
      told: "tell",
      wrote: "write",
      written: "write",
      spoke: "speak",
      spoken: "speak",
      left: "leave",
      bought: "buy",
      brought: "bring",
      caught: "catch",
      taught: "teach",
      thought: "think",
      saw: "see",
      seen: "see",
      grew: "grow",
      grown: "grow",
      began: "begin",
      begun: "begin"
    };
    (targetWords || []).forEach(function (w) {
      var base = String(w || "").toLowerCase();
      if (!base) return;
      map[base] = base;
      map[base + "s"] = base;
      map[base + "es"] = base;
      map[base + "ed"] = base;
      map[base + "d"] = base;
      map[base + "ing"] = base;
      map[base + "ly"] = base;
      map[base + "er"] = base;
      map[base + "est"] = base;
      if (base.endsWith("e")) map[base.slice(0, -1) + "ing"] = base;
      if (base.endsWith("y")) {
        map[base.slice(0, -1) + "ies"] = base;
        map[base.slice(0, -1) + "ied"] = base;
      }
      if (/[aeiou][bcdfghjklmnpqrstvz]$/.test(base) && !/[aeiou]{2}[bcdfghjklmnpqrstvz]$/.test(base)) {
        var ch = base.slice(-1);
        map[base + ch + "ed"] = base;
        map[base + ch + "ing"] = base;
      }
    });
    Object.keys(irregular).forEach(function (k) {
      var b = irregular[k];
      if (map[b]) map[k] = b;
    });
    return map;
  }

  function buildWeekDecks() {
    var wb = global.WORDBANK;
    if (!wb || !Array.isArray(wb.decks)) return [];
    var byWeek = new Map();
    wb.decks.forEach(function (deck) {
      if (!deck || !deck.week || !Array.isArray(deck.words)) return;
      if (!byWeek.has(deck.week)) {
        byWeek.set(deck.week, {
          id: "week:" + deck.week,
          week: deck.week,
          deckIds: [],
          words: [],
          seen: new Set(),
          groups: []
        });
      }
      var bucket = byWeek.get(deck.week);
      bucket.deckIds.push(deck.id || deck.title || "未命名");
      var startIdx = bucket.words.length;
      deck.words.forEach(function (w) {
        if (!w || !w.word) return;
        var k = w.word.toLowerCase();
        if (bucket.seen.has(k)) return;
        bucket.seen.add(k);
        bucket.words.push(w);
      });
      var endIdx = bucket.words.length;
      if (endIdx > startIdx) {
        bucket.groups.push({
          name: (deck.id || deck.date || "词单") + "（" + (endIdx - startIdx) + " 词）",
          start: startIdx,
          end: endIdx
        });
      }
    });
    return Array.from(byWeek.values());
  }

  function findDeckById(deckId) {
    var wb = global.WORDBANK;
    if (!wb || !Array.isArray(wb.decks)) return null;
    return wb.decks.find(function (d) { return d && d.id === deckId; }) || null;
  }

  /* ============================================================================
   * Stubborn Words Engine (100% aligned with desktop)
   * ============================================================================ */
  function mergeWrongHistory(listA, listB, maxLen) {
    var limit = maxLen || 8;
    var out = [];
    var seen = new Set();
    [listA, listB].forEach(function (arr) {
      if (!Array.isArray(arr)) return;
      arr.forEach(function (item) {
        var clean = normalizeWord(item || "");
        // Never allow YYYY-MM-DD date strings into wrongHistory
        if (!clean || /^\d{4}-\d{2}-\d{2}$/.test(clean)) return;
        var low = clean.toLowerCase();
        if (seen.has(low)) return;
        seen.add(low);
        out.push(clean);
      });
    });
    return out.length > limit ? out.slice(-limit) : out;
  }

  function maxDateStr(dates) {
    var best = "";
    for (var i = 0; i < dates.length; i++) {
      var d = typeof dates[i] === "string" ? dates[i].trim() : "";
      if (d && d > best) best = d;
    }
    return best;
  }

  function getWordbankStubbornMap() {
    var wb = global.WORDBANK;
    var map = new Map();
    var arr = wb && Array.isArray(wb.stubbornWords) ? wb.stubbornWords : [];
    arr.forEach(function (entry) {
      var isObj = isPlainObject(entry);
      var raw = typeof entry === "string" ? entry : isObj && entry.word ? entry.word : "";
      var w = normalizeWord(raw);
      if (!w) return;
      var key = w.toLowerCase();
      var history = isObj && Array.isArray(entry.wrongHistory) ? entry.wrongHistory : [];
      var streakVal = isObj && typeof entry.streak === "number" && Number.isFinite(entry.streak) ? entry.streak : 0;
      var lastMissed = isObj && typeof entry.lastMissedAt === "string" ? entry.lastMissedAt.trim() : "";
      var lastPassed = isObj && typeof entry.lastPassedAt === "string" ? entry.lastPassedAt.trim() : "";
      if (map.has(key)) {
        var prev = map.get(key);
        prev.wrongHistory = mergeWrongHistory(prev.wrongHistory, history, 8);
        prev.streak = Math.max(prev.streak, streakVal);
        prev.lastMissedAt = maxDateStr([prev.lastMissedAt, lastMissed]);
        prev.lastPassedAt = maxDateStr([prev.lastPassedAt, lastPassed]);
      } else {
        map.set(key, {
          word: w,
          ipa: (isObj && entry.ipa) || "",
          syllables: (isObj && entry.syllables) || "",
          hint: (isObj && entry.hint) || "",
          pos: (isObj && entry.pos) || "",
          meaning: (isObj && entry.meaning) || "",
          collocation: (isObj && entry.collocation) || "",
          collocationZh: (isObj && entry.collocationZh) || "",
          cloze: (isObj && entry.cloze) || "",
          clozeZh: (isObj && entry.clozeZh) || "",
          note: (isObj && entry.note) || "",
          streak: streakVal,
          wrongHistory: mergeWrongHistory(history, [], 8),
          lastMissedAt: lastMissed,
          lastPassedAt: lastPassed
        });
      }
    });
    return map;
  }

  function resolveStubbornStatus(wbEntry, localRec) {
    if (!wbEntry && !localRec) return null;
    var wb = global.WORDBANK;
    var wbUpdatedAt = wb && typeof wb.updatedAt === "string" ? wb.updatedAt.trim() : "";

    if (!wbEntry && localRec) {
      var localGrad = !!localRec.graduated || (typeof localRec.streak === "number" && localRec.streak >= 3);
      if (localGrad) {
        return { active: false, graduated: true, source: "local", streak: 3, wrongHistory: mergeWrongHistory(localRec.wrongHistory, [], 8), lastMissedAt: localRec.lastMissedAt || "", lastPassedAt: localRec.lastPassedAt || "" };
      }
      return {
        active: true,
        graduated: false,
        source: "local",
        streak: Math.max(0, Number(localRec.streak) || 0),
        wrongHistory: mergeWrongHistory(localRec.wrongHistory, [], 8),
        lastMissedAt: typeof localRec.lastMissedAt === "string" ? localRec.lastMissedAt.trim() : "",
        lastPassedAt: typeof localRec.lastPassedAt === "string" ? localRec.lastPassedAt.trim() : ""
      };
    }

    if (wbEntry && !localRec) {
      if (typeof wbEntry.streak === "number" && wbEntry.streak >= 3) {
        return { active: false, graduated: true, source: "wordbank", streak: wbEntry.streak, wrongHistory: wbEntry.wrongHistory.slice(), lastMissedAt: wbEntry.lastMissedAt || "", lastPassedAt: wbEntry.lastPassedAt || "" };
      }
      return {
        active: true,
        graduated: false,
        source: "wordbank",
        streak: Math.max(0, Number(wbEntry.streak) || 0),
        wrongHistory: wbEntry.wrongHistory.slice(),
        lastMissedAt: wbEntry.lastMissedAt || "",
        lastPassedAt: wbEntry.lastPassedAt || ""
      };
    }

    var wbEntryDate = maxDateStr([wbEntry.lastMissedAt, wbEntry.lastPassedAt]);
    var wbRefDate = wbEntryDate || wbUpdatedAt;
    var localLatestDate = maxDateStr([localRec.lastMissedAt, localRec.lastPassedAt, localRec.graduatedAt]);
    var mergedHist = mergeWrongHistory(wbEntry.wrongHistory, localRec.wrongHistory, 8);
    var localWins = (localLatestDate !== "" && localLatestDate >= wbRefDate) || (localLatestDate === "" && wbRefDate === "");

    if (localWins) {
      var isLocalGrad = !!localRec.graduated || (typeof localRec.streak === "number" && localRec.streak >= 3);
      var gradDate = maxDateStr([localRec.graduatedAt, localRec.lastPassedAt, localLatestDate]);
      if (isLocalGrad && gradDate >= wbRefDate) {
        return { active: false, graduated: true, source: "merged", streak: 3, wrongHistory: mergedHist, lastMissedAt: localRec.lastMissedAt || wbEntry.lastMissedAt || "", lastPassedAt: localRec.lastPassedAt || wbEntry.lastPassedAt || "" };
      }
      return {
        active: true,
        graduated: false,
        source: "merged",
        streak: Math.max(0, Number(localRec.streak) || 0),
        wrongHistory: mergedHist,
        lastMissedAt: typeof localRec.lastMissedAt === "string" ? localRec.lastMissedAt.trim() : "",
        lastPassedAt: typeof localRec.lastPassedAt === "string" ? localRec.lastPassedAt.trim() : ""
      };
    }

    if (typeof wbEntry.streak === "number" && wbEntry.streak >= 3) {
      return { active: false, graduated: true, source: "wordbank", streak: wbEntry.streak, wrongHistory: mergedHist, lastMissedAt: wbEntry.lastMissedAt || "", lastPassedAt: wbEntry.lastPassedAt || "" };
    }
    return {
      active: true,
      graduated: false,
      source: "wordbank",
      streak: Math.max(0, Number(wbEntry.streak) || 0),
      wrongHistory: mergedHist,
      lastMissedAt: wbEntry.lastMissedAt || "",
      lastPassedAt: wbEntry.lastPassedAt || ""
    };
  }

  function getActiveStubbornWords() {
    var masterMap = buildMasterWordMap();
    var wbMap = getWordbankStubbornMap();
    var dStore = loadDictStore();
    var localWrong = isPlainObject(dStore.wrongWords) ? dStore.wrongWords : {};
    var normLocal = {};
    Object.keys(localWrong).forEach(function (k) {
      var r = localWrong[k];
      if (!isPlainObject(r)) return;
      var low = normalizeWord(r.word || k).toLowerCase();
      if (low) normLocal[low] = r;
    });

    var keys = [];
    var seen = new Set();
    wbMap.forEach(function (_, k) {
      if (!seen.has(k)) { seen.add(k); keys.push(k); }
    });
    Object.keys(normLocal).forEach(function (k) {
      if (!seen.has(k)) { seen.add(k); keys.push(k); }
    });

    var out = [];
    keys.forEach(function (key) {
      var wbEntry = wbMap.get(key) || null;
      var localRec = normLocal[key] || null;
      var st = resolveStubbornStatus(wbEntry, localRec);
      if (!st || !st.active) return;
      var base = masterMap[key] || {};
      var displayWord = base.word || (wbEntry && wbEntry.word) || (localRec && localRec.word) || key;
      out.push({
        word: displayWord,
        ipa: (wbEntry && wbEntry.ipa) || base.ipa || (localRec && localRec.ipa) || "",
        syllables: (wbEntry && wbEntry.syllables) || base.syllables || (localRec && localRec.syllables) || displayWord,
        hint: (wbEntry && wbEntry.hint) || base.hint || (localRec && localRec.hint) || "",
        pos: (wbEntry && wbEntry.pos) || base.pos || (localRec && localRec.pos) || "",
        meaning: (wbEntry && wbEntry.meaning) || base.meaning || (localRec && localRec.meaning) || "（顽固错词）",
        collocation: (wbEntry && wbEntry.collocation) || base.collocation || (localRec && localRec.collocation) || "",
        collocationZh: (wbEntry && wbEntry.collocationZh) || base.collocationZh || (localRec && localRec.collocationZh) || "",
        cloze: (wbEntry && wbEntry.cloze) || base.cloze || (localRec && localRec.cloze) || "",
        clozeZh: (wbEntry && wbEntry.clozeZh) || base.clozeZh || (localRec && localRec.clozeZh) || "",
        note: (wbEntry && wbEntry.note) || base.note || (localRec && localRec.note) || "",
        _stubborn: st
      });
    });
    return out;
  }

  function getActiveStubbornMeta(word) {
    var key = normalizeWord(word).toLowerCase();
    if (!key) return null;
    var wbEntry = getWordbankStubbornMap().get(key) || null;
    var dStore = loadDictStore();
    var existing = dStore.wrongWords[key] || null;
    var st = resolveStubbornStatus(wbEntry, existing);
    return st && st.active ? st : null;
  }

  function recordWordToLocalStorage(wordObj, status, firstInput, opts) {
    var options = opts || {};
    var key = normalizeWord(wordObj && wordObj.word).toLowerCase();
    if (!key) return { wasActiveStubborn: false, outcome: "none", streakAfter: 0 };

    var today = options.today || todayStr();
    var dStore = loadDictStore();
    var wbEntry = getWordbankStubbornMap().get(key) || null;
    var existing = dStore.wrongWords[key] || null;
    var resolved = resolveStubbornStatus(wbEntry, existing);
    var wasActive = !!(resolved && resolved.active);

    if (status === "missed" || status === "assisted") {
      var baseHist = mergeWrongHistory(wbEntry ? wbEntry.wrongHistory : [], existing ? existing.wrongHistory : [], 8);
      var cleanWrong = normalizeWord(firstInput || "");
      if (status === "missed" && cleanWrong && cleanWrong.toLowerCase() !== key) {
        baseHist = mergeWrongHistory(baseHist, [cleanWrong], 8);
      }
      dStore.wrongWords[key] = {
        word: wordObj.word,
        ipa: wordObj.ipa || (wbEntry && wbEntry.ipa) || (existing && existing.ipa) || "",
        syllables: wordObj.syllables || (wbEntry && wbEntry.syllables) || (existing && existing.syllables) || wordObj.word,
        hint: wordObj.hint || (wbEntry && wbEntry.hint) || (existing && existing.hint) || "",
        pos: wordObj.pos || (wbEntry && wbEntry.pos) || (existing && existing.pos) || "",
        meaning: wordObj.meaning || (wbEntry && wbEntry.meaning) || (existing && existing.meaning) || "",
        collocation: wordObj.collocation || (wbEntry && wbEntry.collocation) || (existing && existing.collocation) || "",
        collocationZh: wordObj.collocationZh || (wbEntry && wbEntry.collocationZh) || (existing && existing.collocationZh) || "",
        cloze: wordObj.cloze || (wbEntry && wbEntry.cloze) || (existing && existing.cloze) || "",
        clozeZh: wordObj.clozeZh || (wbEntry && wbEntry.clozeZh) || (existing && existing.clozeZh) || "",
        note: wordObj.note || (wbEntry && wbEntry.note) || (existing && existing.note) || "",
        wrongHistory: baseHist,
        wrongCount: (existing ? existing.wrongCount || 0 : 0) + (status === "missed" ? 1 : 0),
        assistCount: (existing ? existing.assistCount || 0 : 0) + (status === "assisted" ? 1 : 0),
        streak: 0,
        graduated: false,
        graduatedAt: "",
        lastMissedAt: today,
        lastPassedAt: (resolved && resolved.lastPassedAt) || (existing && existing.lastPassedAt) || ""
      };
      saveDictStore(dStore);
      return { wasActiveStubborn: wasActive, outcome: "reset", streakAfter: 0 };
    }

    if (status === "clean") {
      clearTodayReviewFuzzyWord(wordObj.word);
    }

    if (status === "clean" && wasActive) {
      var lastMissed = resolved.lastMissedAt || "";
      var lastPassed = resolved.lastPassedAt || "";
      if (today === lastMissed) {
        if (!options.silent) showToast("👍 「" + wordObj.word + "」今日巩固拼对！（跨日独立全对计 3 连胜）");
        return { wasActiveStubborn: true, outcome: "same_day", streakAfter: resolved.streak };
      }
      if (today === lastPassed) {
        if (!options.silent) showToast("✓ 「" + wordObj.word + "」今日已计连胜 " + resolved.streak + "/3");
        return { wasActiveStubborn: true, outcome: "same_day", streakAfter: resolved.streak };
      }

      var nextStreak = (resolved.streak || 0) + 1;
      var mergedHist = mergeWrongHistory(wbEntry ? wbEntry.wrongHistory : [], existing ? existing.wrongHistory : [], 8);
      if (nextStreak >= 3) {
        if (wbEntry) {
          dStore.wrongWords[key] = {
            word: wordObj.word,
            ipa: wordObj.ipa || wbEntry.ipa || (existing && existing.ipa) || "",
            syllables: wordObj.syllables || wbEntry.syllables || (existing && existing.syllables) || wordObj.word,
            hint: wordObj.hint || wbEntry.hint || (existing && existing.hint) || "",
            pos: wordObj.pos || wbEntry.pos || (existing && existing.pos) || "",
            meaning: wordObj.meaning || wbEntry.meaning || (existing && existing.meaning) || "",
            collocation: wordObj.collocation || wbEntry.collocation || (existing && existing.collocation) || "",
            collocationZh: wordObj.collocationZh || wbEntry.collocationZh || (existing && existing.collocationZh) || "",
            cloze: wordObj.cloze || wbEntry.cloze || (existing && existing.cloze) || "",
            clozeZh: wordObj.clozeZh || wbEntry.clozeZh || (existing && existing.clozeZh) || "",
            note: wordObj.note || wbEntry.note || (existing && existing.note) || "",
            wrongHistory: mergedHist,
            wrongCount: existing ? existing.wrongCount || 0 : 0,
            assistCount: existing ? existing.assistCount || 0 : 0,
            streak: 3,
            graduated: true,
            graduatedAt: today,
            lastMissedAt: lastMissed,
            lastPassedAt: today
          };
        } else {
          delete dStore.wrongWords[key];
        }
        saveDictStore(dStore);
        if (!options.silent) showToast("🎉 「" + wordObj.word + "」达成跨日 3 连胜，已毕业清零！");
        return { wasActiveStubborn: true, outcome: "graduated", streakAfter: 3 };
      }

      dStore.wrongWords[key] = {
        word: wordObj.word,
        ipa: wordObj.ipa || (wbEntry && wbEntry.ipa) || (existing && existing.ipa) || "",
        syllables: wordObj.syllables || (wbEntry && wbEntry.syllables) || (existing && existing.syllables) || wordObj.word,
        hint: wordObj.hint || (wbEntry && wbEntry.hint) || (existing && existing.hint) || "",
        pos: wordObj.pos || (wbEntry && wbEntry.pos) || (existing && existing.pos) || "",
        meaning: wordObj.meaning || (wbEntry && wbEntry.meaning) || (existing && existing.meaning) || "",
        collocation: wordObj.collocation || (wbEntry && wbEntry.collocation) || (existing && existing.collocation) || "",
        collocationZh: wordObj.collocationZh || (wbEntry && wbEntry.collocationZh) || (existing && existing.collocationZh) || "",
        cloze: wordObj.cloze || (wbEntry && wbEntry.cloze) || (existing && existing.cloze) || "",
        clozeZh: wordObj.clozeZh || (wbEntry && wbEntry.clozeZh) || (existing && existing.clozeZh) || "",
        note: wordObj.note || (wbEntry && wbEntry.note) || (existing && existing.note) || "",
        wrongHistory: mergedHist,
        wrongCount: existing ? existing.wrongCount || 0 : 0,
        assistCount: existing ? existing.assistCount || 0 : 0,
        streak: nextStreak,
        graduated: false,
        graduatedAt: "",
        lastMissedAt: lastMissed,
        lastPassedAt: today
      };
      saveDictStore(dStore);
      if (!options.silent) showToast("🔥 顽固词「" + wordObj.word + "」跨日连胜 " + nextStreak + "/3！");
      return { wasActiveStubborn: true, outcome: "progressed", streakAfter: nextStreak };
    }

    return { wasActiveStubborn: wasActive, outcome: "none", streakAfter: resolved ? resolved.streak : 0 };
  }

  /* ============================================================================
   * Ebbinghaus +1/+2/+4 Due-Day Engine
   * ============================================================================ */
  var EBB_NODES = [
    { key: "p1", offset: 1, label: "+1" },
    { key: "p2", offset: 2, label: "+2" },
    { key: "p4", offset: 4, label: "+4" }
  ];

  function detectDefaultTargetDay() {
    var st = global.STUDY_STATUS;
    if (!st || !st.ebbinghaus) return 1;
    var cur = Number(st.ebbinghaus.studyDayIndex != null ? st.ebbinghaus.studyDayIndex : (st.card && st.card.studyDayIndex) || 1);
    var decks = Array.isArray(st.ebbinghaus.decks) ? st.ebbinghaus.decks : [];
    var reCur = new RegExp("#" + cur + "(?!\\d)");
    var hasPendingCur = decks.some(function (dk) {
      var nd = dk.nodes || {};
      return EBB_NODES.some(function (n) {
        var v = String(nd[n.key] || "");
        return v && v.indexOf("✅") === -1 && v.indexOf("↩") === -1 && reCur.test(v);
      });
    });
    return hasPendingCur ? cur : cur + 1;
  }

  function computeDueDecksForDay(dayNum) {
    var st = global.STUDY_STATUS;
    if (!st || !st.ebbinghaus || !Array.isArray(st.ebbinghaus.decks)) {
      return { active: [] };
    }
    var reDay = new RegExp("#" + dayNum + "(?!\\d)");
    var allDue = [];
    st.ebbinghaus.decks.forEach(function (dk) {
      var nd = dk.nodes || {};
      var matchedLabels = [];
      EBB_NODES.forEach(function (n) {
        var raw = String(nd[n.key] || "");
        var expectedNum = Number(dk.learnedOnDay || 0) + n.offset;
        if (raw && raw.indexOf("✅") === -1 && raw.indexOf("↩") === -1 && reDay.test(raw)) {
          matchedLabels.push(n.label);
        } else if (!raw && expectedNum === dayNum) {
          matchedLabels.push(n.label);
        }
      });
      if (matchedLabels.length > 0) {
        allDue.push({
          deckId: dk.deck,
          learnedOnDay: Number(dk.learnedOnDay || 0),
          nodeLabels: matchedLabels
        });
      }
    });
    allDue.sort(function (a, b) { return a.learnedOnDay - b.learnedOnDay; });
    return { active: allDue };
  }

  /* ============================================================================
   * Report Builders (100% Protocol Compatible) & History Report Box
   * ============================================================================ */
  function buildAiReportText(reportScopeInput, results) {
    var ctx = isPlainObject(reportScopeInput)
      ? reportScopeInput
      : { baseName: String(reportScopeInput || "听写"), mode: "dictation" };
    var date = ctx.date || todayStr();
    var baseName = ctx.baseName || "听写";
    var modeLabel = ctx.mode === "blind" ? "盲听进阶" : "美音听写";
    var total = results.length;
    var plannedCount = typeof ctx.plannedCount === "number" && ctx.plannedCount > 0 ? ctx.plannedCount : total;
    var fullCount = typeof ctx.fullCount === "number" && ctx.fullCount > 0 ? ctx.fullCount : plannedCount;

    var completenessLabel = "";
    if (ctx.isTodayReview) {
      completenessLabel = total < plannedCount
        ? "部分复习·提前结算 " + total + "/" + plannedCount + " 词"
        : "部分复习 " + total + " 词";
    } else if (ctx.isMiniDrill) {
      completenessLabel = total < plannedCount
        ? "错词回炉·提前结算 " + total + "/" + plannedCount + " 词"
        : "错词回炉 " + total + " 词";
    } else if (ctx.groupShortName) {
      completenessLabel = total < plannedCount
        ? ctx.groupShortName + "（部分分组·提前结算 " + total + "/" + fullCount + " 词）"
        : ctx.groupShortName + "（部分分组 " + total + "/" + fullCount + " 词）";
    } else {
      completenessLabel = total < plannedCount
        ? "提前结算 " + total + "/" + fullCount + " 词"
        : "全部 " + total + " 词";
    }

    var clean = 0;
    var assisted = 0;
    var missed = 0;
    var issueItems = [];
    var stubbornCleanItems = [];
    var stubbornCleanSeen = new Set();

    for (var i = 0; i < results.length; i++) {
      var r = results[i];
      if (r.status === "clean") {
        clean++;
        if (ctx.scopeId === "stubborn" || r.wasStubborn) {
          var sKey = String(r.word || "").toLowerCase();
          if (sKey && !stubbornCleanSeen.has(sKey)) {
            stubbornCleanSeen.add(sKey);
            var suffix = r.stubbornOutcome === "same_day" ? "(同日巩固)" : "";
            stubbornCleanItems.push(r.word + suffix);
          }
        }
      } else if (r.status === "assisted") {
        assisted++;
        issueItems.push(r.word + "(用提示)");
      } else {
        missed++;
        var wrongText = normalizeWord(r.firstInput || "");
        if (wrongText) issueItems.push(r.word + "(拼作" + wrongText + ")");
        else issueItems.push(r.word + "(未拼出)");
      }
    }

    var pct = total > 0 ? ((clean / total) * 100).toFixed(1) : "0.0";
    var header = "【" + date + "｜" + baseName + "｜" + completenessLabel + "｜" + modeLabel + "】" +
      "一次全对 " + clean + "/" + total + " (" + pct + "%)｜提示 " + assisted + "｜错/跳 " + missed;
    var detail = issueItems.length === 0
      ? "｜全部一次拼对，零错词！"
      : "｜错词/提示词：" + issueItems.join(", ");
    var stubbornTail = stubbornCleanItems.length > 0
      ? "｜顽固词本次一次全对：" + stubbornCleanItems.join(", ")
      : "";
    var elapsedPart = typeof ctx.elapsedMin === "number" && ctx.elapsedMin > 0
      ? "｜听写用时 " + ctx.elapsedMin + "m"
      : "";
    var studyTotal = ctx.totalStudyTime && String(ctx.totalStudyTime).trim()
      ? "｜今日总耗时 " + String(ctx.totalStudyTime).trim()
      : "";
    return header + detail + stubbornTail + elapsedPart + studyTotal;
  }

  function buildLightReviewReportText(params) {
    var p = params || {};
    var date = p.date || todayStr();
    var targetDay = p.targetDay || 1;
    var stubbornCount = Number(p.stubbornCount) || 0;
    var dueSections = Array.isArray(p.dueSections) ? p.dueSections : [];
    var fuzzyWords = Array.isArray(p.fuzzyWords) ? p.fuzzyWords : [];

    var parts = [];
    if (stubbornCount > 0) parts.push("顽固错词 " + stubbornCount + " 词");
    dueSections.forEach(function (s) {
      parts.push(s.deckId + "(" + (s.nodeLabels || []).join("/") + " · " + (s.groupLabel || "全部") + ")");
    });
    return (
      "【" + date + "｜艾宾浩斯轻复习（速览打卡）｜学习日 #" + targetDay + "】已复习：" +
      (parts.length ? parts.join(" + ") : "无到期词包") +
      (fuzzyWords.length ? "｜标为模糊：" + fuzzyWords.join(", ") : "｜状态良好（提示：艾宾浩斯轻复习不递增 X/5）")
    );
  }

  function getReportBox() {
    try {
      var raw = lsGet(KEYS.REPORT_BOX);
      if (!raw) return [];
      var arr = JSON.parse(raw);
      return Array.isArray(arr) ? arr.filter(isPlainObject) : [];
    } catch (e) {
      return [];
    }
  }

  function saveReportBox(list) {
    lsSet(KEYS.REPORT_BOX, JSON.stringify((list || []).slice(0, 30)));
    updateReportBadge();
  }

  function saveReportToBox(entry) {
    if (!entry || !entry.text) return null;
    var list = getReportBox();
    var id = entry.id || ("rpt_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6));
    var existingIdx = list.findIndex(function (x) { return x.id === id; });
    var rec = {
      id: id,
      createdAt: entry.createdAt || new Date().toISOString(),
      date: entry.date || todayStr(),
      kind: entry.kind || "dictation_full",
      title: entry.title || "学习报告",
      summary: entry.summary || "",
      text: entry.text,
      copied: !!entry.copied
    };
    if (existingIdx !== -1) {
      list[existingIdx] = rec;
    } else {
      list.unshift(rec);
    }
    saveReportBox(list.slice(0, 30));
    return rec;
  }

  function markReportsCopied(ids) {
    var set = new Set(ids || []);
    var list = getReportBox().map(function (r) {
      if (set.has(r.id)) r.copied = true;
      return r;
    });
    saveReportBox(list);
  }

  function deleteReportFromBox(id) {
    var list = getReportBox().filter(function (r) { return r.id !== id; });
    saveReportBox(list);
  }

  function clearReportBox() {
    saveReportBox([]);
  }

  function updateReportBadge() {
    if (typeof document === "undefined") return;
    var badge = document.getElementById("navBadgeReport");
    if (!badge) return;
    var uncopied = getReportBox().filter(function (r) { return !r.copied; }).length;
    if (uncopied > 0) {
      badge.textContent = uncopied > 9 ? "9+" : String(uncopied);
      badge.classList.remove("hidden");
    } else {
      badge.classList.add("hidden");
    }
  }

  /* ============================================================================
   * Clipboard, Toast, Haptics & Theme
   * ============================================================================ */
  var toastTimer = null;
  function showToast(msg, durationMs) {
    if (typeof document === "undefined") return;
    var el = document.getElementById("toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("show");
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      el.classList.remove("show");
    }, durationMs || 2400);
  }

  function triggerHaptic(ms) {
    try {
      var prefs = loadMobilePrefs();
      if (!prefs.haptics) return;
      if (global.navigator && typeof global.navigator.vibrate === "function") {
        global.navigator.vibrate(ms || 8);
      }
    } catch (e) {}
  }

  function copyTextWithFallback(text, onSuccess, onFail) {
    function fallback() {
      try {
        var ta = document.createElement("textarea");
        ta.value = text;
        ta.setAttribute("readonly", "");
        ta.style.position = "fixed";
        ta.style.top = "-9999px";
        ta.style.left = "0";
        document.body.appendChild(ta);
        ta.select();
        ta.setSelectionRange(0, text.length);
        var ok = document.execCommand("copy");
        document.body.removeChild(ta);
        if (ok) {
          if (onSuccess) onSuccess();
          return;
        }
      } catch (e) {}
      if (onFail) onFail();
    }

    if (global.navigator && global.navigator.clipboard && typeof global.navigator.clipboard.writeText === "function" && global.isSecureContext) {
      global.navigator.clipboard.writeText(text).then(
        function () { if (onSuccess) onSuccess(); },
        fallback
      );
    } else {
      fallback();
    }
  }

  function applyTheme(theme) {
    var t = theme === "dark" ? "dark" : "light";
    if (typeof document !== "undefined") {
      document.documentElement.setAttribute("data-theme", t);
      var meta = document.getElementById("metaThemeColor");
      if (meta) meta.setAttribute("content", t === "dark" ? "#161513" : "#f6f2ea");
      var btn = document.getElementById("themeToggleBtn");
      if (btn) btn.textContent = t === "dark" ? "☀️" : "🌙";
      var dashBtn = document.getElementById("dashThemeBtn");
      if (dashBtn) dashBtn.textContent = t === "dark" ? "☀️ 切暖纸浅色" : "🌙 切护眼暗色";
    }
    var dStore = loadDictStore();
    if (dStore.prefs.theme !== t) {
      dStore.prefs.theme = t;
      saveDictStore(dStore);
    }
  }

  function toggleTheme() {
    var cur = loadDictStore().prefs.theme;
    applyTheme(cur === "dark" ? "light" : "dark");
    triggerHaptic(8);
  }

  /* ============================================================================
   * Reusable Bottom Sheet & Shared Word Detail Modal
   * ============================================================================ */
  var activeSheetCloseCb = null;

  function closeSheet() {
    if (typeof document === "undefined") return;
    var backdrop = document.getElementById("sheetBackdrop");
    var sheet = document.getElementById("bottomSheet");
    if (backdrop) backdrop.classList.add("hidden");
    if (sheet) sheet.style.transform = "";
    document.body.classList.remove("sheet-open");
    if (typeof activeSheetCloseCb === "function") {
      var cb = activeSheetCloseCb;
      activeSheetCloseCb = null;
      try { cb(); } catch (e) {}
    }
  }

  function openSheet(cfg) {
    if (typeof document === "undefined") return;
    var c = cfg || {};
    var backdrop = document.getElementById("sheetBackdrop");
    var sheet = document.getElementById("bottomSheet");
    var titleEl = document.getElementById("sheetTitle");
    var bodyEl = document.getElementById("sheetBody");
    var footerEl = document.getElementById("sheetFooter");
    if (!backdrop || !sheet) return;

    titleEl.innerHTML = c.titleHtml || "详情";
    bodyEl.innerHTML = c.bodyHtml || "";
    bodyEl.scrollTop = 0;

    if (c.footerHtml) {
      footerEl.innerHTML = c.footerHtml;
      footerEl.classList.remove("hidden");
    } else {
      footerEl.innerHTML = "";
      footerEl.classList.add("hidden");
    }

    activeSheetCloseCb = typeof c.onClose === "function" ? c.onClose : null;
    sheet.style.transform = "";
    backdrop.classList.remove("hidden");
    document.body.classList.add("sheet-open");

    if (typeof c.onMount === "function") {
      c.onMount(bodyEl, footerEl, titleEl);
    }
  }

  function initSheetGestures() {
    if (typeof document === "undefined") return;
    var backdrop = document.getElementById("sheetBackdrop");
    var sheet = document.getElementById("bottomSheet");
    var handle = document.getElementById("sheetHandleArea");
    var closeBtn = document.getElementById("sheetCloseBtn");
    if (closeBtn) closeBtn.addEventListener("click", closeSheet);
    if (backdrop) {
      backdrop.addEventListener("click", function (e) {
        if (e.target === backdrop) closeSheet();
      });
    }
    if (handle && sheet) {
      var startY = 0;
      var deltaY = 0;
      handle.addEventListener("touchstart", function (e) {
        if (!e.touches || !e.touches[0]) return;
        startY = e.touches[0].clientY;
        deltaY = 0;
        sheet.style.transition = "none";
      }, { passive: true });
      handle.addEventListener("touchmove", function (e) {
        if (!e.touches || !e.touches[0]) return;
        deltaY = Math.max(0, e.touches[0].clientY - startY);
        sheet.style.transform = "translateY(" + deltaY + "px)";
      }, { passive: true });
      handle.addEventListener("touchend", function () {
        sheet.style.transition = "";
        if (deltaY > 80) {
          closeSheet();
        } else {
          sheet.style.transform = "";
        }
        deltaY = 0;
      });
    }
  }

  function getRatePref() {
    return Number(loadDictStore().prefs.rate) || 0.9;
  }

  function speakWordWithPref(word, onEnd) {
    if (!global.StudyAudio || !word) {
      if (typeof onEnd === "function") onEnd();
      return;
    }
    global.StudyAudio.speakWord(word, { rate: getRatePref(), onEnd: onEnd });
  }

  function speakExampleWithPref(word, cloze, onEnd) {
    if (!global.StudyAudio) {
      if (typeof onEnd === "function") onEnd();
      return;
    }
    global.StudyAudio.speakExample(word, cloze, { rate: getRatePref(), onEnd: onEnd });
  }

  /**
   * 全站复用单词详解底部抽屉
   * @param {Object|Array} wordOrList - 单词对象/单词字符串，或单词列表
   * @param {Object} opts - { index, sourceLabel, showFuzzy, autoSpeak, onFuzzyChange, onClose }
   */
  function openWordDetailSheet(wordOrList, opts) {
    var o = opts || {};
    var master = buildMasterWordMap();
    var deckMap = buildWordDeckMap();
    var list = Array.isArray(wordOrList) ? wordOrList : [wordOrList];
    var idx = typeof o.index === "number" ? Math.max(0, Math.min(list.length - 1, o.index)) : 0;

    function resolveItem(entry) {
      if (typeof entry === "string") {
        var found = master[normalizeWord(entry).toLowerCase()];
        return found || { word: entry, syllables: entry, meaning: "（词库词条）" };
      }
      if (isPlainObject(entry)) {
        var base = master[normalizeWord(entry.word).toLowerCase()];
        return base ? Object.assign({}, base, entry) : entry;
      }
      return null;
    }

    function renderAt(curIdx) {
      var item = resolveItem(list[curIdx]);
      if (!item || !item.word) return;
      var low = normalizeWord(item.word).toLowerCase();
      var stubMeta = getActiveStubbornMeta(item.word);
      var isStar = item.hint && String(item.hint).indexOf("⭐") !== -1;
      var deckId = o.sourceLabel || item._deckId || deckMap[low] || "四级核心词库";
      var revPrefs = loadReviewPrefs();
      var isFuzzy = !!(revPrefs.fuzzyMap && revPrefs.fuzzyMap[low]);

      var titleHtml =
        "<span>📖 " + escapeHtml(deckId) + "</span>" +
        (list.length > 1 ? '<span class="badge">' + (curIdx + 1) + "/" + list.length + "</span>" : "") +
        (isStar ? '<span class="badge badge-warn">⭐ 四级高频</span>' : "") +
        (stubMeta ? '<span class="badge badge-danger">🔥 顽固 ' + (stubMeta.streak || 0) + "/3</span>" : "");

      var collocHtml = item.collocation
        ? '<div class="detail-block">' +
            '<div class="detail-label"><span>🔗 四级高频搭配</span></div>' +
            '<div style="font-size:0.98rem;">' + highlightTargetInText(item.collocation, item.word) + "</div>" +
            (item.collocationZh ? '<div style="font-size:0.84rem;color:var(--text-secondary);">中文：' + escapeHtml(item.collocationZh) + "</div>" : "") +
          "</div>"
        : "";

      var clozeHtml = item.cloze
        ? '<div class="detail-block">' +
            '<div class="detail-label">' +
              "<span>📝 语境例句</span>" +
              '<button type="button" class="btn btn-sm btn-soft" id="sheetSpeakExBtn">🔊 听例句</button>' +
            "</div>" +
            '<div style="font-size:0.96rem;line-height:1.55;">' + renderClozeHtml(item.cloze, item.word, true) + "</div>" +
            (item.clozeZh ? '<div style="font-size:0.84rem;color:var(--text-secondary);">' + escapeHtml(item.clozeZh) + "</div>" : "") +
          "</div>"
        : "";

      var noteHtml = item.note
        ? '<div class="detail-block" style="border-left:3px solid var(--accent);">' +
            '<div class="detail-label"><span>📖 用法精讲与避坑</span></div>' +
            '<div style="font-size:0.86rem;line-height:1.58;">' + escapeHtml(item.note) + "</div>" +
          "</div>"
        : "";

      var stubHtml = stubMeta
        ? '<div class="banner banner-warn">' +
            "<div><strong>🔥 在库顽固错词 · 跨日连胜 " + (stubMeta.streak || 0) + "/3</strong></div>" +
            (stubMeta.wrongHistory && stubMeta.wrongHistory.length
              ? '<div style="font-size:0.82rem;">曾误拼：<code>' + escapeHtml(stubMeta.wrongHistory.join(" / ")) + "</code></div>"
              : "") +
          "</div>"
        : "";

      var bodyHtml =
        '<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;">' +
          "<div>" +
            '<div style="font-family:var(--font-serif);font-size:1.85rem;font-weight:700;line-height:1.2;">' + escapeHtml(item.word) + "</div>" +
            (item.ipa ? '<div class="ipa-tag" style="margin-top:3px;">' + escapeHtml(item.ipa) + "</div>" : "") +
          "</div>" +
          '<button type="button" class="btn btn-primary" id="sheetSpeakWordBtn">🔊 听美音</button>' +
        "</div>" +
        '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">' +
          (item.pos ? '<span class="pos-tag">' + escapeHtml(item.pos) + "</span>" : "") +
          '<span style="font-size:1.06rem;font-weight:700;">' + escapeHtml(item.meaning || "") + "</span>" +
        "</div>" +
        '<div class="detail-block">' +
          '<div class="detail-label"><span>🧩 音节拆解与拼写钩子</span></div>' +
          buildSyllableChipsHtml(item.syllables, item.word) +
          (item.hint ? '<div style="font-size:0.84rem;color:var(--text-secondary);margin-top:3px;">💡 ' + escapeHtml(item.hint) + "</div>" : "") +
        "</div>" +
        collocHtml +
        clozeHtml +
        noteHtml +
        stubHtml;

      var footerParts = [];
      if (list.length > 1) {
        footerParts.push('<button type="button" class="btn btn-sm" id="sheetPrevWordBtn"' + (curIdx <= 0 ? " disabled" : "") + ">← 上一词</button>");
      }
      if (o.showFuzzy !== false) {
        footerParts.push(
          '<button type="button" class="btn btn-sm ' + (isFuzzy ? "btn-warn" : "") + '" id="sheetToggleFuzzyBtn">' +
          (isFuzzy ? "🔖 已标模糊" : "🔖 标为模糊") + "</button>"
        );
      }
      if (list.length > 1) {
        footerParts.push('<button type="button" class="btn btn-sm" id="sheetNextWordBtn"' + (curIdx >= list.length - 1 ? " disabled" : "") + ">下一词 →</button>");
      }

      openSheet({
        titleHtml: titleHtml,
        bodyHtml: bodyHtml,
        footerHtml: footerParts.join(""),
        onClose: o.onClose,
        onMount: function (bodyEl, footerEl) {
          var speakBtn = bodyEl.querySelector("#sheetSpeakWordBtn");
          if (speakBtn) {
            speakBtn.addEventListener("click", function () {
              speakWordWithPref(item.word);
            });
          }
          var exBtn = bodyEl.querySelector("#sheetSpeakExBtn");
          if (exBtn) {
            exBtn.addEventListener("click", function () {
              speakExampleWithPref(item.word, item.cloze);
            });
          }
          var prevBtn = footerEl.querySelector("#sheetPrevWordBtn");
          if (prevBtn) {
            prevBtn.addEventListener("click", function () {
              if (curIdx > 0) renderAt(curIdx - 1);
            });
          }
          var nextBtn = footerEl.querySelector("#sheetNextWordBtn");
          if (nextBtn) {
            nextBtn.addEventListener("click", function () {
              if (curIdx < list.length - 1) renderAt(curIdx + 1);
            });
          }
          var fuzzyBtn = footerEl.querySelector("#sheetToggleFuzzyBtn");
          if (fuzzyBtn) {
            fuzzyBtn.addEventListener("click", function () {
              var rp = loadReviewPrefs();
              if (!isPlainObject(rp.fuzzyMap)) rp.fuzzyMap = {};
              if (rp.fuzzyMap[low]) delete rp.fuzzyMap[low];
              else rp.fuzzyMap[low] = true;
              saveReviewPrefs(rp);
              triggerHaptic(10);
              var nowFuzzy = !!rp.fuzzyMap[low];
              fuzzyBtn.className = "btn btn-sm " + (nowFuzzy ? "btn-warn" : "");
              fuzzyBtn.textContent = nowFuzzy ? "🔖 已标模糊" : "🔖 标为模糊";
              if (typeof o.onFuzzyChange === "function") o.onFuzzyChange(low, nowFuzzy);
            });
          }
        }
      });

      if (global.StudyAudio) {
        global.StudyAudio.preloadWordAndExample(item.word);
        if (curIdx + 1 < list.length) {
          var nextItem = resolveItem(list[curIdx + 1]);
          if (nextItem && nextItem.word) global.StudyAudio.preloadWordAndExample(nextItem.word);
        }
        if (o.autoSpeak !== false) {
          speakWordWithPref(item.word);
        }
      }
    }

    renderAt(idx);
  }

  /* ============================================================================
   * Export Public API on window.MobileApp
   * ============================================================================ */
  App.KEYS = KEYS;
  App.modules = App.modules || {};
  App.isPlainObject = isPlainObject;
  App.loadDictStore = loadDictStore;
  App.saveDictStore = saveDictStore;
  App.loadReviewPrefs = loadReviewPrefs;
  App.saveReviewPrefs = saveReviewPrefs;
  App.loadMobilePrefs = loadMobilePrefs;
  App.saveMobilePrefs = saveMobilePrefs;
  App.loadTodayReviewHandoff = loadTodayReviewHandoff;
  App.saveTodayReviewHandoff = saveTodayReviewHandoff;
  App.clearTodayReviewFuzzyWord = clearTodayReviewFuzzyWord;

  App.escapeHtml = escapeHtml;
  App.escapeRegExp = escapeRegExp;
  App.normalizeWord = normalizeWord;
  App.todayStr = todayStr;
  App.formatInlineMd = formatInlineMd;
  App.maskTargetInText = maskTargetInText;
  App.highlightTargetInText = highlightTargetInText;
  App.renderClozeHtml = renderClozeHtml;
  App.buildSyllableChipsHtml = buildSyllableChipsHtml;
  App.maskSyllables = maskSyllables;
  App.computeCharDiff = computeCharDiff;
  App.renderDiffHtml = renderDiffHtml;
  App.shuffleArray = shuffleArray;
  App.parseManualImportText = parseManualImportText;

  App.buildMasterWordMap = buildMasterWordMap;
  App.buildWordDeckMap = buildWordDeckMap;
  App.buildFormToBaseMap = buildFormToBaseMap;
  App.buildWeekDecks = buildWeekDecks;
  App.findDeckById = findDeckById;

  App.mergeWrongHistory = mergeWrongHistory;
  App.getWordbankStubbornMap = getWordbankStubbornMap;
  App.resolveStubbornStatus = resolveStubbornStatus;
  App.getActiveStubbornWords = getActiveStubbornWords;
  App.getActiveStubbornMeta = getActiveStubbornMeta;
  App.recordWordToLocalStorage = recordWordToLocalStorage;

  App.detectDefaultTargetDay = detectDefaultTargetDay;
  App.computeDueDecksForDay = computeDueDecksForDay;

  App.buildAiReportText = buildAiReportText;
  App.buildLightReviewReportText = buildLightReviewReportText;
  App.getReportBox = getReportBox;
  App.saveReportToBox = saveReportToBox;
  App.markReportsCopied = markReportsCopied;
  App.deleteReportFromBox = deleteReportFromBox;
  App.clearReportBox = clearReportBox;
  App.updateReportBadge = updateReportBadge;

  App.showToast = showToast;
  App.triggerHaptic = triggerHaptic;
  App.copyTextWithFallback = copyTextWithFallback;
  App.applyTheme = applyTheme;
  App.toggleTheme = toggleTheme;
  App.getRatePref = getRatePref;
  App.speakWordWithPref = speakWordWithPref;
  App.speakExampleWithPref = speakExampleWithPref;

  App.openSheet = openSheet;
  App.closeSheet = closeSheet;
  App.initSheetGestures = initSheetGestures;
  App.openWordDetailSheet = openWordDetailSheet;
})(typeof window !== "undefined" ? window : globalThis);
