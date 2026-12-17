/* ============================================================================
 * offline.js —— PWA 安装、Service Worker 更新检测与分级离线美音缓存中心
 * 特性：
 *   1. 注册根级 sw.js，分离壳缓存与永久音频桶 (cet4-audio-v1)
 *   2. 启动 1.5s 后静默预热「顽固词 + 今日到期词 + 最新词包」美音（并发 3）
 *   3. 进度页「一键缓存全部美音（断网可用）」带进度条与中断取消（并发 6）
 * ============================================================================ */
(function (global) {
  "use strict";

  var App = global.MobileApp;
  var AUDIO_CACHE = "cet4-audio-v1";

  var state = {
    swReg: null,
    waitingWorker: null,
    deferredPrompt: null,
    meta: null,
    downloading: false,
    cancelRequested: false,
    dlDone: 0,
    dlTotal: 0,
    dlFailed: 0,
    cachedCount: 0,
    totalCount: 0,
    totalBytes: 0,
    lastCheckedText: ""
  };

  function collectAllAudioUrls() {
    if (state.meta && state.meta.audio && Array.isArray(state.meta.audio.urls) && state.meta.audio.urls.length) {
      return state.meta.audio.urls.slice();
    }
    var m = global.AUDIO_MANIFEST || {};
    var urls = [];
    ["words", "examples", "stories", "readings"].forEach(function (bucket) {
      var obj = m[bucket];
      if (obj && typeof obj === "object") {
        Object.keys(obj).forEach(function (k) {
          if (obj[k]) urls.push(obj[k]);
        });
      }
    });
    return Array.from(new Set(urls));
  }

  function toAbsUrl(relUrl) {
    try {
      return new URL(relUrl, global.location.href).href;
    } catch (e) {
      return relUrl;
    }
  }

  async function loadBuildMeta(forceNet) {
    try {
      var url = "./build-meta.json" + (forceNet ? "?t=" + Date.now() : "");
      var resp = await fetch(url, forceNet ? { cache: "no-store" } : undefined);
      if (resp && resp.ok) {
        var json = await resp.json();
        if (!forceNet) state.meta = json;
        return json;
      }
    } catch (e) {}
    return null;
  }

  async function refreshCacheStats() {
    var allUrls = collectAllAudioUrls();
    state.totalCount = allUrls.length;
    state.totalBytes = (state.meta && state.meta.audio && state.meta.audio.totalBytes) || 0;

    if (!("caches" in global)) {
      state.cachedCount = 0;
      return;
    }
    try {
      var cache = await global.caches.open(AUDIO_CACHE);
      var keys = await cache.keys();
      var cachedPaths = new Set(
        keys.map(function (req) {
          try { return new URL(req.url).pathname; } catch (e) { return req.url; }
        })
      );
      var hit = 0;
      allUrls.forEach(function (u) {
        try {
          if (cachedPaths.has(new URL(u, global.location.href).pathname)) hit++;
        } catch (e) {}
      });
      state.cachedCount = hit;
    } catch (e) {
      state.cachedCount = 0;
    }
    notifyUiUpdate();
  }

  function notifyUiUpdate() {
    if (App.getCurrentTab && App.getCurrentTab() === "dashboard" && App.modules.dashboard) {
      var slot = document.getElementById("offlineCardSlot");
      if (slot) {
        slot.innerHTML = renderOfflineCardHtml();
        bindOfflineCardEvents(slot);
      }
    }
  }

  async function fetchAndCacheAudioBatch(urls, concurrency, onStep) {
    if (!("caches" in global) || !urls.length) return { done: 0, failed: 0 };
    var cache = await global.caches.open(AUDIO_CACHE);
    var existingKeys = await cache.keys();
    var existingPaths = new Set(
      existingKeys.map(function (r) {
        try { return new URL(r.url).pathname; } catch (e) { return r.url; }
      })
    );

    var pending = urls.filter(function (u) {
      try {
        return !existingPaths.has(new URL(u, global.location.href).pathname);
      } catch (e) {
        return true;
      }
    });

    if (typeof onStep === "function") onStep(0, pending.length, 0);
    if (!pending.length) return { done: 0, failed: 0 };

    var cursor = 0;
    var done = 0;
    var failed = 0;

    async function worker() {
      while (cursor < pending.length) {
        if (state.cancelRequested) return;
        var rel = pending[cursor++];
        var abs = toAbsUrl(rel);
        try {
          var resp = await fetch(new Request(abs, { mode: "same-origin" }));
          if (resp && resp.status === 200) {
            await cache.put(abs, resp);
            done++;
          } else {
            failed++;
          }
        } catch (e) {
          failed++;
        }
        if (typeof onStep === "function") onStep(done + failed, pending.length, failed);
      }
    }

    var workers = [];
    var n = Math.min(concurrency || 4, pending.length);
    for (var i = 0; i < n; i++) workers.push(worker());
    await Promise.all(workers);
    return { done: done, failed: failed };
  }

  async function runTieredSmartPreheat() {
    if (!("caches" in global) || (global.navigator && global.navigator.onLine === false)) return;
    var m = global.AUDIO_MANIFEST || {};
    var wordsMap = m.words || {};
    var exMap = m.examples || {};
    var priorityUrls = [];
    var seen = new Set();

    function addUrl(u) {
      if (u && !seen.has(u)) { seen.add(u); priorityUrls.push(u); }
    }

    // 1. All active stubborn words
    App.getActiveStubbornWords().forEach(function (w) {
      var k = App.normalizeWord(w.word).toLowerCase();
      addUrl(wordsMap[k]);
    });

    // 2. Today due Ebbinghaus decks
    var due = App.computeDueDecksForDay(App.detectDefaultTargetDay());
    due.active.forEach(function (d) {
      var dk = App.findDeckById(d.deckId);
      if (dk && Array.isArray(dk.words)) {
        dk.words.forEach(function (w) {
          var k = App.normalizeWord(w.word).toLowerCase();
          addUrl(wordsMap[k]);
        });
      }
    });

    // 3. Latest deck words + examples
    var wb = global.WORDBANK;
    if (wb && Array.isArray(wb.decks) && wb.decks.length) {
      var latest = wb.decks[wb.decks.length - 1];
      (latest.words || []).forEach(function (w) {
        var k = App.normalizeWord(w.word).toLowerCase();
        addUrl(wordsMap[k]);
        addUrl(exMap[k]);
      });
    }

    await fetchAndCacheAudioBatch(priorityUrls, 3);
    await refreshCacheStats();
  }

  async function startCacheAllAudio() {
    if (state.downloading) return;
    if (global.navigator && global.navigator.onLine === false) {
      App.showToast("当前处于离线状态，连网后再一键缓存美音");
      return;
    }
    var allUrls = collectAllAudioUrls();
    if (!allUrls.length) {
      App.showToast("暂无可缓存的音频清单");
      return;
    }

    state.downloading = true;
    state.cancelRequested = false;
    state.dlDone = 0;
    state.dlTotal = allUrls.length;
    state.dlFailed = 0;
    notifyUiUpdate();

    var res = await fetchAndCacheAudioBatch(allUrls, 6, function (finished, pendingTotal, failed) {
      state.dlDone = finished;
      state.dlTotal = pendingTotal;
      state.dlFailed = failed;
      notifyUiUpdate();
    });

    state.downloading = false;
    await refreshCacheStats();
    if (state.cancelRequested) {
      App.showToast("已暂停缓存，已完成部分已保留");
    } else if (res.failed > 0) {
      App.showToast("缓存完成，有 " + res.failed + " 个文件失败，可再点一次补齐");
    } else {
      App.showToast("✅ 全部美音已离线就绪！");
    }
  }

  async function clearAudioCache() {
    if (!("caches" in global)) return;
    await global.caches.delete(AUDIO_CACHE);
    await refreshCacheStats();
    App.showToast("已清理离线音频缓存（学习记录未受影响）");
  }

  async function checkForUpdates() {
    if (global.navigator && global.navigator.onLine === false) {
      App.showToast("当前处于离线状态，连网后再检查更新");
      return;
    }
    App.showToast("正在检查词库与版本更新…");
    var remote = await loadBuildMeta(true);
    if (state.swReg) {
      try { await state.swReg.update(); } catch (e) {}
    }
    if (remote && state.meta && remote.version && remote.version !== state.meta.version) {
      state.lastCheckedText = "发现新版本 [" + remote.version + "]（词库 " + (remote.wordbankUpdatedAt || "") + "）";
      if (state.waitingWorker) {
        state.waitingWorker.postMessage({ type: "SKIP_WAITING" });
      }
      App.showToast("🎉 发现新版词库，即将刷新应用…", 1800);
      setTimeout(function () { global.location.reload(); }, 1000);
    } else {
      state.lastCheckedText = "已是最新版本" + (state.meta ? " [" + state.meta.version + "]" : "");
      App.showToast("✅ 已是最新词库");
      notifyUiUpdate();
    }
  }

  function promptInstallApp() {
    if (state.deferredPrompt) {
      state.deferredPrompt.prompt();
      state.deferredPrompt.userChoice.then(function () {
        state.deferredPrompt = null;
        notifyUiUpdate();
      });
      return;
    }
    App.openSheet({
      titleHtml: "<span>📲 安装到安卓手机桌面</span>",
      bodyHtml:
        '<div class="detail-block">' +
          "<strong>两步变成独立桌面 App：</strong>" +
          "<div>1. 用手机 <strong>Chrome</strong>（或系统浏览器）打开本页面（正式上线 HTTPS 地址后可完整离线）；</div>" +
          "<div>2. 点击浏览器右上角菜单 <strong>⋮</strong> → 选择 <strong>「添加到主屏幕」</strong> 或 <strong>「安装应用」</strong>。</div>" +
        "</div>" +
        '<div style="font-size:0.82rem;color:var(--text-secondary);">注：若当前处于局域网 HTTP 预览，浏览器安全策略会暂缓显示系统安装弹窗；正式部署到 HTTPS 后即可一键安装。</div>'
    });
  }

  function renderOfflineCardHtml() {
    var version = (state.meta && state.meta.version) || "local";
    var online = !global.navigator || global.navigator.onLine !== false;
    var pct = state.totalCount > 0 ? Math.round((state.cachedCount / state.totalCount) * 100) : 0;
    var totalMb = state.totalBytes > 0 ? (state.totalBytes / (1024 * 1024)).toFixed(2) : "—";
    var estCachedMb = state.totalCount > 0 && state.totalBytes > 0
      ? ((state.totalBytes * (state.cachedCount / state.totalCount)) / (1024 * 1024)).toFixed(2)
      : "0.00";
    var swSupported = "serviceWorker" in global.navigator;
    var isFullyCached = state.totalCount > 0 && state.cachedCount >= state.totalCount;

    var dlProgressHtml = state.downloading
      ? '<div style="display:flex;flex-direction:column;gap:6px;">' +
          '<div class="progress-track"><div class="progress-fill" style="width:' + (state.dlTotal > 0 ? Math.round((state.dlDone / state.dlTotal) * 100) : 100) + '%;"></div></div>' +
          '<div style="display:flex;justify-content:space-between;font-size:0.78rem;color:var(--text-secondary);">' +
            "<span>正在缓存美音 " + state.dlDone + " / " + state.dlTotal + (state.dlFailed ? "（失败 " + state.dlFailed + "）" : "") + "</span>" +
            '<button type="button" class="btn btn-sm btn-danger-ghost" id="offCancelDlBtn" style="min-height:28px;padding:2px 8px;">暂停</button>' +
          "</div>" +
        "</div>"
      : "";

    return (
      '<div class="card" style="display:flex;flex-direction:column;gap:10px;">' +
        '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">' +
          "<strong>📥 离线美音与 PWA 中心</strong>" +
          '<span class="badge">' + (online ? "🟢 在线" : "🟠 离线模式") + " · v" + App.escapeHtml(version) + "</span>" +
        "</div>" +
        (!swSupported || (global.location.protocol === "http:" && global.location.hostname !== "localhost" && global.location.hostname !== "127.0.0.1")
          ? '<div style="font-size:0.78rem;color:var(--text-muted);">当前为局域网 HTTP 预览；正式发布至 HTTPS 后，断网缓存与桌面安装将全自动生效。</div>'
          : "") +
        '<div class="detail-block">' +
          '<div style="display:flex;justify-content:space-between;font-size:0.84rem;font-weight:600;">' +
            "<span>本地离线美音</span>" +
            "<span>" + state.cachedCount + " / " + state.totalCount + "（约 " + estCachedMb + " / " + totalMb + " MB）</span>" +
          "</div>" +
          '<div class="progress-track"><div class="progress-fill" style="width:' + pct + '%;"></div></div>' +
          dlProgressHtml +
        "</div>" +
        (state.lastCheckedText ? '<div style="font-size:0.78rem;color:var(--accent-text);">' + App.escapeHtml(state.lastCheckedText) + "</div>" : "") +
        '<button type="button" class="btn btn-primary btn-block" id="offCacheAllBtn"' + (state.downloading ? " disabled" : "") + ">" +
          (isFullyCached ? "✅ 全部美音已离线就绪（点此复检增量）" : "📥 一键缓存全部美音（支持断网）") +
        "</button>" +
        '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">' +
          '<button type="button" class="btn btn-sm" id="offCheckUpdateBtn">🔄 检查词库更新</button>' +
          '<button type="button" class="btn btn-sm btn-soft" id="offInstallBtn">📲 安装到桌面</button>' +
        "</div>" +
        '<button type="button" class="btn btn-sm btn-danger-ghost" id="offClearAudioBtn">🧹 清理离线音频缓存</button>' +
      "</div>"
    );
  }

  function bindOfflineCardEvents(container) {
    if (!container) return;
    var cacheBtn = container.querySelector("#offCacheAllBtn");
    if (cacheBtn) cacheBtn.addEventListener("click", startCacheAllAudio);
    var cancelBtn = container.querySelector("#offCancelDlBtn");
    if (cancelBtn) {
      cancelBtn.addEventListener("click", function () {
        state.cancelRequested = true;
      });
    }
    var updBtn = container.querySelector("#offCheckUpdateBtn");
    if (updBtn) updBtn.addEventListener("click", checkForUpdates);
    var instBtn = container.querySelector("#offInstallBtn");
    if (instBtn) instBtn.addEventListener("click", promptInstallApp);
    var clrBtn = container.querySelector("#offClearAudioBtn");
    if (clrBtn) clrBtn.addEventListener("click", clearAudioCache);
  }

  async function init() {
    global.addEventListener("beforeinstallprompt", function (e) {
      e.preventDefault();
      state.deferredPrompt = e;
      notifyUiUpdate();
    });

    await loadBuildMeta(false);
    await refreshCacheStats();

    if ("serviceWorker" in global.navigator) {
      try {
        var reg = await global.navigator.serviceWorker.register("./sw.js", { scope: "./" });
        state.swReg = reg;
        if (reg.waiting) state.waitingWorker = reg.waiting;
        reg.addEventListener("updatefound", function () {
          var nw = reg.installing;
          if (!nw) return;
          nw.addEventListener("statechange", function () {
            if (nw.state === "installed" && global.navigator.serviceWorker.controller) {
              state.waitingWorker = nw;
              App.showToast("✨ 发现新版词库，点进度页检查更新可立即应用", 2600);
            }
          });
        });
      } catch (e) {
        // Expected on non-HTTPS LAN HTTP origins without flag
      }
    }

    setTimeout(function () {
      runTieredSmartPreheat();
    }, 1500);
  }

  App.Offline = {
    init: init,
    refreshCacheStats: refreshCacheStats,
    renderOfflineCardHtml: renderOfflineCardHtml,
    bindOfflineCardEvents: bindOfflineCardEvents
  };
})(typeof window !== "undefined" ? window : globalThis);
