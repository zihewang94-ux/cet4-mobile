/* ============================================================================
 * dashboard.js —— Tab 4「📊 进度看板 & 离线中心」
 * 包含：
 *   1. 当前状态卡 + 4 宫格仪表盘 + 16 Cycle 里程碑 + 顽固词攻坚榜 + 艾宾浩斯表
 *   2. 📜 历史报告箱（单条复制 / 多选合并复制 / 清理）
 *   3. 📥 离线美音与 PWA 中心（由 App.Offline 注入）
 *   4. ⚙️ 偏好设置与 JSON 本地备份导出/导入
 * ============================================================================ */
(function (global) {
  "use strict";

  var App = global.MobileApp;

  var state = {
    selectedReportIds: {},
    clearReportConfirmUntil: 0
  };

  function fmtEbbBadge(raw) {
    var s = String(raw || "");
    if (s.indexOf("✅") !== -1) return "✅";
    if (s.indexOf("↩") !== -1) return "↩";
    return s || "—";
  }

  function renderStatusSection() {
    var st = global.STUDY_STATUS;
    if (!st || !st.card) {
      return '<div class="card">未检测到 <code>status.js</code>。</div>';
    }
    var card = st.card;
    var dash = st.dashboard || {};
    var cycles = Array.isArray(st.cycles) ? st.cycles : [];
    var ebb = (st.ebbinghaus && Array.isArray(st.ebbinghaus.decks)) ? st.ebbinghaus.decks : [];
    var stubbornList = App.getActiveStubbornWords();
    var pct = Math.round(((card.done || 0) / Math.max(1, card.target || 5)) * 100);

    var cycleCells = cycles
      .map(function (c) {
        var cls = c.state === "已完结" ? "done" : c.state === "进行中" ? "active" : "";
        return (
          '<div class="cyc-cell ' + cls + '">' +
            "<div>" + App.escapeHtml(c.id.replace("Cycle ", "C")) + "</div>" +
            '<div style="font-size:0.68rem;opacity:0.85;">' + App.escapeHtml(c.lessons) + "</div>" +
            '<div style="font-size:0.68rem;">' + (c.done || 0) + "/" + (c.target || 5) + "</div>" +
          "</div>"
        );
      })
      .join("");

    var stubRows = stubbornList.length === 0
      ? '<div style="font-size:0.84rem;color:var(--text-muted);padding:8px 0;">目前暂无在库顽固错词！🎉</div>'
      : stubbornList
          .map(function (w, i) {
            var stMeta = w._stubborn || { streak: 0, wrongHistory: [] };
            var barPct = Math.round(((stMeta.streak || 0) / 3) * 100);
            return (
              '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 0;border-bottom:1px solid var(--border);cursor:pointer;" data-dash-stub="' + i + '">' +
                '<div style="min-width:0;flex:1;">' +
                  '<div style="font-weight:700;font-family:var(--font-serif);">' + App.escapeHtml(w.word) + "</div>" +
                  '<div style="font-size:0.76rem;color:var(--text-secondary);">' + App.escapeHtml(w.meaning || "") +
                    (stMeta.wrongHistory && stMeta.wrongHistory.length ? ' · 误拼: <code>' + App.escapeHtml(stMeta.wrongHistory.slice(-2).join("/")) + "</code>" : "") +
                  "</div>" +
                  '<div class="progress-track" style="margin-top:4px;height:4px;"><div class="progress-fill" style="width:' + barPct + '%;"></div></div>' +
                "</div>" +
                '<span class="badge ' + (stMeta.streak >= 2 ? "badge-success" : "badge-warn") + '">' + (stMeta.streak || 0) + "/3</span>" +
              "</div>"
            );
          })
          .join("");

    var ebbRows = ebb
      .slice()
      .reverse()
      .map(function (d) {
        var nd = d.nodes || {};
        return (
          '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;padding:7px 0;border-bottom:1px solid var(--border);font-size:0.78rem;">' +
            '<div><strong>' + App.escapeHtml(d.deck) + '</strong> <span style="color:var(--text-muted);">(#' + d.learnedOnDay + ")</span></div>" +
            '<div style="display:flex;gap:4px;flex-wrap:wrap;justify-content:flex-end;">' +
              '<span class="badge">+1: ' + App.escapeHtml(fmtEbbBadge(nd.p1)) + "</span>" +
              '<span class="badge">+2: ' + App.escapeHtml(fmtEbbBadge(nd.p2)) + "</span>" +
              '<span class="badge">+4: ' + App.escapeHtml(fmtEbbBadge(nd.p4)) + "</span>" +
            "</div>" +
          "</div>"
        );
      })
      .join("");

    return (
      '<div class="card hero-gradient-card" style="display:flex;flex-direction:column;gap:11px;">' +
        '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">' +
          "<div>" +
            '<div style="font-weight:800;font-size:1.05rem;">' + App.escapeHtml(card.cycle + "（" + card.lessons + "）") + "</div>" +
            '<div style="font-size:0.78rem;color:var(--text-muted);">学习日 #' + card.studyDayIndex + " · 复习状态：" + App.escapeHtml(card.reviewState) + "</div>" +
          "</div>" +
          '<span class="badge badge-accent">' + (card.done || 0) + " / " + (card.target || 5) + " 课</span>" +
        "</div>" +
        '<div class="progress-track"><div class="progress-fill" style="width:' + pct + '%;"></div></div>' +
        '<div class="detail-block" style="font-size:0.82rem;">' +
          "<div><strong>下一待学：</strong>" + App.escapeHtml(card.nextLesson || "") + "</div>" +
          "<div><strong>对应词包：</strong>" + App.escapeHtml(card.nextDeck || "") + "</div>" +
          '<div style="color:var(--text-muted);">' + App.escapeHtml(card.valve || "") + "</div>" +
        "</div>" +
        '<div class="kpi-grid">' +
          '<div class="kpi-box"><div class="kpi-val">' + (dash.lessonsDone || 0) + " / " + (dash.lessonsTotal || 81) + '</div><div class="kpi-lbl">新二课程进度</div></div>' +
          '<div class="kpi-box"><div class="kpi-val">' + (dash.wordsDone || 0) + " / " + (dash.wordsTotal || 1670) + '</div><div class="kpi-lbl">累计核心硬词</div></div>' +
          '<div class="kpi-box"><div class="kpi-val">' + (dash.cyclesDone || 0) + " / " + (dash.cyclesTotal || 16) + '</div><div class="kpi-lbl">已完结 Cycle</div></div>' +
          '<div class="kpi-box"><div class="kpi-val">' + stubbornList.length + " / " + (dash.stubbornOut || 0) + '</div><div class="kpi-lbl">在库 / 已毕业顽固词</div></div>' +
        "</div>" +
        '<details><summary style="font-weight:700;color:var(--accent-text);cursor:pointer;">🗓️ 16 Cycle 里程碑总览</summary>' +
          '<div class="cycle-grid-4" style="margin-top:8px;">' + cycleCells + "</div>" +
        "</details>" +
        '<details><summary style="font-weight:700;color:var(--danger);cursor:pointer;">🔥 在库顽固错词攻坚榜（' + stubbornList.length + " 词）</summary>" +
          '<div style="margin-top:8px;display:flex;flex-direction:column;gap:6px;">' +
            '<button type="button" class="btn btn-warn btn-sm" id="dashGoStubbornBtn">🎧 一键开练顽固词</button>' +
            stubRows +
          "</div>" +
        "</details>" +
        '<details><summary style="font-weight:700;color:var(--accent-text);cursor:pointer;">📅 艾宾浩斯 +1/+2/+4 复习记录（' + ebb.length + " 包）</summary>" +
          '<div style="margin-top:6px;">' + ebbRows + "</div>" +
        "</details>" +
      "</div>"
    );
  }

  function renderReportBoxSection() {
    var list = App.getReportBox();
    var selectedCount = list.filter(function (r) { return !!state.selectedReportIds[r.id]; }).length;

    var kindLabels = {
      dictation_full: "完整词包",
      dictation_partial: "分组/回炉",
      stubborn: "顽固专练",
      cycle_r1: "周期汇总",
      light_review: "轻复习"
    };

    var itemsHtml = list.length === 0
      ? '<div style="font-size:0.84rem;color:var(--text-muted);padding:10px 0;">暂无本地报告。每次在手机完成听写或轻复习打卡都会自动保存在这里，断网也不丢！</div>'
      : list
          .map(function (r) {
            var checked = !!state.selectedReportIds[r.id];
            return (
              '<div class="report-item">' +
                '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">' +
                  '<label style="display:flex;align-items:center;gap:8px;min-width:0;cursor:pointer;flex:1;">' +
                    '<input type="checkbox" data-rpt-chk="' + App.escapeHtml(r.id) + '"' + (checked ? " checked" : "") + ' style="width:18px;height:18px;accent-color:var(--accent);" />' +
                    '<span style="font-weight:700;font-size:0.88rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + App.escapeHtml(r.title) + "</span>" +
                  "</label>" +
                  '<span class="badge ' + (r.copied ? "badge-success" : "badge-warn") + '">' + (r.copied ? "已复制" : "待回传") + "</span>" +
                "</div>" +
                '<div style="font-size:0.78rem;color:var(--text-secondary);">' +
                  '<span class="badge" style="margin-right:4px;">' + App.escapeHtml(kindLabels[r.kind] || "报告") + "</span>" +
                  App.escapeHtml(r.date + " · " + (r.summary || "")) +
                "</div>" +
                '<div style="font-family:var(--font-mono);font-size:0.74rem;color:var(--text-muted);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;">' +
                  App.escapeHtml(r.text) +
                "</div>" +
                '<div style="display:flex;gap:6px;justify-content:flex-end;">' +
                  '<button type="button" class="btn btn-sm btn-danger-ghost" data-rpt-del="' + App.escapeHtml(r.id) + '">删除</button>' +
                  '<button type="button" class="btn btn-sm btn-soft" data-rpt-copy="' + App.escapeHtml(r.id) + '">📋 复制此条</button>' +
                "</div>" +
              "</div>"
            );
          })
          .join("");

    var confirmClearRpt = Date.now() < state.clearReportConfirmUntil;
    return (
      '<div class="card" style="display:flex;flex-direction:column;gap:10px;">' +
        '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">' +
          "<strong>📜 历史报告箱（" + list.length + " / 30）</strong>" +
          (list.length > 0 ? '<button type="button" class="btn btn-sm btn-danger-ghost" id="rptClearAllBtn">' + (confirmClearRpt ? "⚠️ 确认清空？" : "清空") + "</button>" : "") +
        "</div>" +
        (list.length > 0
          ? '<div style="display:flex;gap:8px;flex-wrap:wrap;">' +
              '<button type="button" class="btn btn-primary btn-sm" style="flex:1;" id="rptMergeCopyBtn"' + (selectedCount === 0 ? " disabled" : "") + ">📋 合并复制已选 (" + selectedCount + ")</button>" +
              '<button type="button" class="btn btn-sm" id="rptSelectUncopiedBtn">全选待回传</button>' +
            "</div>"
          : "") +
        itemsHtml +
      "</div>"
    );
  }

  function renderPrefsAndBackupSection() {
    var ds = App.loadDictStore();
    var mp = App.loadMobilePrefs();
    return (
      '<div class="card" style="display:flex;flex-direction:column;gap:10px;">' +
        "<strong>⚙️ 手机端偏好与记录备份</strong>" +
        '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">' +
          '<button type="button" class="btn btn-sm" id="dashThemeBtn">' + (ds.prefs.theme === "dark" ? "☀️ 切暖纸浅色" : "🌙 切护眼暗色") + "</button>" +
          '<button type="button" class="btn btn-sm" id="dashKbBtn">⌨️ ' + (mp.keyboardMode === "builtin" ? "内置无剧透键盘" : "手机系统键盘") + "</button>" +
          '<button type="button" class="btn btn-sm" id="dashHapticBtn">📳 触感震动：' + (mp.haptics ? "开" : "关") + "</button>" +
          '<button type="button" class="btn btn-sm" id="dashExportBtn">⬇️ 导出 JSON 备份</button>' +
        "</div>" +
        '<button type="button" class="btn btn-sm btn-block" id="dashImportBtn">⬆️ 从 JSON 备份文件恢复记录</button>' +
        '<input type="file" id="dashImportFile" accept=".json,application/json" class="hidden" />' +
      "</div>"
    );
  }

  function render() {
    var root = document.getElementById("tab-dashboard");
    if (!root) return;

    var offlineHtml = App.Offline ? App.Offline.renderOfflineCardHtml() : "";
    root.innerHTML =
      renderStatusSection() +
      renderReportBoxSection() +
      '<div id="offlineCardSlot">' + offlineHtml + "</div>" +
      renderPrefsAndBackupSection();

    bindEvents(root);
    if (App.Offline) {
      App.Offline.bindOfflineCardEvents(root.querySelector("#offlineCardSlot"));
      App.Offline.refreshCacheStats();
    }
  }

  function bindEvents(root) {
    var stubBtn = root.querySelector("#dashGoStubbornBtn");
    if (stubBtn) {
      stubBtn.addEventListener("click", function () {
        App.switchTab("dictation", { scopeId: "stubborn", mode: "dictation" });
      });
    }

    var stubList = App.getActiveStubbornWords();
    root.querySelectorAll("[data-dash-stub]").forEach(function (row) {
      row.addEventListener("click", function () {
        var i = Number(row.getAttribute("data-dash-stub"));
        if (stubList[i]) {
          App.openWordDetailSheet(stubList, { index: i, sourceLabel: "🔥 顽固错词本", showFuzzy: false });
        }
      });
    });

    // Report Box
    root.querySelectorAll("[data-rpt-chk]").forEach(function (chk) {
      chk.addEventListener("change", function () {
        var id = chk.getAttribute("data-rpt-chk");
        if (chk.checked) state.selectedReportIds[id] = true;
        else delete state.selectedReportIds[id];
        render();
      });
    });

    root.querySelectorAll("[data-rpt-copy]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var id = btn.getAttribute("data-rpt-copy");
        var rec = App.getReportBox().find(function (x) { return x.id === id; });
        if (!rec) return;
        App.copyTextWithFallback(
          rec.text,
          function () {
            App.markReportsCopied([id]);
            App.showToast("📋 已复制该条报告");
            render();
          },
          function () { App.showToast("复制失败，请长按文本复制"); }
        );
      });
    });

    root.querySelectorAll("[data-rpt-del]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var id = btn.getAttribute("data-rpt-del");
        delete state.selectedReportIds[id];
        App.deleteReportFromBox(id);
        render();
      });
    });

    var clearBtn = root.querySelector("#rptClearAllBtn");
    if (clearBtn) {
      clearBtn.addEventListener("click", function () {
        var now = Date.now();
        if (now > state.clearReportConfirmUntil) {
          state.clearReportConfirmUntil = now + 4500;
          render();
          App.showToast("⚠️ 再次点击确认清空全部历史报告", 2500);
          return;
        }
        state.clearReportConfirmUntil = 0;
        state.selectedReportIds = {};
        App.clearReportBox();
        render();
        App.showToast("已清空历史报告箱");
      });
    }

    var selUncopied = root.querySelector("#rptSelectUncopiedBtn");
    if (selUncopied) {
      selUncopied.addEventListener("click", function () {
        state.selectedReportIds = {};
        App.getReportBox().forEach(function (r) {
          if (!r.copied) state.selectedReportIds[r.id] = true;
        });
        render();
      });
    }

    var mergeBtn = root.querySelector("#rptMergeCopyBtn");
    if (mergeBtn) {
      mergeBtn.addEventListener("click", function () {
        var list = App.getReportBox().filter(function (r) { return !!state.selectedReportIds[r.id]; });
        if (!list.length) return;
        var merged = list.map(function (r) { return r.text; }).join("\n\n");
        var ids = list.map(function (r) { return r.id; });
        App.copyTextWithFallback(
          merged,
          function () {
            App.markReportsCopied(ids);
            state.selectedReportIds = {};
            App.showToast("📋 已合并复制 " + list.length + " 条报告！");
            render();
          },
          function () { App.showToast("复制失败"); }
        );
      });
    }

    // Preferences & JSON Backup
    root.querySelector("#dashThemeBtn").addEventListener("click", function () {
      App.toggleTheme();
      render();
    });
    root.querySelector("#dashKbBtn").addEventListener("click", function () {
      var mp = App.loadMobilePrefs();
      mp.keyboardMode = mp.keyboardMode === "builtin" ? "system" : "builtin";
      App.saveMobilePrefs(mp);
      render();
    });
    root.querySelector("#dashHapticBtn").addEventListener("click", function () {
      var mp = App.loadMobilePrefs();
      mp.haptics = !mp.haptics;
      App.saveMobilePrefs(mp);
      render();
    });
    root.querySelector("#dashExportBtn").addEventListener("click", function () {
      var payload = {
        exportedAt: new Date().toISOString(),
        dictStore: App.loadDictStore(),
        reviewPrefs: App.loadReviewPrefs(),
        mobilePrefs: App.loadMobilePrefs(),
        reportBox: App.getReportBox()
      };
      var blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
      var url = URL.createObjectURL(blob);
      var a = document.createElement("a");
      a.href = url;
      a.download = "cet4-mobile-backup-" + App.todayStr() + ".json";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      App.showToast("⬇️ 已导出本地记录备份");
    });

    var fileInp = root.querySelector("#dashImportFile");
    root.querySelector("#dashImportBtn").addEventListener("click", function () {
      if (fileInp) fileInp.click();
    });
    if (fileInp) {
      fileInp.addEventListener("change", function () {
        var f = fileInp.files && fileInp.files[0];
        if (!f) return;
        var reader = new FileReader();
        reader.onload = function () {
          try {
            var data = JSON.parse(String(reader.result || "{}"));
            if (data.dictStore) App.saveDictStore(data.dictStore);
            if (data.reviewPrefs) App.saveReviewPrefs(data.reviewPrefs);
            if (data.mobilePrefs) App.saveMobilePrefs(data.mobilePrefs);
            if (Array.isArray(data.reportBox)) {
              global.localStorage.setItem(App.KEYS.REPORT_BOX, JSON.stringify(data.reportBox.slice(0, 30)));
              App.updateReportBadge();
            }
            App.applyTheme(App.loadDictStore().prefs.theme);
            App.showToast("✅ 已成功恢复全部学习记录");
            render();
          } catch (e) {
            App.showToast("❌ 备份文件格式无效");
          }
        };
        reader.readAsText(f, "utf-8");
      });
    }
  }

  function onEnter() {
    render();
  }

  App.modules.dashboard = {
    onEnter: onEnter,
    render: render
  };
})(typeof window !== "undefined" ? window : globalThis);
