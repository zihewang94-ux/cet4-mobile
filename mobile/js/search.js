/* ============================================================================
 * search.js —— 手机端全局中英智能查词浮层（命名空间 MobileApp.Search）
 * 特性：
 *   1. 全量 wordbank.js 词库索引 + 对照 status.js 自动标注「未学」预生成词包
 *   2. 分层智能匹配：
 *      - Tier 1：英文原形精确/前缀、中文释义精准/包含（支持空格多关键词）
 *      - Tier 2：英文子串、词形变化（relied→rely）、中英搭配、精讲派生词
 *      - Tier 3（兜底）：顽固词历史误拼（feasure→feature）与 1-2 字母编辑距离近似词
 *   3. 快捷筛选胶囊（全部 / 已学 / 顽固 / 模糊 / 高频）+ 最近搜索历史（最多 10 条）
 *   4. 列表行一键 🔊 美音直听 + 点行复用完整详情抽屉，关抽屉无缝回原滚动位置
 * ============================================================================ */
(function (global) {
  "use strict";

  var App = global.MobileApp;

  var HISTORY_LIMIT = 10;
  var FUZZY_CAP = 6;
  var MAX_RESULTS = 120;

  var DERIVED_STOPWORDS = {
    adj: true, adv: true, prep: true, conj: true, pron: true,
    sth: true, sb: true, doing: true, one: true, the: true,
    and: true, for: true, with: true, from: true, into: true,
    about: true, have: true, make: true, take: true, not: true
  };

  var state = {
    initialized: false,
    isOpen: false,
    query: "",
    filter: "all", // "all" | "learned" | "stubborn" | "fuzzy" | "star"
    catalogKey: "",
    catalog: [],
    formToBase: {},
    lastResults: []
  };

  /* ============================================================================
   * Catalog Indexing & Derived Word Extraction
   * ============================================================================ */
  function getLearnedDeckSet() {
    var set = {};
    var st = global.STUDY_STATUS;
    if (st && st.ebbinghaus && Array.isArray(st.ebbinghaus.decks) && st.ebbinghaus.decks.length > 0) {
      st.ebbinghaus.decks.forEach(function (d) {
        if (d && d.deck) set[String(d.deck)] = true;
      });
      return { hasSource: true, set: set };
    }
    return { hasSource: false, set: set };
  }

  function extractDerivedInfo(note) {
    var text = String(note || "");
    if (!text) return { section: "", sectionLower: "", words: [] };

    var parts = [];
    var m1 = text.match(/【高频派生[^】]*】[：:]\s*([^。\n]+)/);
    if (m1 && m1[1]) parts.push(m1[1].trim());
    var m2 = text.match(/派生词[：:\s]*([^）。\n;；]+)/);
    if (m2 && m2[1]) parts.push(m2[1].trim());

    var section = parts.join("；");
    if (!section) return { section: "", sectionLower: "", words: [] };

    var words = [];
    var seen = {};
    var tokenMatches = section.match(/[a-zA-Z][a-zA-Z'-]{2,}/g) || [];
    tokenMatches.forEach(function (tok) {
      var low = tok.toLowerCase();
      if (!DERIVED_STOPWORDS[low] && !seen[low]) {
        seen[low] = true;
        words.push(low);
      }
    });
    return { section: section, sectionLower: section.toLowerCase(), words: words };
  }

  function ensureCatalog() {
    var wb = global.WORDBANK;
    var decks = (wb && Array.isArray(wb.decks)) ? wb.decks : [];
    var learnedInfo = getLearnedDeckSet();
    var key = String(decks.length) + ":" + ((wb && wb.updatedAt) || "") + ":" + Object.keys(learnedInfo.set).length;
    if (state.catalogKey === key && state.catalog.length > 0) {
      return state.catalog;
    }

    var list = [];
    var seen = {};
    var baseWords = [];

    decks.forEach(function (deck, deckIdx) {
      if (!deck || !Array.isArray(deck.words)) return;
      var deckId = String(deck.id || "");
      var shortDeck = deckId.split("-")[0] || deckId;
      var isLearned = learnedInfo.hasSource ? !!learnedInfo.set[deckId] : true;

      deck.words.forEach(function (w, wordIdx) {
        if (!w || !w.word) return;
        var wordLower = App.normalizeWord(w.word).toLowerCase();
        if (!wordLower || seen[wordLower]) return;
        seen[wordLower] = true;
        baseWords.push(wordLower);

        var derived = extractDerivedInfo(w.note);
        var meaning = String(w.meaning || "");
        var meaningSegments = meaning
          .split(/[，,；;、/()\s]+/)
          .map(function (s) { return s.trim().toLowerCase(); })
          .filter(Boolean);

        var detailCopy = Object.assign({}, w, {
          _deckId: isLearned ? deckId : (deckId ? deckId + " · 未学" : "未学词包"),
          _learned: isLearned
        });

        list.push({
          wordObj: detailCopy,
          word: String(w.word),
          wordLower: wordLower,
          ipa: String(w.ipa || ""),
          pos: String(w.pos || ""),
          posLower: String(w.pos || "").toLowerCase(),
          meaning: meaning,
          meaningLower: meaning.toLowerCase(),
          meaningSegments: meaningSegments,
          collocation: String(w.collocation || ""),
          collocationLower: String(w.collocation || "").toLowerCase(),
          collocationZh: String(w.collocationZh || ""),
          collocationZhLower: String(w.collocationZh || "").toLowerCase(),
          derivedSection: derived.section,
          derivedSectionLower: derived.sectionLower,
          derivedWords: derived.words,
          isStar: !!(w.hint && String(w.hint).indexOf("⭐") !== -1),
          deckId: deckId,
          shortDeck: shortDeck,
          learned: isLearned,
          deckIdx: deckIdx,
          wordIdx: wordIdx
        });
      });
    });

    state.catalog = list;
    state.formToBase = App.buildFormToBaseMap(baseWords);
    state.catalogKey = key;
    return list;
  }

  /* ============================================================================
   * Damerau-Levenshtein Distance (supports adjacent letter transposition)
   * ============================================================================ */
  function damerauLevenshtein(a, b) {
    var m = a.length;
    var n = b.length;
    if (m === 0) return n;
    if (n === 0) return m;

    var dp = [];
    for (var i = 0; i <= m; i++) {
      dp[i] = new Array(n + 1);
      dp[i][0] = i;
    }
    for (var j = 0; j <= n; j++) dp[0][j] = j;

    for (var r = 1; r <= m; r++) {
      for (var c = 1; c <= n; c++) {
        var cost = a.charCodeAt(r - 1) === b.charCodeAt(c - 1) ? 0 : 1;
        var v = Math.min(
          dp[r - 1][c] + 1,
          dp[r][c - 1] + 1,
          dp[r - 1][c - 1] + cost
        );
        if (
          r > 1 && c > 1 &&
          a.charCodeAt(r - 1) === b.charCodeAt(c - 2) &&
          a.charCodeAt(r - 2) === b.charCodeAt(c - 1)
        ) {
          v = Math.min(v, dp[r - 2][c - 2] + 1);
        }
        dp[r][c] = v;
      }
    }
    return dp[m][n];
  }

  function getWrongHistoryLookup() {
    var map = {};
    var wbMap = App.getWordbankStubbornMap();
    if (wbMap && typeof wbMap.forEach === "function") {
      wbMap.forEach(function (entry, k) {
        var arr = entry && entry.wrongHistory;
        if (Array.isArray(arr) && arr.length) {
          map[String(k).toLowerCase()] = arr.slice();
        }
      });
    } else if (wbMap) {
      Object.keys(wbMap).forEach(function (k) {
        var arr = wbMap[k] && wbMap[k].wrongHistory;
        if (Array.isArray(arr) && arr.length) {
          map[String(k).toLowerCase()] = arr.slice();
        }
      });
    }
    var localWrong = (App.loadDictStore().wrongWords) || {};
    Object.keys(localWrong).forEach(function (k) {
      var low = String(k).toLowerCase();
      var rec = localWrong[k];
      if (rec && Array.isArray(rec.wrongHistory) && rec.wrongHistory.length) {
        map[low] = App.mergeWrongHistory(map[low] || [], rec.wrongHistory, 12);
      }
    });
    return map;
  }

  /* ============================================================================
   * Tiered Intelligent Search Engine
   * ============================================================================ */
  function tokenMatchesEntry(tok, entry) {
    if (!tok) return true;
    if (entry.wordLower.indexOf(tok) !== -1) return true;
    if (entry.meaningLower.indexOf(tok) !== -1) return true;
    if (entry.posLower && entry.posLower.indexOf(tok) !== -1) return true;
    if (entry.collocationLower && entry.collocationLower.indexOf(tok) !== -1) return true;
    if (entry.collocationZhLower && entry.collocationZhLower.indexOf(tok) !== -1) return true;
    if (entry.derivedSectionLower && entry.derivedSectionLower.indexOf(tok) !== -1) return true;
    if (state.formToBase[tok] === entry.wordLower) return true;
    return false;
  }

  function scoreEntry(entry, rawQuery, q, tokens, isAscii, wrongHistMap) {
    var w = entry.wordLower;

    // --- Tier 1: Exact / prefix headword & direct Chinese meaning ---
    if (w === q) {
      return { tier: 1, score: 1000, reason: null, snippet: "" };
    }
    if (isAscii && w.indexOf(q) === 0) {
      return { tier: 1, score: 920 - Math.min(80, w.length - q.length), reason: null, snippet: "" };
    }
    if (!isAscii) {
      for (var i = 0; i < entry.meaningSegments.length; i++) {
        if (entry.meaningSegments[i] === q) {
          return { tier: 1, score: 960, reason: null, snippet: "" };
        }
      }
      for (var j = 0; j < entry.meaningSegments.length; j++) {
        if (entry.meaningSegments[j].indexOf(q) === 0) {
          return { tier: 1, score: 890, reason: null, snippet: "" };
        }
      }
      if (entry.meaningLower.indexOf(q) !== -1) {
        return { tier: 1, score: 830 - Math.min(40, entry.meaningLower.indexOf(q)), reason: null, snippet: "" };
      }
    }

    // --- Tier 2: Inflections, substring, collocations, derivatives, multi-token ---
    if (isAscii && tokens.length === 1 && state.formToBase[q] === w) {
      return {
        tier: 2,
        score: 660,
        reason: { type: "inflection", label: "词形 · " + rawQuery },
        snippet: ""
      };
    }

    if (isAscii && q.length >= 2 && w.indexOf(q) !== -1) {
      return {
        tier: 2,
        score: 610 - entry.wordLower.indexOf(q) * 5,
        reason: null,
        snippet: ""
      };
    }

    // Derivatives from note (English or Chinese)
    if (entry.derivedSection) {
      if (isAscii && q.length >= 3) {
        for (var dIdx = 0; dIdx < entry.derivedWords.length; dIdx++) {
          var dw = entry.derivedWords[dIdx];
          if (dw === q) {
            return {
              tier: 2,
              score: 560,
              reason: { type: "derived", label: "派生词" },
              snippet: entry.derivedSection
            };
          }
          if (dw.indexOf(q) === 0 || (q.length >= 4 && dw.indexOf(q) !== -1)) {
            return {
              tier: 2,
              score: 520,
              reason: { type: "derived", label: "派生词" },
              snippet: entry.derivedSection
            };
          }
        }
      } else if (!isAscii && entry.derivedSectionLower.indexOf(q) !== -1) {
        return {
          tier: 2,
          score: 530,
          reason: { type: "derived", label: "派生词" },
          snippet: entry.derivedSection
        };
      }
    }

    // Collocations (English & Chinese)
    if (isAscii && q.length >= 2 && entry.collocationLower.indexOf(q) !== -1) {
      var colSnippet = entry.collocation + (entry.collocationZh ? " · " + entry.collocationZh : "");
      return {
        tier: 2,
        score: 480,
        reason: { type: "collocation", label: "搭配" },
        snippet: colSnippet
      };
    }
    if (!isAscii && entry.collocationZhLower && entry.collocationZhLower.indexOf(q) !== -1) {
      var colZhSnippet = (entry.collocation ? entry.collocation + " · " : "") + entry.collocationZh;
      return {
        tier: 2,
        score: 490,
        reason: { type: "collocation", label: "搭配" },
        snippet: colZhSnippet
      };
    }

    // Multi-token AND query (e.g., "v. 提高", "依赖 依靠", "focus on")
    if (tokens.length > 1) {
      var allHit = true;
      for (var t = 0; t < tokens.length; t++) {
        if (!tokenMatchesEntry(tokens[t], entry)) {
          allHit = false;
          break;
        }
      }
      if (allHit) {
        return {
          tier: 2,
          score: 510,
          reason: { type: "multi", label: "多词命中" },
          snippet: entry.collocation ? (entry.collocation + (entry.collocationZh ? " · " + entry.collocationZh : "")) : ""
        };
      }
    }

    // --- Tier 3: Stubborn wrongHistory & Damerau-Levenshtein typo tolerance ---
    if (isAscii && tokens.length === 1 && q.length >= 3) {
      var wh = wrongHistMap[w];
      if (Array.isArray(wh) && wh.length) {
        for (var wi = 0; wi < wh.length; wi++) {
          var whLow = String(wh[wi] || "").toLowerCase();
          if (whLow && (whLow === q || (q.length >= 4 && whLow.indexOf(q) === 0))) {
            return {
              tier: 3,
              score: 340,
              reason: { type: "wrong", label: "曾误拼 · " + wh[wi] },
              snippet: ""
            };
          }
        }
      }

      var maxDist = q.length >= 7 ? 2 : (q.length >= 5 && q[0] === w[0] && w.length >= 5 ? 2 : 1);
      if (Math.abs(q.length - w.length) <= maxDist) {
        var dist = damerauLevenshtein(q, w);
        if (dist > 0 && dist <= maxDist) {
          // Guard short 3-char queries from loose distant noise
          if (q.length === 3 && q[0] !== w[0] && w.length > 4) return null;
          var fuzzyScore = 260 - dist * 60 - Math.abs(q.length - w.length) * 10 + (q[0] === w[0] ? 24 : 0);
          return {
            tier: 3,
            score: fuzzyScore,
            reason: { type: "fuzzy", label: "拼写相近" },
            snippet: ""
          };
        }
      }
    }

    return null;
  }

  function getDynamicFlags() {
    var fuzzyMap = (App.loadReviewPrefs().fuzzyMap) || {};
    var stubMap = {};
    App.getActiveStubbornWords().forEach(function (w) {
      if (w && w.word) {
        stubMap[App.normalizeWord(w.word).toLowerCase()] = w._stubborn || { streak: 0, wrongHistory: [] };
      }
    });
    return { fuzzyMap: fuzzyMap, stubMap: stubMap };
  }

  function filterCatalog(catalog, filterId, flags) {
    if (filterId === "all") return catalog;
    return catalog.filter(function (entry) {
      if (filterId === "learned") return entry.learned;
      if (filterId === "stubborn") return !!flags.stubMap[entry.wordLower];
      if (filterId === "fuzzy") return !!flags.fuzzyMap[entry.wordLower];
      if (filterId === "star") return entry.isStar;
      return true;
    });
  }

  function searchWords(rawQuery, filterId) {
    var catalog = ensureCatalog();
    var flags = getDynamicFlags();
    var activeFilter = filterId || "all";
    var pool = filterCatalog(catalog, activeFilter, flags);

    var trimmed = String(rawQuery || "").trim();
    if (!trimmed) {
      var ordered = pool.slice().sort(function (a, b) {
        if (activeFilter === "stubborn") {
          var sa = (flags.stubMap[a.wordLower] && flags.stubMap[a.wordLower].streak) || 0;
          var sb = (flags.stubMap[b.wordLower] && flags.stubMap[b.wordLower].streak) || 0;
          if (sa !== sb) return sa - sb;
        }
        // Newest decks first, preserve word order within deck
        if (a.deckIdx !== b.deckIdx) return b.deckIdx - a.deckIdx;
        return a.wordIdx - b.wordIdx;
      });
      return {
        direct: ordered.map(function (entry) {
          return { entry: entry, tier: 1, score: 0, reason: null, snippet: "" };
        }),
        suggestions: [],
        flags: flags,
        totalCatalog: catalog.length
      };
    }

    var q = trimmed.toLowerCase().replace(/\s+/g, " ");
    var tokens = q.split(/\s+/).filter(Boolean);
    var isAscii = /^[a-z0-9][a-z0-9\s'.-]*$/i.test(q);
    var wrongHistMap = isAscii ? getWrongHistoryLookup() : {};

    var direct = [];
    var suggestions = [];

    for (var i = 0; i < pool.length; i++) {
      var entry = pool[i];
      var hit = scoreEntry(entry, trimmed, q, tokens, isAscii, wrongHistMap);
      if (!hit) continue;
      var rec = {
        entry: entry,
        tier: hit.tier,
        score: hit.score + (entry.learned ? 4 : 0),
        reason: hit.reason,
        snippet: hit.snippet
      };
      if (hit.tier <= 2) direct.push(rec);
      else suggestions.push(rec);
    }

    function cmpHits(a, b) {
      if (b.score !== a.score) return b.score - a.score;
      if (a.entry.learned !== b.entry.learned) return a.entry.learned ? -1 : 1;
      if (a.entry.deckIdx !== b.entry.deckIdx) return b.entry.deckIdx - a.entry.deckIdx;
      return a.entry.wordIdx - b.entry.wordIdx;
    }

    direct.sort(cmpHits);
    suggestions.sort(cmpHits);

    // Keep fuzzy suggestions focused and non-noisy
    var showSuggestions = direct.length < 8 ? suggestions.slice(0, FUZZY_CAP) : [];

    return {
      direct: direct.slice(0, MAX_RESULTS),
      suggestions: showSuggestions,
      flags: flags,
      totalCatalog: catalog.length
    };
  }

  /* ============================================================================
   * Search History Persistence (localStorage)
   * ============================================================================ */
  function getHistoryKey() {
    return (App.KEYS && App.KEYS.SEARCH_HISTORY) || "cet4_mobile_search_history_v1";
  }

  function loadHistory() {
    try {
      var raw = global.localStorage.getItem(getHistoryKey());
      if (!raw) return [];
      var arr = JSON.parse(raw);
      return Array.isArray(arr) ? arr.filter(function (x) { return typeof x === "string" && x.trim(); }).slice(0, HISTORY_LIMIT) : [];
    } catch (e) {
      return [];
    }
  }

  function saveHistory(list) {
    try {
      global.localStorage.setItem(getHistoryKey(), JSON.stringify((list || []).slice(0, HISTORY_LIMIT)));
    } catch (e) {}
  }

  function pushHistory(term) {
    var clean = String(term || "").trim();
    if (!clean) return;
    var low = clean.toLowerCase();
    var next = loadHistory().filter(function (x) { return x.toLowerCase() !== low; });
    next.unshift(clean);
    saveHistory(next.slice(0, HISTORY_LIMIT));
  }

  function clearHistory() {
    saveHistory([]);
  }

  /* ============================================================================
   * Safe Text Highlighting & Row Rendering
   * ============================================================================ */
  function highlightQueryHtml(text, queryStr) {
    var raw = String(text || "");
    var q = String(queryStr || "").trim();
    if (!raw || !q) return App.escapeHtml(raw);

    var tokens = q.split(/\s+/).filter(function (t) { return t.length > 0; });
    if (!tokens.length) return App.escapeHtml(raw);

    // Sort longest first so longer matches win cleanly
    var sorted = tokens.slice().sort(function (a, b) { return b.length - a.length; });
    var pattern = sorted.map(App.escapeRegExp).join("|");
    if (!pattern) return App.escapeHtml(raw);

    var re = new RegExp(pattern, "gi");
    var out = "";
    var last = 0;
    var m;
    while ((m = re.exec(raw)) !== null) {
      if (m[0].length === 0) {
        re.lastIndex++;
        continue;
      }
      if (m.index > last) {
        out += App.escapeHtml(raw.slice(last, m.index));
      }
      out += '<mark class="hl">' + App.escapeHtml(m[0]) + "</mark>";
      last = m.index + m[0].length;
    }
    if (last < raw.length) out += App.escapeHtml(raw.slice(last));
    return out;
  }

  function renderFilterBar(catalog, flags) {
    var counts = {
      all: catalog.length,
      learned: 0,
      stubborn: 0,
      fuzzy: 0,
      star: 0
    };
    for (var i = 0; i < catalog.length; i++) {
      var e = catalog[i];
      if (e.learned) counts.learned++;
      if (flags.stubMap[e.wordLower]) counts.stubborn++;
      if (flags.fuzzyMap[e.wordLower]) counts.fuzzy++;
      if (e.isStar) counts.star++;
    }

    var defs = [
      { id: "all", label: "全部", count: counts.all },
      { id: "learned", label: "已学", count: counts.learned },
      { id: "stubborn", label: "🔥 顽固", count: counts.stubborn },
      { id: "fuzzy", label: "🔖 模糊", count: counts.fuzzy },
      { id: "star", label: "⭐ 高频", count: counts.star }
    ];

    return defs
      .map(function (d) {
        var active = state.filter === d.id ? " active" : "";
        return (
          '<button type="button" class="pill-btn search-filter-pill' + active + '" data-search-filter="' + d.id + '" aria-pressed="' + (state.filter === d.id ? "true" : "false") + '">' +
            d.label + ' <span class="search-pill-cnt">' + d.count + "</span>" +
          "</button>"
        );
      })
      .join("");
  }

  function renderResultRow(rec, flatIdx, flags, queryStr) {
    var e = rec.entry;
    var stub = flags.stubMap[e.wordLower];
    var isFuzzy = !!flags.fuzzyMap[e.wordLower];
    var hlWord = rec.tier <= 2 ? highlightQueryHtml(e.word, queryStr) : App.escapeHtml(e.word);
    var hlMeaning = rec.tier <= 2 ? highlightQueryHtml(e.meaning, queryStr) : App.escapeHtml(e.meaning);

    var badges = [];
    if (e.shortDeck) {
      badges.push('<span class="search-tag">' + App.escapeHtml(e.shortDeck) + "</span>");
    }
    if (!e.learned) {
      badges.push('<span class="search-tag search-tag-unlearned">未学</span>');
    }
    if (stub) {
      badges.push('<span class="search-tag search-tag-danger">🔥 ' + (stub.streak || 0) + "/3</span>");
    }
    if (isFuzzy) {
      badges.push('<span class="search-tag search-tag-warn">🔖</span>');
    }
    if (e.isStar) {
      badges.push('<span class="search-tag search-tag-star">⭐</span>');
    }

    var extraLine = "";
    if (rec.reason) {
      var reasonCls = rec.reason.type === "wrong" || rec.reason.type === "fuzzy"
        ? "search-reason-warn"
        : "search-reason-accent";
      var snippetHtml = rec.snippet
        ? '<span class="search-snippet-text">' + highlightQueryHtml(rec.snippet, queryStr) + "</span>"
        : "";
      extraLine =
        '<div class="search-hit-meta">' +
          '<span class="search-reason ' + reasonCls + '">' + App.escapeHtml(rec.reason.label) + "</span>" +
          snippetHtml +
        "</div>";
    }

    return (
      '<div class="search-row" data-search-idx="' + flatIdx + '" role="button" tabindex="0">' +
        '<div class="search-row-main">' +
          '<div class="search-row-top">' +
            '<span class="search-word">' + hlWord + "</span>" +
            (e.ipa ? '<span class="search-ipa">' + App.escapeHtml(e.ipa) + "</span>" : "") +
          "</div>" +
          '<div class="search-row-meaning">' +
            (e.pos ? '<span class="search-pos">' + App.escapeHtml(e.pos) + "</span>" : "") +
            "<span>" + hlMeaning + "</span>" +
          "</div>" +
          extraLine +
          '<div class="search-row-tags">' + badges.join("") + "</div>" +
        "</div>" +
        '<button type="button" class="search-speak-btn" data-search-speak="' + App.escapeHtml(e.word) + '" aria-label="朗读 ' + App.escapeHtml(e.word) + '" title="听美音">🔊</button>' +
      "</div>"
    );
  }

  function renderEmptyDefaultView(catalog) {
    var history = loadHistory();
    var learnedCount = 0;
    for (var i = 0; i < catalog.length; i++) {
      if (catalog[i].learned) learnedCount++;
    }
    var unlearnedCount = catalog.length - learnedCount;

    var historyHtml = "";
    if (history.length > 0) {
      historyHtml =
        '<div class="search-section">' +
          '<div class="search-section-head">' +
            '<span class="search-section-title">🕘 最近搜索</span>' +
            '<button type="button" class="search-text-btn" id="searchClearHistoryBtn">清空</button>' +
          "</div>" +
          '<div class="search-history-chips">' +
            history
              .map(function (term) {
                return '<button type="button" class="search-history-chip" data-history-term="' + App.escapeHtml(term) + '">' + App.escapeHtml(term) + "</button>";
              })
              .join("") +
          "</div>" +
        "</div>";
    }

    return (
      historyHtml +
      '<div class="search-tips-card">' +
        '<div class="search-tips-title">🔍 支持中英文智能查词</div>' +
        '<ul class="search-tips-list">' +
          "<li><strong>搜英文</strong>：原形、变形（如 <code>relied</code>）、派生词（如 <code>achievement</code>）或搭配</li>" +
          "<li><strong>搜中文</strong>：释义、搭配中文，支持空格多关键词（如 <code>依赖 依靠</code>）</li>" +
          "<li><strong>拼写兜底</strong>：拼偏 1–2 个字母或搜曾误拼词（如 <code>feasure</code>）也能找到</li>" +
        "</ul>" +
        '<div class="search-tips-foot">词库共 ' + catalog.length + " 词 · 已学 " + learnedCount + " 词" +
          (unlearnedCount > 0 ? " · 预生成未学 " + unlearnedCount + " 词" : "") +
        "</div>" +
      "</div>"
    );
  }

  /* ============================================================================
   * Overlay DOM Render & Interaction
   * ============================================================================ */
  function getElements() {
    return {
      dialog: document.getElementById("searchOverlay"),
      form: document.getElementById("searchForm"),
      input: document.getElementById("wordSearchInput"),
      clearBtn: document.getElementById("searchClearBtn"),
      cancelBtn: document.getElementById("searchCancelBtn"),
      filterBar: document.getElementById("searchFilterBar"),
      resultsWrap: document.getElementById("searchResultsWrap")
    };
  }

  function renderOverlayContent(preserveScroll) {
    var els = getElements();
    if (!els.dialog || !els.resultsWrap || !els.filterBar) return;

    var prevScroll = preserveScroll ? els.resultsWrap.scrollTop : 0;
    var catalog = ensureCatalog();
    var res = searchWords(state.query, state.filter);
    var trimmed = String(state.query || "").trim();

    if (els.clearBtn) {
      els.clearBtn.classList.toggle("hidden", state.query.length === 0);
    }

    els.filterBar.innerHTML = renderFilterBar(catalog, res.flags);

    if (!trimmed && state.filter === "all") {
      state.lastResults = [];
      els.resultsWrap.innerHTML = renderEmptyDefaultView(catalog);
      if (preserveScroll) els.resultsWrap.scrollTop = prevScroll;
      return;
    }

    var flat = res.direct.concat(res.suggestions);
    state.lastResults = flat;

    if (flat.length === 0) {
      var filterNames = {
        all: "全部",
        learned: "已学",
        stubborn: "🔥 顽固",
        fuzzy: "🔖 模糊",
        star: "⭐ 高频"
      };
      var emptyMsg = trimmed
        ? "未找到与「" + App.escapeHtml(trimmed) + "」匹配的单词"
        : "当前「" + (filterNames[state.filter] || state.filter) + "」列表为空";
      var resetBtnHtml = state.filter !== "all"
        ? '<button type="button" class="btn btn-sm btn-soft" id="searchResetFilterBtn">在「全部」词库中查看</button>'
        : "";
      els.resultsWrap.innerHTML =
        '<div class="search-empty-state">' +
          '<div class="search-empty-icon">🔎</div>' +
          '<div class="search-empty-msg">' + emptyMsg + "</div>" +
          (trimmed ? '<div class="search-empty-sub">试试换个关键词、只打前几个字母，或搜中文核心意思</div>' : "") +
          resetBtnHtml +
        "</div>";
      if (preserveScroll) els.resultsWrap.scrollTop = prevScroll;
      return;
    }

    var html = [];
    var statusText = trimmed
      ? (res.direct.length > 0
          ? "找到 " + res.direct.length + " 个匹配词" + (res.suggestions.length > 0 ? "（另附 " + res.suggestions.length + " 条近似推荐）" : "")
          : "未精确命中，为你推荐 " + res.suggestions.length + " 个相近词")
      : "共 " + res.direct.length + " 词";

    html.push('<div class="search-status-bar">' + statusText + "</div>");

    if (res.direct.length > 0) {
      html.push('<div class="search-list">');
      for (var i = 0; i < res.direct.length; i++) {
        html.push(renderResultRow(res.direct[i], i, res.flags, trimmed));
      }
      html.push("</div>");
    }

    if (res.suggestions.length > 0) {
      html.push('<div class="search-sub-heading">💡 拼写相近 / 曾误拼推荐</div>');
      html.push('<div class="search-list">');
      for (var j = 0; j < res.suggestions.length; j++) {
        html.push(renderResultRow(res.suggestions[j], res.direct.length + j, res.flags, trimmed));
      }
      html.push("</div>");
    }

    els.resultsWrap.innerHTML = html.join("");
    if (preserveScroll) els.resultsWrap.scrollTop = prevScroll;
    else els.resultsWrap.scrollTop = 0;
  }

  function openResultDetail(idx) {
    if (!state.lastResults[idx]) return;
    var trimmed = String(state.query || "").trim();
    if (trimmed) {
      pushHistory(trimmed);
    }

    var wordObjs = state.lastResults.map(function (r) { return r.entry.wordObj; });
    App.openWordDetailSheet(wordObjs, {
      index: idx,
      showFuzzy: true,
      autoSpeak: true,
      onFuzzyChange: function () {
        renderOverlayContent(true);
      }
    });
  }

  function open(initialQuery) {
    var els = getElements();
    if (!els.dialog) return;

    if (typeof initialQuery === "string") {
      state.query = initialQuery;
      if (els.input) els.input.value = initialQuery;
    }

    state.isOpen = true;
    if (typeof els.dialog.show === "function") {
      if (!els.dialog.open) els.dialog.show();
    } else {
      els.dialog.setAttribute("open", "");
    }

    renderOverlayContent(false);

    if (els.input) {
      setTimeout(function () {
        if (state.isOpen) {
          try { els.input.focus(); } catch (e) {}
        }
      }, 40);
    }
  }

  function close() {
    var els = getElements();
    if (!els.dialog) return;
    state.isOpen = false;
    if (typeof els.dialog.close === "function") {
      if (els.dialog.open) els.dialog.close();
    } else {
      els.dialog.removeAttribute("open");
    }
    var openBtn = document.getElementById("searchOpenBtn");
    if (openBtn && !openBtn.classList.contains("hidden")) {
      try { openBtn.focus(); } catch (e) {}
    }
  }

  function isOpen() {
    return !!state.isOpen;
  }

  function init() {
    if (state.initialized) return;
    state.initialized = true;

    var els = getElements();
    if (!els.dialog) return;

    var openBtn = document.getElementById("searchOpenBtn");
    if (openBtn) {
      openBtn.addEventListener("click", function () {
        App.triggerHaptic(8);
        open();
      });
    }

    if (els.cancelBtn) {
      els.cancelBtn.addEventListener("click", function () {
        close();
      });
    }

    if (els.clearBtn && els.input) {
      els.clearBtn.addEventListener("click", function () {
        state.query = "";
        els.input.value = "";
        renderOverlayContent(false);
        els.input.focus();
      });
    }

    if (els.input) {
      els.input.addEventListener("input", function () {
        state.query = els.input.value || "";
        renderOverlayContent(false);
      });

      // IME-safe Enter handling (Modern Web Guidance: isComposing + keyCode 229 fallback for Safari)
      els.input.addEventListener("keydown", function (e) {
        if (e.key === "Enter") {
          e.preventDefault();
          if (e.isComposing || e.keyCode === 229) return;
          var q = String(els.input.value || "").trim();
          if (q) pushHistory(q);
          els.input.blur();
          renderOverlayContent(false);
        }
      });
    }

    if (els.form) {
      els.form.addEventListener("submit", function (e) {
        e.preventDefault();
        if (els.input) {
          var q = String(els.input.value || "").trim();
          if (q) pushHistory(q);
          els.input.blur();
        }
        renderOverlayContent(false);
      });
    }

    if (els.filterBar) {
      els.filterBar.addEventListener("click", function (e) {
        var btn = e.target.closest("[data-search-filter]");
        if (!btn) return;
        var nextFilter = btn.getAttribute("data-search-filter") || "all";
        if (state.filter === nextFilter) return;
        state.filter = nextFilter;
        App.triggerHaptic(6);
        renderOverlayContent(false);
      });
    }

    if (els.resultsWrap) {
      els.resultsWrap.addEventListener("click", function (e) {
        // 1. Direct speak button
        var speakBtn = e.target.closest("[data-search-speak]");
        if (speakBtn) {
          e.stopPropagation();
          var word = speakBtn.getAttribute("data-search-speak");
          if (word) {
            App.triggerHaptic(6);
            speakBtn.classList.add("speaking");
            App.speakWordWithPref(word, function () {
              speakBtn.classList.remove("speaking");
            });
            setTimeout(function () { speakBtn.classList.remove("speaking"); }, 1800);
          }
          return;
        }

        // 2. Recent history chip
        var histBtn = e.target.closest("[data-history-term]");
        if (histBtn) {
          var term = histBtn.getAttribute("data-history-term") || "";
          state.query = term;
          if (els.input) els.input.value = term;
          renderOverlayContent(false);
          return;
        }

        // 3. Clear history
        if (e.target.closest("#searchClearHistoryBtn")) {
          clearHistory();
          renderOverlayContent(false);
          App.showToast("已清空搜索历史");
          return;
        }

        // 4. Reset filter from empty state
        if (e.target.closest("#searchResetFilterBtn")) {
          state.filter = "all";
          renderOverlayContent(false);
          return;
        }

        // 5. Result row -> open reusable word detail sheet
        var row = e.target.closest("[data-search-idx]");
        if (row) {
          var idx = Number(row.getAttribute("data-search-idx"));
          if (!isNaN(idx)) {
            if (els.input) els.input.blur();
            openResultDetail(idx);
          }
        }
      });

      els.resultsWrap.addEventListener("keydown", function (e) {
        if (e.key !== "Enter" && e.key !== " ") return;
        var row = e.target.closest("[data-search-idx]");
        if (!row || e.target.closest("[data-search-speak]")) return;
        e.preventDefault();
        var idx = Number(row.getAttribute("data-search-idx"));
        if (!isNaN(idx)) openResultDetail(idx);
      });
    }

    // Global Esc & Ctrl/Cmd+K handling
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") {
        var sheetBackdrop = document.getElementById("sheetBackdrop");
        if (sheetBackdrop && !sheetBackdrop.classList.contains("hidden")) {
          App.closeSheet();
          return;
        }
        if (state.isOpen) {
          close();
        }
        return;
      }

      if ((e.ctrlKey || e.metaKey) && String(e.key || "").toLowerCase() === "k") {
        var btn = document.getElementById("searchOpenBtn");
        if (btn && !btn.classList.contains("hidden")) {
          e.preventDefault();
          if (state.isOpen) close();
          else open();
        }
      }
    });
  }

  App.Search = {
    init: init,
    open: open,
    close: close,
    isOpen: isOpen,
    searchWords: searchWords
  };
})(typeof window !== "undefined" ? window : globalThis);
