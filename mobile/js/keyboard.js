/* ============================================================================
 * keyboard.js —— 内置无剧透极简英文键盘组件
 * 特性：
 *   1. pointerdown 零延迟输入，彻底屏蔽安卓输入法联想词剧透与自动纠错
 *   2. 退格键支持长按 380ms 后每 65ms 连续删除
 *   3. 自适应右下主按钮（确认 / 再试 / 下一词 / 看报告）与符号微键（- / '）
 *   4. 支持一键切换手机系统键盘 + visualViewport 避让滚动
 * ============================================================================ */
(function (global) {
  "use strict";

  var App = global.MobileApp;

  var ROWS = [
    ["q", "w", "e", "r", "t", "y", "u", "i", "o", "p"],
    ["a", "s", "d", "f", "g", "h", "j", "k", "l"],
    [
      { action: "replay", label: "🔊重听", cls: "kb-fn kb-wide" },
      "z", "x", "c", "v", "b", "n", "m",
      { action: "backspace", label: "⌫", cls: "kb-fn kb-wide" }
    ]
  ];

  var containerEl = null;
  var callbacks = {};
  var curState = {
    wordState: "typing",
    hasText: false,
    targetWord: "",
    hintStage: 0,
    isLastWord: false
  };

  var bsTimeout = null;
  var bsInterval = null;
  var activePressedBtn = null;
  var viewportBound = false;
  var globalReleaseBound = false;
  var lastRenderedSig = "";

  function stopBackspaceRepeat() {
    if (bsTimeout) { clearTimeout(bsTimeout); bsTimeout = null; }
    if (bsInterval) { clearInterval(bsInterval); bsInterval = null; }
  }

  function releaseActiveKey() {
    if (activePressedBtn) {
      activePressedBtn.classList.remove("is-pressed");
      activePressedBtn = null;
    }
    stopBackspaceRepeat();
  }

  function getRenderSignature() {
    var target = String(curState.targetWord || "");
    return [
      curState.wordState,
      curState.hasText ? "1" : "0",
      curState.hintStage >= 2 ? "2" : "0",
      curState.isLastWord ? "1" : "0",
      target.indexOf("-") !== -1 ? "1" : "0",
      target.indexOf("'") !== -1 ? "1" : "0"
    ].join("|");
  }

  function buildBottomRow() {
    var target = String(curState.targetWord || "");
    var isChecked = curState.wordState !== "typing";
    var submitLabel = "✓ 确认";
    if (curState.wordState === "checked_correct") {
      submitLabel = curState.isLastWord ? "看报告 →" : "下一词 →";
    } else if (curState.wordState === "checked_wrong") {
      if (curState.hasText) submitLabel = "✓ 再试";
      else submitLabel = curState.isLastWord ? "看报告 →" : "下一词 →";
    }

    var row = [
      { action: "hint", label: "💡提示", cls: "kb-fn", disabled: isChecked || curState.hintStage >= 2 },
      { action: "switch_sys", label: "⌨️系统", cls: "kb-fn" },
      { action: "space", label: "␣ 空格", cls: "kb-space" }
    ];
    if (target.indexOf("-") !== -1) row.push("-");
    if (target.indexOf("'") !== -1) row.push("'");
    row.push({ action: "giveup", label: "不会", cls: "kb-fn", disabled: isChecked });
    row.push({ action: "submit", label: submitLabel, cls: "kb-submit" });
    return row;
  }

  function patchBottomRowInPlace() {
    if (!containerEl) return false;
    var target = String(curState.targetWord || "");
    var needHyphen = target.indexOf("-") !== -1;
    var needApos = target.indexOf("'") !== -1;
    var hasHyphenBtn = !!containerEl.querySelector('[data-kb-char="-"]');
    var hasAposBtn = !!containerEl.querySelector('[data-kb-char="\'"]');
    if (needHyphen !== hasHyphenBtn || needApos !== hasAposBtn) return false;

    var submitBtn = containerEl.querySelector('[data-kb-action="submit"]');
    var hintBtn = containerEl.querySelector('[data-kb-action="hint"]');
    var giveUpBtn = containerEl.querySelector('[data-kb-action="giveup"]');
    if (!submitBtn || !hintBtn || !giveUpBtn) return false;

    var isChecked = curState.wordState !== "typing";
    var submitLabel = "✓ 确认";
    if (curState.wordState === "checked_correct") {
      submitLabel = curState.isLastWord ? "看报告 →" : "下一词 →";
    } else if (curState.wordState === "checked_wrong") {
      submitLabel = curState.hasText ? "✓ 再试" : (curState.isLastWord ? "看报告 →" : "下一词 →");
    }
    submitBtn.textContent = submitLabel;
    hintBtn.disabled = isChecked || curState.hintStage >= 2;
    giveUpBtn.disabled = isChecked;
    return true;
  }

  function render() {
    if (!containerEl) return;
    var allRows = ROWS.concat([buildBottomRow()]);
    var html = '<div class="kb-wrap" role="group" aria-label="无剧透英文键盘">';

    allRows.forEach(function (row, rIdx) {
      html += '<div class="kb-row">';
      if (rIdx === 1) html += '<div style="flex:0.45 1 0;"></div>';
      row.forEach(function (item) {
        if (typeof item === "string") {
          html +=
            '<button type="button" class="kb-key" data-kb-char="' + App.escapeHtml(item) + '">' +
            App.escapeHtml(item) +
            "</button>";
        } else {
          html +=
            '<button type="button" class="kb-key ' + (item.cls || "") + '"' +
            ' data-kb-action="' + App.escapeHtml(item.action) + '"' +
            (item.disabled ? " disabled" : "") + ">" +
            App.escapeHtml(item.label) +
            "</button>";
        }
      });
      if (rIdx === 1) html += '<div style="flex:0.45 1 0;"></div>';
      html += "</div>";
    });

    html += "</div>";
    containerEl.innerHTML = html;
    lastRenderedSig = getRenderSignature();
  }

  function handleAction(action) {
    if (action === "backspace") {
      if (typeof callbacks.onBackspace === "function") callbacks.onBackspace();
    } else if (action === "space") {
      if (typeof callbacks.onChar === "function") callbacks.onChar(" ");
    } else if (action === "replay") {
      if (typeof callbacks.onReplay === "function") callbacks.onReplay();
    } else if (action === "hint") {
      if (typeof callbacks.onHint === "function") callbacks.onHint();
    } else if (action === "switch_sys") {
      if (typeof callbacks.onSwitchSystem === "function") callbacks.onSwitchSystem();
    } else if (action === "giveup") {
      if (typeof callbacks.onGiveUp === "function") callbacks.onGiveUp();
    } else if (action === "submit") {
      if (typeof callbacks.onSubmit === "function") callbacks.onSubmit();
    }
  }

  function bindEvents(el) {
    if (!globalReleaseBound) {
      globalReleaseBound = true;
      global.addEventListener("pointerup", releaseActiveKey);
      global.addEventListener("pointercancel", releaseActiveKey);
      global.addEventListener("blur", releaseActiveKey);
    }

    el.addEventListener("pointerdown", function (e) {
      var btn = e.target.closest(".kb-key");
      if (!btn || btn.disabled) return;
      e.preventDefault();

      releaseActiveKey();
      activePressedBtn = btn;
      btn.classList.add("is-pressed");
      App.triggerHaptic(8);

      var ch = btn.getAttribute("data-kb-char");
      var action = btn.getAttribute("data-kb-action");

      if (ch !== null) {
        if (typeof callbacks.onChar === "function") callbacks.onChar(ch);
      } else if (action) {
        handleAction(action);
        if (action === "backspace") {
          stopBackspaceRepeat();
          bsTimeout = setTimeout(function () {
            bsInterval = setInterval(function () {
              if (typeof callbacks.onBackspace === "function") callbacks.onBackspace();
            }, 65);
          }, 380);
        }
      }
    });

    // Prevent click fallback from firing twice after pointerdown
    el.addEventListener("click", function (e) {
      if (e.target.closest(".kb-key")) e.preventDefault();
    });
  }

  function bindVisualViewport() {
    if (viewportBound || !global.visualViewport) return;
    viewportBound = true;
    global.visualViewport.addEventListener("resize", function () {
      var activeEl = document.activeElement;
      if (activeEl && activeEl.id === "sysSpellInput") {
        setTimeout(function () {
          try {
            activeEl.scrollIntoView({ block: "center", behavior: "smooth" });
          } catch (e) {}
        }, 60);
      }
    });
  }

  function mount(el, cbs) {
    var needInitialRender = containerEl !== el || !el || !el.querySelector(".kb-wrap");
    containerEl = el;
    callbacks = cbs || {};
    if (containerEl && !containerEl.__kbBound) {
      containerEl.__kbBound = true;
      bindEvents(containerEl);
    }
    bindVisualViewport();
    if (needInitialRender) render();
  }

  function updateState(nextState) {
    curState = Object.assign({}, curState, nextState || {});
    var sig = getRenderSignature();
    if (sig === lastRenderedSig && containerEl && containerEl.querySelector(".kb-wrap")) {
      return;
    }
    if (!patchBottomRowInPlace()) {
      render();
    } else {
      lastRenderedSig = sig;
    }
  }

  function show() {
    if (containerEl) containerEl.classList.remove("hidden");
  }

  function hide() {
    releaseActiveKey();
    if (containerEl) containerEl.classList.add("hidden");
  }

  App.Keyboard = {
    mount: mount,
    updateState: updateState,
    show: show,
    hide: hide
  };
})(typeof window !== "undefined" ? window : globalThis);
