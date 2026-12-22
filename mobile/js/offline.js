/* ============================================================================
 * offline.js —— PWA 安装、Service Worker 更新检测与分级离线美音缓存中心
 * 修复与加固：
 *   1. 接管 <head> 中早先捕获的 beforeinstallprompt，不漏任何安装事件
 *   2. 修复无尾斜杠路径 (/cet4-mobile) 下音频绝对路径解析偏差
 *   3. 严格校验 window.caches 可用性，绝不在 HTTP/受限环境下假报“缓存成功”
 *   4. 批量拉取内置 12s 超时 + 2 次自动重试 + X-Bypass-Sw-Cache 防竞态 + 实时进度
 *   5. 修复 checkForUpdates 断网假报“已是最新”，并展示明确环境自检状态
 * ============================================================================ */
(function (global) {
  "use strict";

  var App = global.MobileApp;
  var AUDIO_CACHE = "cet4-audio-v1";

  var state = {
    swReg: null,
    waitingWorker: null,
    deferredPrompt: global.__deferredInstallPrompt || null,
    meta: null,
    downloading: false,
    cancelRequested: false,
    preheatCancelled: false,
    clearConfirmUntil: 0,
    dlDone: 0,
    dlTotal: 0,
    dlFailed: 0,
    cachedCount: 0,
    totalCount: 0,
    totalBytes: 0,
    lastCheckedText: "",
    lastErrorText: "",
    applyingUpdate: false,
    lastBgCheckAt: 0
  };

  function getBaseDirUrl() {
    try {
      var u = new URL(global.location.href);
      u.hash = "";
      u.search = "";
      if (!u.pathname.endsWith("/") && !/\.[a-z0-9]+$/i.test(u.pathname)) {
        u.pathname += "/";
      }
      return new URL("./", u.href).href;
    } catch (e) {
      return "./";
    }
  }

  function toAbsUrl(relUrl) {
    try {
      return new URL(relUrl, getBaseDirUrl()).href;
    } catch (e) {
      return relUrl;
    }
  }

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

  async function loadBuildMeta(forceNet) {
    var ctrl = forceNet && typeof AbortController === "function" ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { try { ctrl.abort(); } catch (e) {} }, 8000) : null;
    try {
      var url = toAbsUrl("./build-meta.json") + (forceNet ? "?t=" + Date.now() : "");
      var opts = forceNet
        ? { cache: "no-store", signal: ctrl ? ctrl.signal : undefined }
        : undefined;
      var resp = await fetch(url, opts);
      if (timer) clearTimeout(timer);
      if (resp && resp.ok) {
        var json = await resp.json();
        if (!forceNet) state.meta = json;
        return json;
      }
    } catch (e) {
      if (timer) clearTimeout(timer);
    }
    return null;
  }

  async function refreshCacheStats() {
    var allUrls = collectAllAudioUrls();
    state.totalCount = allUrls.length;
    state.totalBytes = (state.meta && state.meta.audio && state.meta.audio.totalBytes) || 0;

    if (!("caches" in global)) {
      state.cachedCount = 0;
      notifyUiUpdate();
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
          if (cachedPaths.has(new URL(toAbsUrl(u)).pathname)) hit++;
        } catch (e) {}
      });
      state.cachedCount = hit;
    } catch (e) {
      state.cachedCount = 0;
    }
    notifyUiUpdate();
  }

  function patchDownloadProgressInPlace() {
    var slot = document.getElementById("offlineCardSlot");
    if (!slot) return false;
    var countEl = slot.querySelector("#offCachedSummary");
    var barEl = slot.querySelector("#offTotalBar");
    var dlBarEl = slot.querySelector("#offDlBar");
    var dlTxtEl = slot.querySelector("#offDlText");
    if (!countEl || !barEl || !dlBarEl || !dlTxtEl) return false;

    var pct = state.totalCount > 0 ? Math.round((state.cachedCount / state.totalCount) * 100) : 0;
    var totalMb = state.totalBytes > 0 ? (state.totalBytes / (1024 * 1024)).toFixed(2) : "—";
    var estCachedMb = state.totalCount > 0 && state.totalBytes > 0
      ? ((state.totalBytes * (state.cachedCount / state.totalCount)) / (1024 * 1024)).toFixed(2)
      : "0.00";
    countEl.textContent = state.cachedCount + " / " + state.totalCount + "（约 " + estCachedMb + " / " + totalMb + " MB）";
    barEl.style.width = pct + "%";
    dlBarEl.style.width = (state.dlTotal > 0 ? Math.round((state.dlDone / state.dlTotal) * 100) : 100) + "%";
    dlTxtEl.textContent = "正在下载 " + state.dlDone + " / " + state.dlTotal + (state.dlFailed ? "（失败 " + state.dlFailed + "）" : "");
    return true;
  }

  function notifyUiUpdate(progressOnly) {
    if (App.getCurrentTab && App.getCurrentTab() === "dashboard" && App.modules.dashboard) {
      if (progressOnly && patchDownloadProgressInPlace()) return;
      var slot = document.getElementById("offlineCardSlot");
      if (slot) {
        slot.innerHTML = renderOfflineCardHtml();
        bindOfflineCardEvents(slot);
      }
    }
  }

  async function fetchAudioBlobWithRetry(absUrl, timeoutMs, maxRetries) {
    var lastErr = null;
    var sep = absUrl.indexOf("?") === -1 ? "?" : "&";
    var fetchUrl = absUrl + sep + "prefetch=1";
    for (var attempt = 0; attempt <= maxRetries; attempt++) {
      var ctrl = typeof AbortController === "function" ? new AbortController() : null;
      var timer = ctrl ? setTimeout(function () { try { ctrl.abort(); } catch (e) {} }, timeoutMs || 15000) : null;
      try {
        var resp = await fetch(fetchUrl, {
          mode: "same-origin",
          cache: "no-store",
          signal: ctrl ? ctrl.signal : undefined
        });
        if (!resp || resp.status !== 200) {
          throw new Error("HTTP " + (resp ? resp.status : "unknown"));
        }
        // Read full MP3 body BEFORE clearing timeout so stalled streams are caught & retried
        var blob = await resp.blob();
        if (timer) clearTimeout(timer);
        if (!blob || blob.size < 64) {
          throw new Error("Empty audio body");
        }
        return new Response(blob, {
          status: 200,
          statusText: "OK",
          headers: {
            "Content-Type": resp.headers.get("Content-Type") || "audio/mpeg",
            "Content-Length": String(blob.size)
          }
        });
      } catch (e) {
        if (timer) clearTimeout(timer);
        lastErr = e;
      }
      if (attempt < maxRetries) {
        await new Promise(function (r) { setTimeout(r, 450 * (attempt + 1)); });
      }
    }
    throw lastErr || new Error("Fetch failed");
  }

  async function fetchAndCacheAudioBatch(urls, concurrency, onStep, shouldStopFn) {
    if (!("caches" in global)) {
      return { unsupported: true, already: 0, done: 0, failed: urls.length, pending: urls.length };
    }
    if (!urls.length) {
      return { unsupported: false, already: 0, done: 0, failed: 0, pending: 0 };
    }

    var cache = await global.caches.open(AUDIO_CACHE);
    var existingKeys = await cache.keys();
    var existingPaths = new Set(
      existingKeys.map(function (r) {
        try { return new URL(r.url).pathname; } catch (e) { return r.url; }
      })
    );

    var pending = [];
    var already = 0;
    urls.forEach(function (u) {
      try {
        if (existingPaths.has(new URL(toAbsUrl(u)).pathname)) already++;
        else pending.push(u);
      } catch (e) {
        pending.push(u);
      }
    });

    if (typeof onStep === "function") onStep(0, pending.length, 0, already);
    if (!pending.length) {
      return { unsupported: false, already: already, done: 0, failed: 0, pending: 0 };
    }

    var cursor = 0;
    var done = 0;
    var failed = 0;
    var lastErrMsg = "";

    async function worker() {
      while (cursor < pending.length) {
        if (typeof shouldStopFn === "function" && shouldStopFn()) return;
        var rel = pending[cursor++];
        var abs = toAbsUrl(rel);
        try {
          var cleanResp = await fetchAudioBlobWithRetry(abs, 15000, 3);
          await cache.put(abs, cleanResp);
          done++;
        } catch (e) {
          failed++;
          lastErrMsg = e && e.message ? e.message : String(e);
        }
        if (typeof onStep === "function") onStep(done + failed, pending.length, failed, already + done, lastErrMsg);
      }
    }

    var workers = [];
    var n = Math.min(concurrency || 4, pending.length);
    for (var i = 0; i < n; i++) workers.push(worker());
    await Promise.all(workers);
    return { unsupported: false, already: already, done: done, failed: failed, pending: pending.length, lastErrMsg: lastErrMsg };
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

    App.getActiveStubbornWords().forEach(function (w) {
      var k = App.normalizeWord(w.word).toLowerCase();
      addUrl(wordsMap[k]);
    });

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

    var wb = global.WORDBANK;
    if (wb && Array.isArray(wb.decks) && wb.decks.length) {
      var latest = wb.decks[wb.decks.length - 1];
      (latest.words || []).forEach(function (w) {
        var k = App.normalizeWord(w.word).toLowerCase();
        addUrl(wordsMap[k]);
        addUrl(exMap[k]);
      });
    }

    state.preheatCancelled = false;
    await fetchAndCacheAudioBatch(priorityUrls, 2, null, function () {
      return state.preheatCancelled || state.downloading;
    });
    if (!state.downloading) await refreshCacheStats();
  }

  async function startCacheAllAudio() {
    if (state.downloading) return;
    state.lastErrorText = "";
    state.preheatCancelled = true;

    if (!("caches" in global)) {
      state.lastErrorText = global.isSecureContext === false
        ? "当前是局域网 HTTP 地址，浏览器禁用了离线缓存。请改用 HTTPS 网址打开。"
        : "当前浏览器不支持 Cache Storage 离线缓存，请换用 Chrome / Edge 打开。";
      notifyUiUpdate();
      App.showToast("❌ " + state.lastErrorText, 3600);
      return;
    }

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
    notifyUiUpdate(false);

    var res = await fetchAndCacheAudioBatch(
      allUrls,
      4,
      function (finished, pendingTotal, failed, liveCachedCount) {
        state.dlDone = finished;
        state.dlTotal = pendingTotal;
        state.dlFailed = failed;
        if (typeof liveCachedCount === "number") state.cachedCount = liveCachedCount;
        notifyUiUpdate(true);
      },
      function () { return state.cancelRequested; }
    );

    state.downloading = false;
    await refreshCacheStats();

    if (res.unsupported) {
      state.lastErrorText = "浏览器拒绝访问离线缓存空间。";
      notifyUiUpdate();
      App.showToast("❌ 无法写入离线缓存", 3000);
    } else if (state.cancelRequested) {
      App.showToast("已暂停缓存，已完成部分已保留");
    } else if (res.failed > 0) {
      state.lastErrorText = "有 " + res.failed + " 个音频下载失败（" + (res.lastErrMsg || "网络波动") + "），可检查网络后再点一次补齐。";
      notifyUiUpdate();
      App.showToast("⚠️ " + res.failed + " 个失败，再点一次可续传补齐", 3400);
    } else {
      App.showToast("✅ 全部 " + state.totalCount + " 个美音已离线就绪！");
    }
  }

  async function clearAudioCache() {
    if (!("caches" in global)) {
      App.showToast("当前浏览器不支持离线缓存");
      return;
    }
    if (state.downloading) {
      App.showToast("请先暂停下载再清理缓存");
      return;
    }
    var now = Date.now();
    if (now > state.clearConfirmUntil) {
      state.clearConfirmUntil = now + 4500;
      notifyUiUpdate(false);
      App.showToast("⚠️ 再次点击确认清理全部离线美音", 2600);
      return;
    }
    state.clearConfirmUntil = 0;
    await global.caches.delete(AUDIO_CACHE);
    state.lastErrorText = "";
    await refreshCacheStats();
    App.showToast("已清理离线音频缓存（学习记录未受影响）");
  }

  function applyWaitingUpdate(worker) {
    var target = worker || state.waitingWorker || (state.swReg && state.swReg.waiting);
    if (!target || state.applyingUpdate) return false;
    state.applyingUpdate = true;
    notifyUiUpdate(false);
    App.showToast("🎉 正在切换到新版词库…", 2200);

    var reloaded = false;
    function doReload() {
      if (reloaded) return;
      reloaded = true;
      global.location.reload();
    }

    if (global.navigator && global.navigator.serviceWorker) {
      global.navigator.serviceWorker.addEventListener("controllerchange", doReload, { once: true });
    }
    try {
      target.postMessage({ type: "SKIP_WAITING" });
    } catch (e) {
      doReload();
      return true;
    }
    setTimeout(doReload, 3200);
    return true;
  }

  async function triggerAndWaitForWaitingWorker(reg, timeoutMs) {
    if (!reg) return { worker: null, failed: false };
    if (reg.waiting) return { worker: reg.waiting, failed: false };

    return new Promise(function (resolve) {
      var done = false;
      var foundWorker = false;
      var timer = setTimeout(function () {
        if (done) return;
        done = true;
        resolve({ worker: reg.waiting || null, failed: false, timedOut: true });
      }, timeoutMs || 25000);

      function finish(res) {
        if (done) return;
        done = true;
        clearTimeout(timer);
        resolve(res);
      }

      function watchWorker(w) {
        if (!w) return;
        foundWorker = true;
        if (w.state === "installed") {
          finish({ worker: w, failed: false });
          return;
        }
        if (w.state === "redundant") {
          finish({ worker: null, failed: true });
          return;
        }
        w.addEventListener("statechange", function () {
          if (w.state === "installed") finish({ worker: w, failed: false });
          else if (w.state === "redundant") finish({ worker: null, failed: true });
        });
      }

      function onFound() {
        reg.removeEventListener("updatefound", onFound);
        watchWorker(reg.installing);
      }

      if (reg.installing) {
        watchWorker(reg.installing);
      } else {
        reg.addEventListener("updatefound", onFound);
      }

      Promise.resolve()
        .then(function () { return reg.update(); })
        .catch(function () {})
        .then(function () {
          setTimeout(function () {
            if (done) return;
            if (reg.waiting) {
              finish({ worker: reg.waiting, failed: false });
            } else if (!foundWorker && !reg.installing) {
              reg.removeEventListener("updatefound", onFound);
              finish({ worker: null, failed: false, noSwChange: true });
            }
          }, 500);
        });
    });
  }

  async function checkForUpdates() {
    if (state.waitingWorker || (state.swReg && state.swReg.waiting)) {
      applyWaitingUpdate(state.waitingWorker || state.swReg.waiting);
      return;
    }
    if (global.navigator && global.navigator.onLine === false) {
      App.showToast("当前处于离线状态，连网后再检查更新");
      return;
    }
    App.showToast("正在检查词库与版本更新…");
    var remote = await loadBuildMeta(true);
    if (!remote) {
      state.lastCheckedText = "⚠️ 无法连接服务器（若正在访问 GitHub 请确认网络可达）";
      App.showToast("⚠️ 检查更新失败，无法连接服务器", 3000);
      notifyUiUpdate();
      return;
    }

    var curVersion = state.meta && state.meta.version;
    var hasNewVersion = !!(remote.version && (!curVersion || remote.version !== curVersion));

    if (!hasNewVersion) {
      if (state.swReg) {
        try { await state.swReg.update(); } catch (e) {}
      }
      if (state.swReg && state.swReg.waiting) {
        state.waitingWorker = state.swReg.waiting;
        applyWaitingUpdate(state.waitingWorker);
        return;
      }
      state.lastCheckedText = "已是最新版本" + (curVersion ? " [" + curVersion + "]" : "");
      App.showToast("✅ 已是最新词库");
      notifyUiUpdate();
      return;
    }

    state.lastCheckedText = "发现新版本 [" + remote.version + "]（词库 " + (remote.wordbankUpdatedAt || "") + "），正在安全下载…";
    notifyUiUpdate();
    App.showToast("⬇️ 发现新版词库，正在校验下载…", 2600);

    if (state.swReg) {
      var res = await triggerAndWaitForWaitingWorker(state.swReg, 25000);
      if (res.worker) {
        state.meta = remote;
        state.waitingWorker = res.worker;
        state.lastCheckedText = "新版本 [" + remote.version + "] 已校验完成，正在应用…";
        applyWaitingUpdate(res.worker);
        return;
      }
      if (res.failed || res.timedOut) {
        state.lastCheckedText = "⚠️ 新版 [" + remote.version + "] 下载未完整，已保留旧版缓存防卡死，请网络稳定后重试";
        App.showToast("⚠️ 新版下载未完整，已安全保留旧版", 3400);
        notifyUiUpdate();
        return;
      }
      if (res.noSwChange) {
        state.lastCheckedText = "云端缓存尚在同步新版 [" + remote.version + "]，请 1 分钟后再点检查更新";
        App.showToast("⏳ 云端正在同步新版，稍后再点一次", 3000);
        notifyUiUpdate();
        return;
      }
    }

    state.meta = remote;
    global.location.reload();
  }

  function isStandaloneMode() {
    try {
      return !!(
        (global.matchMedia && global.matchMedia("(display-mode: standalone)").matches) ||
        (global.navigator && global.navigator.standalone)
      );
    } catch (e) {
      return false;
    }
  }

  function promptInstallApp() {
    if (isStandaloneMode()) {
      App.showToast("✅ 你已经通过桌面 App 模式打开啦！");
      return;
    }
    var promptEv = state.deferredPrompt || global.__deferredInstallPrompt;
    if (promptEv) {
      promptEv.prompt();
      promptEv.userChoice.then(function () {
        state.deferredPrompt = null;
        global.__deferredInstallPrompt = null;
        notifyUiUpdate();
      });
      return;
    }

    var ua = (global.navigator && global.navigator.userAgent) || "";
    var isOemBrowser = /HeyTapBrowser|OPPO|VivoBrowser|MiuiBrowser|HuaweiBrowser|MQQBrowser|MicroMessenger|Quark|UCBrowser/i.test(ua);
    var isHttp = global.location.protocol === "http:" && global.location.hostname !== "localhost" && global.location.hostname !== "127.0.0.1";

    var reasonHtml = isHttp
      ? '<div class="banner banner-warn">当前是局域网 <code>http://</code> 地址，安卓禁止安装 PWA。请改用正式 HTTPS 网址：<br/><code>https://zihewang94-ux.github.io/cet4-mobile/</code></div>'
      : isOemBrowser
        ? '<div class="banner banner-warn">检测到你正在使用<strong>手机自带/第三方浏览器</strong>，它不支持一键弹出 PWA 安装窗：</div>'
        : '<div class="detail-block"><strong>浏览器暂未弹出系统安装窗时，可手动安装：</strong></div>';

    App.openSheet({
      titleHtml: "<span>📲 安装到手机桌面</span>",
      bodyHtml:
        reasonHtml +
        '<div class="detail-block">' +
          "<strong>方式一（最推荐 · 独立全屏 App + 完整离线）：</strong>" +
          "<div>1. 用手机 <strong>Chrome</strong> 或 <strong>Edge</strong> 打开：<br/><code>https://zihewang94-ux.github.io/cet4-mobile/</code></div>" +
          "<div>2. 点浏览器右上角 <strong>⋮</strong> → 选择 <strong>「添加到主屏幕」 / 「安装应用」</strong>。</div>" +
        "</div>" +
        '<div class="detail-block">' +
          "<strong>方式二（继续用当前手机自带浏览器）：</strong>" +
          "<div>点浏览器底部菜单 <strong>≡</strong>（或右上角菜单）→ 找 <strong>「添加书签 / 添加到桌面 / 发送到桌面」</strong>，即可在桌面放一个快捷图标。</div>" +
        "</div>"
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
    var hasCaches = "caches" in global;
    var hasSw = "serviceWorker" in global.navigator;
    var swReady = !!(state.swReg && (state.swReg.active || (global.navigator.serviceWorker && global.navigator.serviceWorker.controller)));
    var standalone = isStandaloneMode();
    var isFullyCached = state.totalCount > 0 && state.cachedCount >= state.totalCount;
    var hasPrompt = !!(state.deferredPrompt || global.__deferredInstallPrompt);

    var dlProgressHtml = state.downloading
      ? '<div style="display:flex;flex-direction:column;gap:6px;">' +
          '<div class="progress-track"><div class="progress-fill" id="offDlBar" style="width:' + (state.dlTotal > 0 ? Math.round((state.dlDone / state.dlTotal) * 100) : 100) + '%;"></div></div>' +
          '<div style="display:flex;justify-content:space-between;align-items:center;font-size:0.78rem;color:var(--text-secondary);">' +
            '<span id="offDlText">正在下载 ' + state.dlDone + " / " + state.dlTotal + (state.dlFailed ? "（失败 " + state.dlFailed + "）" : "") + "</span>" +
            '<button type="button" class="btn btn-sm btn-danger-ghost" id="offCancelDlBtn" style="min-height:28px;padding:2px 8px;">暂停</button>' +
          "</div>" +
        "</div>"
      : "";

    var confirmClearing = Date.now() < state.clearConfirmUntil;

    var envStatusHtml =
      '<div style="display:flex;gap:6px;flex-wrap:wrap;font-size:0.72rem;">' +
        '<span class="badge ' + (global.isSecureContext ? "badge-success" : "badge-warn") + '">HTTPS ' + (global.isSecureContext ? "✓" : "✕") + "</span>" +
        '<span class="badge ' + (hasCaches ? "badge-success" : "badge-danger") + '">缓存空间 ' + (hasCaches ? "✓" : "✕") + "</span>" +
        '<span class="badge ' + (swReady ? "badge-success" : hasSw ? "badge-warn" : "badge-danger") + '">离线引擎 ' + (swReady ? "就绪" : hasSw ? "加载中" : "不支持") + "</span>" +
        (standalone ? '<span class="badge badge-success">桌面App模式</span>' : "") +
      "</div>";

    var hasWaitingUpdate = !!(state.waitingWorker || (state.swReg && state.swReg.waiting));
    var updateReadyHtml = hasWaitingUpdate
      ? '<button type="button" class="btn btn-primary btn-block" id="offApplyUpdateBtn"' + (state.applyingUpdate ? " disabled" : "") + ">" +
          (state.applyingUpdate ? "⏳ 正在切换到新版…" : "🚀 新版词库已就绪，点击立即刷新应用") +
        "</button>"
      : "";

    return (
      '<div class="card" style="display:flex;flex-direction:column;gap:10px;">' +
        '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">' +
          "<strong>📥 离线美音与 PWA 中心</strong>" +
          '<span class="badge">' + (online ? "🟢 在线" : "🟠 离线模式") + " · v" + App.escapeHtml(version) + "</span>" +
        "</div>" +
        envStatusHtml +
        updateReadyHtml +
        (!hasCaches
          ? '<div class="banner banner-warn">当前环境不支持离线缓存（若在局域网 http:// 下，请改用 HTTPS 地址：<code>https://zihewang94-ux.github.io/cet4-mobile/</code>）。</div>'
          : "") +
        (state.lastErrorText ? '<div class="banner banner-warn">' + App.escapeHtml(state.lastErrorText) + "</div>" : "") +
        '<div class="detail-block">' +
          '<div style="display:flex;justify-content:space-between;font-size:0.84rem;font-weight:600;">' +
            "<span>本地离线美音</span>" +
            '<span id="offCachedSummary">' + state.cachedCount + " / " + state.totalCount + "（约 " + estCachedMb + " / " + totalMb + " MB）</span>" +
          "</div>" +
          '<div class="progress-track"><div class="progress-fill" id="offTotalBar" style="width:' + pct + '%;"></div></div>' +
          dlProgressHtml +
        "</div>" +
        (state.lastCheckedText ? '<div style="font-size:0.78rem;color:var(--accent-text);">' + App.escapeHtml(state.lastCheckedText) + "</div>" : "") +
        '<button type="button" class="btn btn-primary btn-block" id="offCacheAllBtn"' + (state.downloading ? " disabled" : "") + ">" +
          (isFullyCached ? "✅ 全部美音已离线就绪（点此复检增量）" : "📥 一键缓存全部美音（支持断网）") +
        "</button>" +
        '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">' +
          '<button type="button" class="btn btn-sm" id="offCheckUpdateBtn">🔄 检查词库更新</button>' +
          '<button type="button" class="btn btn-sm ' + (hasPrompt ? "btn-primary" : "btn-soft") + '" id="offInstallBtn">' +
            (standalone ? "✅ 已装到桌面" : hasPrompt ? "📲 一键安装到桌面" : "📲 安装指引") +
          "</button>" +
        "</div>" +
        '<button type="button" class="btn btn-sm btn-danger-ghost" id="offClearAudioBtn">' + (confirmClearing ? "⚠️ 确认清理全部离线美音？" : "🧹 清理离线音频缓存") + "</button>" +
      "</div>"
    );
  }

  function bindOfflineCardEvents(container) {
    if (!container) return;
    var applyBtn = container.querySelector("#offApplyUpdateBtn");
    if (applyBtn) {
      applyBtn.addEventListener("click", function () {
        applyWaitingUpdate(state.waitingWorker || (state.swReg && state.swReg.waiting));
      });
    }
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
      global.__deferredInstallPrompt = e;
      notifyUiUpdate();
    });
    global.addEventListener("online", function () { notifyUiUpdate(false); });
    global.addEventListener("offline", function () { notifyUiUpdate(false); });

    await loadBuildMeta(false);
    await refreshCacheStats();

    if ("serviceWorker" in global.navigator) {
      try {
        var reg = await global.navigator.serviceWorker.register("./sw.js", {
          scope: "./",
          updateViaCache: "none"
        });
        state.swReg = reg;
        state.lastBgCheckAt = Date.now();
        if (reg.waiting) state.waitingWorker = reg.waiting;
        if (reg.installing) {
          reg.installing.addEventListener("statechange", function () {
            if (reg.waiting) {
              state.waitingWorker = reg.waiting;
              notifyUiUpdate();
            } else if (reg.active) {
              notifyUiUpdate();
            }
          });
        }
        reg.addEventListener("updatefound", function () {
          var nw = reg.installing;
          if (!nw) return;
          nw.addEventListener("statechange", function () {
            if (nw.state === "installed" && global.navigator.serviceWorker.controller) {
              state.waitingWorker = nw;
              state.lastCheckedText = "新版词库已在后台校验就绪，点上方按钮立即应用（或下次重开自动生效）";
              notifyUiUpdate();
              App.showToast("✨ 新版词库已就绪，重开或到进度页一键刷新", 3200);
            } else if (nw.state === "activated") {
              notifyUiUpdate();
            }
          });
        });

        // Gently check for SW updates when returning to foreground (throttled to 30 min, non-blocking)
        document.addEventListener("visibilitychange", function () {
          if (document.visibilityState !== "visible") return;
          if (global.navigator && global.navigator.onLine === false) return;
          var now = Date.now();
          if (now - state.lastBgCheckAt < 30 * 60 * 1000) return;
          state.lastBgCheckAt = now;
          reg.update().catch(function () {});
        });

        notifyUiUpdate();
      } catch (e) {}
    }

    setTimeout(function () {
      runTieredSmartPreheat();
    }, 3000);
  }

  App.Offline = {
    init: init,
    refreshCacheStats: refreshCacheStats,
    renderOfflineCardHtml: renderOfflineCardHtml,
    bindOfflineCardEvents: bindOfflineCardEvents
  };
})(typeof window !== "undefined" ? window : globalThis);
