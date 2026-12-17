// ============================================================================
// audio-engine.js —— 本地神经网络美音零延迟播放引擎（三端共用）
// 供 今日复习.html / 听写自测器.html / 周期总课文.html 加载
// 特性：
//   1. 优先播放本地预生成 Edge-TTS 美音 MP3（audio-manifest.js），内存 Audio 池预加载，点击 <15ms 瞬播
//   2. 原生无损变速（0.75x / 0.9x / 1.0x，开启 preservesPitch 变速不变调）
//   3. 未缓存词自动三级平滑兜底：本地 MP3 -> 在线有道美音 -> 浏览器 SpeechSynthesis
//   4. 彻底移除人为 cancel + setTimeout 延迟，点击响应干脆利落
// ============================================================================
(function (global) {
  "use strict";

  var MANIFEST = global.AUDIO_MANIFEST || { voice: "en-US-AvaNeural", words: {}, examples: {}, stories: {} };
  var PREF_SOURCE_KEY = "cet4_audio_source_v2";

  var audioCache = new Map(); // url -> HTMLAudioElement
  var MAX_CACHE = 96;

  var currentAudio = null;
  var activeGen = 0;
  var safetyTimer = null;
  var currentUtterance = null;
  var speechSupported = ("speechSynthesis" in global) && (typeof global.SpeechSynthesisUtterance === "function");
  var availableTtsVoices = [];
  var voiceListeners = [];

  var sourceMode = "local"; // "local" | "youdao" | "tts:<voiceURI>"
  try {
    var savedSrc = global.localStorage && global.localStorage.getItem(PREF_SOURCE_KEY);
    if (savedSrc) sourceMode = savedSrc;
  } catch (e) {}

  function normalizeKey(s) {
    return String(s || "").trim().replace(/\s+/g, " ").toLowerCase();
  }

  function applyPlaybackRate(audio, rate) {
    var r = Number(rate);
    if (!Number.isFinite(r) || r < 0.5 || r > 2.0) r = 0.9;
    audio.playbackRate = r;
    if ("preservesPitch" in audio) audio.preservesPitch = true;
    else if ("mozPreservesPitch" in audio) audio.mozPreservesPitch = true;
    else if ("webkitPreservesPitch" in audio) audio.webkitPreservesPitch = true;
  }

  function getCachedAudio(url) {
    if (!url) return null;
    if (audioCache.has(url)) {
      var hit = audioCache.get(url);
      // refresh LRU order
      audioCache.delete(url);
      audioCache.set(url, hit);
      return hit;
    }
    var a = new Audio();
    a.preload = "auto";
    a.src = url;
    audioCache.set(url, a);
    if (audioCache.size > MAX_CACHE) {
      var oldestKey = audioCache.keys().next().value;
      var oldestAudio = audioCache.get(oldestKey);
      if (oldestAudio && oldestAudio !== currentAudio) {
        try { oldestAudio.pause(); } catch (e) {}
        audioCache.delete(oldestKey);
      }
    }
    return a;
  }

  function getLocalWordUrl(word) {
    var key = normalizeKey(word);
    return (MANIFEST && MANIFEST.words && MANIFEST.words[key]) || "";
  }

  function getLocalExampleUrl(word) {
    var key = normalizeKey(word);
    return (MANIFEST && MANIFEST.examples && MANIFEST.examples[key]) || "";
  }

  function getStoryAudioUrl(audioId) {
    return (MANIFEST && MANIFEST.stories && MANIFEST.stories[audioId]) || "";
  }

  function getYoudaoUrl(text) {
    return "https://dict.youdao.com/dictvoice?audio=" + encodeURIComponent(String(text || "").trim()) + "&type=2";
  }

  /* ---------------- SpeechSynthesis Fallback ---------------- */
  function scoreTtsVoice(v) {
    if (!v || !v.lang || !/^en/i.test(v.lang)) return -1;
    var lang = v.lang.toLowerCase();
    var name = (v.name || "").toLowerCase();
    var score = 0;
    if (lang === "en-us" || lang === "en_us") score += 1000;
    else if (lang.indexOf("en-us") === 0) score += 950;
    else score += 200;
    if (name.indexOf("natural") !== -1) score += 260;
    if (name.indexOf("ava") !== -1 || name.indexOf("aria") !== -1 || name.indexOf("jenny") !== -1 || name.indexOf("andrew") !== -1) score += 100;
    if (name.indexOf("google us english") !== -1) score += 220;
    if (v.localService) score += 40;
    return score;
  }

  function refreshTtsVoices() {
    if (!speechSupported) return;
    try {
      var all = global.speechSynthesis.getVoices() || [];
      var en = all.filter(function (v) { return v && v.lang && /^en/i.test(v.lang); });
      en.sort(function (a, b) { return scoreTtsVoice(b) - scoreTtsVoice(a); });
      availableTtsVoices = en;
      voiceListeners.forEach(function (fn) {
        try { fn(); } catch (e) {}
      });
    } catch (e) {}
  }

  if (speechSupported) {
    refreshTtsVoices();
    if (typeof global.speechSynthesis.addEventListener === "function") {
      global.speechSynthesis.addEventListener("voiceschanged", refreshTtsVoices);
    }
    setTimeout(refreshTtsVoices, 200);
  }

  function stop() {
    activeGen++;
    if (safetyTimer) {
      clearTimeout(safetyTimer);
      safetyTimer = null;
    }
    if (currentAudio) {
      try {
        currentAudio.onended = null;
        currentAudio.onerror = null;
        currentAudio.onplaying = null;
        currentAudio.pause();
        currentAudio.currentTime = 0;
      } catch (e) {}
      currentAudio = null;
    }
    if (currentUtterance) {
      currentUtterance = null;
    }
    if (speechSupported) {
      try {
        if (global.speechSynthesis.speaking || global.speechSynthesis.pending) {
          global.speechSynthesis.cancel();
        }
      } catch (e) {}
    }
  }

  function playViaTts(text, rate, voiceURI, myGen, onStart, onEnd) {
    if (!speechSupported || !text) {
      if (myGen === activeGen && typeof onEnd === "function") onEnd();
      return;
    }
    try {
      if (global.speechSynthesis.speaking || global.speechSynthesis.pending) {
        global.speechSynthesis.cancel();
      }
    } catch (e) {}

    var settled = false;
    function done() {
      if (settled) return;
      settled = true;
      if (safetyTimer) { clearTimeout(safetyTimer); safetyTimer = null; }
      if (myGen === activeGen) {
        currentUtterance = null;
        if (typeof onEnd === "function") onEnd();
      }
    }

    try {
      var utter = new SpeechSynthesisUtterance(text);
      var voice = null;
      if (voiceURI) {
        voice = availableTtsVoices.find(function (v) { return v.voiceURI === voiceURI; }) || null;
      }
      if (!voice) voice = availableTtsVoices[0] || null;
      utter.lang = (voice && voice.lang) ? voice.lang : "en-US";
      if (voice) utter.voice = voice;
      utter.rate = Number(rate) || 0.9;
      utter.pitch = 1;
      currentUtterance = utter;
      utter.onstart = function () {
        if (myGen === activeGen && !settled && typeof onStart === "function") onStart();
      };
      utter.onend = done;
      utter.onerror = done;
      if (typeof global.speechSynthesis.resume === "function") {
        try { global.speechSynthesis.resume(); } catch (e) {}
      }
      global.speechSynthesis.speak(utter);
      var ms = Math.max(4000, Math.min(18000, text.length * 200 + 2500));
      safetyTimer = setTimeout(done, ms);
    } catch (e) {
      done();
    }
  }

  function playUrlChain(urls, fallbackText, rate, myGen, onStart, onEnd) {
    var idx = 0;

    function tryNext() {
      if (myGen !== activeGen) return;
      if (idx >= urls.length) {
        playViaTts(fallbackText, rate, "", myGen, onStart, onEnd);
        return;
      }
      var url = urls[idx++];
      if (!url) {
        tryNext();
        return;
      }

      var audio = getCachedAudio(url);
      currentAudio = audio;
      var settled = false;

      function cleanup() {
        audio.onended = null;
        audio.onerror = null;
        audio.onplaying = null;
        if (safetyTimer) { clearTimeout(safetyTimer); safetyTimer = null; }
      }

      function finishOk() {
        if (settled) return;
        settled = true;
        cleanup();
        if (myGen === activeGen) {
          currentAudio = null;
          if (typeof onEnd === "function") onEnd();
        }
      }

      function failAndFallback() {
        if (settled) return;
        settled = true;
        cleanup();
        if (myGen !== activeGen) return;
        audioCache.delete(url);
        currentAudio = null;
        tryNext();
      }

      try {
        audio.pause();
        audio.currentTime = 0;
      } catch (e) {}
      applyPlaybackRate(audio, rate);

      audio.onplaying = function () {
        if (myGen === activeGen && !settled && typeof onStart === "function") onStart();
      };
      audio.onended = finishOk;
      audio.onerror = failAndFallback;

      var estMs = Math.max(6000, Math.min(25000, String(fallbackText || "").length * 180 + 4000));
      safetyTimer = setTimeout(finishOk, estMs);

      var playPromise;
      try {
        playPromise = audio.play();
      } catch (e) {
        failAndFallback();
        return;
      }
      if (playPromise && typeof playPromise.then === "function") {
        playPromise.then(function () {
          if (myGen === activeGen && !settled && typeof onStart === "function") onStart();
        }, function (err) {
          if (myGen !== activeGen) return;
          if (err && err.name === "AbortError") return;
          failAndFallback();
        });
      }
    }

    tryNext();
  }

  function speakWord(word, opts) {
    var o = opts || {};
    var text = String(word || "").trim();
    if (!text) {
      if (typeof o.onEnd === "function") o.onEnd();
      return;
    }
    stop();
    var myGen = activeGen;
    var rate = Number(o.rate) || 0.9;

    if (sourceMode.indexOf("tts:") === 0) {
      playViaTts(text, rate, sourceMode.slice(4), myGen, o.onStart, o.onEnd);
      return;
    }

    var localUrl = getLocalWordUrl(text);
    var isOnline = (typeof navigator === "undefined") || navigator.onLine !== false;
    var youdaoUrl = isOnline ? getYoudaoUrl(text) : "";

    var chain = [];
    if (sourceMode === "youdao") {
      if (youdaoUrl) chain.push(youdaoUrl);
      if (localUrl) chain.push(localUrl);
    } else {
      if (localUrl) chain.push(localUrl);
      if (youdaoUrl) chain.push(youdaoUrl);
    }

    playUrlChain(chain, text, rate, myGen, o.onStart, o.onEnd);
  }

  function speakExample(word, fallbackSentence, opts) {
    var o = opts || {};
    var sent = String(fallbackSentence || "").replace(/_{3,}/g, String(word || "")).trim();
    if (!sent && !word) {
      if (typeof o.onEnd === "function") o.onEnd();
      return;
    }
    stop();
    var myGen = activeGen;
    var rate = Number(o.rate) || 0.9;

    if (sourceMode.indexOf("tts:") === 0) {
      playViaTts(sent || word, rate, sourceMode.slice(4), myGen, o.onStart, o.onEnd);
      return;
    }

    var localUrl = getLocalExampleUrl(word);
    var chain = [];
    if (localUrl) chain.push(localUrl);
    playUrlChain(chain, sent || word, rate, myGen, o.onStart, o.onEnd);
  }

  function preloadWords(words, limit) {
    if (!Array.isArray(words) || !words.length) return;
    var max = Math.min(words.length, limit || 24);
    for (var i = 0; i < max; i++) {
      var w = typeof words[i] === "string" ? words[i] : (words[i] && words[i].word);
      if (!w) continue;
      var url = getLocalWordUrl(w);
      if (url && !audioCache.has(url)) {
        var a = getCachedAudio(url);
        try { a.load(); } catch (e) {}
      }
    }
  }

  function preloadWordAndExample(word) {
    if (!word) return;
    var wUrl = getLocalWordUrl(word);
    if (wUrl && !audioCache.has(wUrl)) {
      try { getCachedAudio(wUrl).load(); } catch (e) {}
    }
    var exUrl = getLocalExampleUrl(word);
    if (exUrl && !audioCache.has(exUrl)) {
      try { getCachedAudio(exUrl).load(); } catch (e) {}
    }
  }

  function setSource(id) {
    sourceMode = id || "local";
    try {
      if (global.localStorage) global.localStorage.setItem(PREF_SOURCE_KEY, sourceMode);
    } catch (e) {}
  }

  function getSource() {
    return sourceMode;
  }

  function hasLocalWord(word) {
    return !!getLocalWordUrl(word);
  }

  function hasLocalExample(word) {
    return !!getLocalExampleUrl(word);
  }

  function getSourceOptionsHtml(selectedVal) {
    var cur = selectedVal || sourceMode;
    var localCount = MANIFEST && MANIFEST.words ? Object.keys(MANIFEST.words).length : 0;
    var localLabel = localCount > 0
      ? "🎙️ 本地神经网络美音 Ava (" + localCount + "词 · 瞬播)"
      : "🎙️ 本地神经网络美音（未检测到音频）";

    var html = '<optgroup label="推荐自然美音（零延迟）">';
    html += '<option value="local"' + (cur === "local" ? " selected" : "") + ">" + localLabel + "</option>";
    html += '<option value="youdao"' + (cur === "youdao" ? " selected" : "") + ">🌐 在线有道真人美音（需联网）</option>";
    html += "</optgroup>";

    if (availableTtsVoices.length > 0) {
      html += '<optgroup label="浏览器系统语音（备用）">';
      availableTtsVoices.slice(0, 12).forEach(function (v) {
        var val = "tts:" + v.voiceURI;
        var esc = String(v.name || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
        var valEsc = val.replace(/&/g, "&amp;").replace(/"/g, "&quot;");
        html += '<option value="' + valEsc + '"' + (cur === val ? " selected" : "") + ">" + esc + "</option>";
      });
      html += "</optgroup>";
    }
    return html;
  }

  function onVoicesReady(cb) {
    if (typeof cb === "function") voiceListeners.push(cb);
  }

  global.StudyAudio = {
    speakWord: speakWord,
    speakExample: speakExample,
    stop: stop,
    preloadWords: preloadWords,
    preloadWordAndExample: preloadWordAndExample,
    setSource: setSource,
    getSource: getSource,
    hasLocalWord: hasLocalWord,
    hasLocalExample: hasLocalExample,
    getLocalWordUrl: getLocalWordUrl,
    getLocalExampleUrl: getLocalExampleUrl,
    getStoryAudioUrl: getStoryAudioUrl,
    getSourceOptionsHtml: getSourceOptionsHtml,
    onVoicesReady: onVoicesReady,
    manifest: MANIFEST
  };
})(window);
