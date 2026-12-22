/* ============================================================================
 * app.js —— 手机端应用入口：音频触控解锁、4 Tab 路由、网络状态同步
 * ============================================================================ */
(function (global) {
  "use strict";

  var App = global.MobileApp;

  var TAB_TITLES = {
    review: "📅 今日复习",
    dictation: "🎧 听写自测",
    readings: "📖 课文精读",
    dashboard: "📊 进度看板"
  };

  var currentTab = "dictation";
  var audioUnlocked = false;

  function unlockMobileAudio() {
    if (audioUnlocked) return;
    audioUnlocked = true;
    try {
      var AC = global.AudioContext || global.webkitAudioContext;
      if (AC) {
        var ctx = new AC();
        if (ctx.state === "suspended") ctx.resume().catch(function () {});
        var osc = ctx.createOscillator();
        var gain = ctx.createGain();
        gain.gain.value = 0.0001;
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(0);
        osc.stop(ctx.currentTime + 0.02);
      }
    } catch (e) {}
  }

  function updateNetworkPill() {
    var pill = document.getElementById("netStatusPill");
    if (!pill) return;
    var online = !global.navigator || global.navigator.onLine !== false;
    pill.textContent = online ? "🟢 在线" : "🟠 离线";
  }

  function updateHeaderChrome(tab) {
    var titleEl = document.getElementById("topTitle");
    var cyclePill = document.getElementById("topCyclePill");
    if (titleEl) titleEl.textContent = TAB_TITLES[tab] || "四级备考";
    if (cyclePill && global.STUDY_STATUS && global.STUDY_STATUS.card) {
      var c = global.STUDY_STATUS.card;
      cyclePill.textContent = (c.cycle || "Cycle") + " · " + (c.done || 0) + "/" + (c.target || 5);
    }
  }

  function switchTab(tabName, params) {
    if (!TAB_TITLES[tabName]) tabName = "review";
    var prev = currentTab;
    if (prev !== tabName && App.modules[prev] && typeof App.modules[prev].onLeave === "function") {
      App.modules[prev].onLeave();
    }

    currentTab = tabName;
    var mp = App.loadMobilePrefs();
    mp.lastTab = tabName;
    App.saveMobilePrefs(mp);

    document.querySelectorAll(".tab-panel").forEach(function (panel) {
      if (panel.id === "tab-" + tabName) {
        panel.classList.remove("hidden");
        panel.classList.add("active");
      } else {
        panel.classList.add("hidden");
        panel.classList.remove("active");
      }
    });

    document.querySelectorAll(".nav-btn").forEach(function (btn) {
      if (btn.getAttribute("data-tab") === tabName) btn.classList.add("active");
      else btn.classList.remove("active");
    });

    var vp = document.getElementById("tabViewport");
    if (vp) vp.scrollTop = 0;

    updateHeaderChrome(tabName);

    if (tabName !== "dictation") {
      var sBtn = document.getElementById("searchOpenBtn");
      if (sBtn) sBtn.classList.remove("hidden");
    }

    var mod = App.modules[tabName];
    if (mod && typeof mod.onEnter === "function") {
      mod.onEnter(params || {});
    } else if (mod && typeof mod.render === "function") {
      mod.render();
    }
  }

  App.getCurrentTab = function () { return currentTab; };
  App.switchTab = switchTab;

  function boot() {
    App.applyTheme(App.loadDictStore().prefs.theme);
    App.initSheetGestures();
    App.updateReportBadge();
    updateNetworkPill();

    // First-touch audio unlock for Android Chrome autoplay policies
    var unlockEvents = ["pointerdown", "touchstart"];
    unlockEvents.forEach(function (ev) {
      document.addEventListener(ev, unlockMobileAudio, { once: true, passive: true });
    });

    global.addEventListener("online", updateNetworkPill);
    global.addEventListener("offline", updateNetworkPill);

    var themeBtn = document.getElementById("themeToggleBtn");
    if (themeBtn) themeBtn.addEventListener("click", App.toggleTheme);

    var netPill = document.getElementById("netStatusPill");
    if (netPill) {
      netPill.addEventListener("click", function () {
        switchTab("dashboard");
      });
    }

    var exitBtn = document.getElementById("exitImmersiveBtn");
    if (exitBtn) {
      exitBtn.addEventListener("click", function () {
        if (App.modules.dictation && typeof App.modules.dictation.exitImmersive === "function") {
          App.modules.dictation.exitImmersive();
        }
      });
    }

    document.querySelectorAll(".nav-btn[data-tab]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        switchTab(btn.getAttribute("data-tab"));
      });
    });

    if (App.modules.review && typeof App.modules.review.init === "function") {
      App.modules.review.init();
    }
    if (App.Search && typeof App.Search.init === "function") {
      App.Search.init();
    }

    // Always open on Tab 1 (dictation) with Preview mode first
    switchTab("dictation");
    global.__APP_BOOTED__ = true;

    if (App.Offline && typeof App.Offline.init === "function") {
      App.Offline.init();
    }
  }

  function safeBoot() {
    try {
      boot();
    } catch (err) {
      if (typeof global.__showBootRecovery === "function") {
        global.__showBootRecovery(err && err.message ? err.message : String(err));
      }
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", safeBoot);
  } else {
    safeBoot();
  }
})(typeof window !== "undefined" ? window : globalThis);
