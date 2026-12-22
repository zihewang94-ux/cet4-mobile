/* ============================================================================
 * sw.js —— 四级美音复习与听写手机端 PWA Service Worker
 * 双缓存桶分离 + 离线优先秒开架构：
 *   1. cet4-shell-v{HASH} : HTML / CSS / JS / PNG / build-meta
 *      - Cache-First 0ms 本地秒开（彻底消除弱网/GitHub 波动导致的启动页卡死）
 *      - install 原子级校验：17 个核心壳文件全部成功才允许就绪，绝不半残上线删旧缓存
 *      - 升级时静默驻留 waiting，下次重开自动生效或由用户点「立即应用」，绝不中途抢占删缓存
 *   2. cet4-audio-v1      : audio/*.mp3 (Cache-First + Range 206 切片，版本升级永不清空)
 * ============================================================================ */
"use strict";

const BUILD_VERSION = "1d95df7a";
const SHELL_CACHE = "cet4-shell-v" + BUILD_VERSION;
const AUDIO_CACHE = "cet4-audio-v1";

const SHELL_FALLBACK_TIMEOUT_MS = 6000;
const INSTALL_ASSET_TIMEOUT_MS = 10000;
const INSTALL_OPTIONAL_TIMEOUT_MS = 5000;
const META_NET_TIMEOUT_MS = 8000;
const AUDIO_NET_TIMEOUT_MS = 15000;

const REQUIRED_CORE_URLS = [
  "./index.html",
  "./wordbank.js",
  "./status.js",
  "./cycle-stories.js",
  "./daily-readings.js",
  "./audio-manifest.js",
  "./audio-engine.js",
  "./mobile/app.css",
  "./mobile/js/core.js",
  "./mobile/js/keyboard.js",
  "./mobile/js/review.js",
  "./mobile/js/dictation.js",
  "./mobile/js/readings.js",
  "./mobile/js/dashboard.js",
  "./mobile/js/search.js",
  "./mobile/js/offline.js",
  "./mobile/js/app.js"
];

const OPTIONAL_SHELL_URLS = [
  "./manifest.webmanifest",
  "./mobile/icons/icon-192.png",
  "./mobile/icons/icon-512.png",
  "./mobile/icons/icon-maskable-512.png",
  "./mobile/icons/icon.svg"
];

function fetchWithTimeout(input, timeoutMs, init) {
  const opts = Object.assign({}, init || {});
  const hasAbort = typeof AbortController === "function";
  const ctrl = hasAbort ? new AbortController() : null;
  if (ctrl) opts.signal = ctrl.signal;

  return new Promise((resolve, reject) => {
    let settled = false;
    const timer = timeoutMs > 0
      ? setTimeout(() => {
          if (settled) return;
          settled = true;
          if (ctrl) {
            try { ctrl.abort(); } catch (e) {}
          }
          reject(new Error("Network timeout (" + timeoutMs + "ms)"));
        }, timeoutMs)
      : null;

    fetch(input, opts).then(
      (resp) => {
        if (settled) return;
        settled = true;
        if (timer) clearTimeout(timer);
        resolve(resp);
      },
      (err) => {
        if (settled) return;
        settled = true;
        if (timer) clearTimeout(timer);
        reject(err);
      }
    );
  });
}

async function cleanResponse(resp) {
  if (!resp || !resp.redirected) return resp;
  const body = await resp.arrayBuffer();
  const headers = new Headers(resp.headers);
  return new Response(body, {
    status: resp.status,
    statusText: resp.statusText,
    headers
  });
}

async function copyFromPreviousShellCaches(targetCache, url) {
  try {
    const keys = await caches.keys();
    for (const key of keys) {
      if (key.startsWith("cet4-shell-") && key !== SHELL_CACHE) {
        const oldCache = await caches.open(key);
        const hit = await oldCache.match(url, { ignoreSearch: true });
        if (hit && hit.ok) {
          const clean = await cleanResponse(hit.clone());
          await targetCache.put(url, clean);
          return true;
        }
      }
    }
  } catch (e) {}
  return false;
}

async function fetchAndStoreAsset(cache, url, timeoutMs, maxRetries) {
  let lastErr = null;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const resp = await fetchWithTimeout(url, timeoutMs, {
        mode: "same-origin",
        credentials: "same-origin",
        cache: attempt === 0 ? "no-cache" : "reload",
        redirect: "follow"
      });
      if (!resp || !resp.ok || resp.status !== 200) {
        throw new Error("HTTP " + (resp ? resp.status : "unknown") + " for " + url);
      }
      const clean = await cleanResponse(resp);
      await cache.put(url, clean.clone());
      return clean;
    } catch (err) {
      lastErr = err;
      if (attempt < maxRetries) {
        await new Promise((r) => setTimeout(r, 350 * (attempt + 1)));
      }
    }
  }
  throw lastErr || new Error("Failed to precache " + url);
}

async function runPool(items, concurrency, taskFn) {
  let cursor = 0;
  async function worker() {
    while (cursor < items.length) {
      const idx = cursor++;
      await taskFn(items[idx]);
    }
  }
  const n = Math.min(concurrency || 4, items.length);
  const workers = [];
  for (let i = 0; i < n; i++) workers.push(worker());
  await Promise.all(workers);
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(SHELL_CACHE);
      const requiredSet = new Set(REQUIRED_CORE_URLS);
      const optionalSet = new Set(OPTIONAL_SHELL_URLS);

      let metaCached = false;
      try {
        const metaResp = await fetchWithTimeout("./build-meta.json?t=" + Date.now(), META_NET_TIMEOUT_MS, {
          mode: "same-origin",
          credentials: "same-origin",
          cache: "no-store",
          redirect: "follow"
        });
        if (metaResp && metaResp.ok && metaResp.status === 200) {
          const cleanMeta = await cleanResponse(metaResp);
          const meta = await cleanMeta.clone().json();
          await cache.put("./build-meta.json", cleanMeta);
          metaCached = true;
          const allFromMeta = []
            .concat(Array.isArray(meta.shellFiles) ? meta.shellFiles : [])
            .concat(Array.isArray(meta.dataFiles) ? meta.dataFiles : []);
          allFromMeta.forEach((u) => {
            if (!u || u === "./") return;
            if (/\.(html|css|js)$/i.test(u)) requiredSet.add(u);
            else optionalSet.add(u);
          });
        }
      } catch (e) {
        // Proceed with built-in required list; atomic check below still guarantees completeness
      }

      if (!metaCached) {
        await copyFromPreviousShellCaches(cache, "./build-meta.json");
      }

      const requiredUrls = Array.from(requiredSet);
      const failedRequired = [];

      await runPool(requiredUrls, 4, async (u) => {
        try {
          await fetchAndStoreAsset(cache, u, INSTALL_ASSET_TIMEOUT_MS, 1);
        } catch (err) {
          failedRequired.push(u);
        }
      });

      // Atomic verification: EVERY core HTML/CSS/JS file MUST be present in the new bucket.
      // If anything is missing, delete the partial bucket and abort install so the old healthy SW stays active!
      const missing = [];
      for (const u of requiredUrls) {
        const hit = await cache.match(u);
        if (!hit) missing.push(u);
      }
      if (failedRequired.length > 0 || missing.length > 0) {
        try { await caches.delete(SHELL_CACHE); } catch (e) {}
        throw new Error("Incomplete shell precache (" + missing.length + " missing): " + missing.slice(0, 4).join(", "));
      }

      // Alias "./" directly to the verified "./index.html" response so both root & index.html hit instantaneously
      const verifiedIndex = await cache.match("./index.html");
      if (verifiedIndex) {
        await cache.put("./", verifiedIndex.clone());
      }

      // Best-effort precache for non-critical assets (manifest & icons)
      const optionalUrls = Array.from(optionalSet).filter((u) => !requiredSet.has(u));
      await runPool(optionalUrls, 4, async (u) => {
        try {
          await fetchAndStoreAsset(cache, u, INSTALL_OPTIONAL_TIMEOUT_MS, 0);
        } catch (e) {
          await copyFromPreviousShellCaches(cache, u);
        }
      });

      // Only skipWaiting immediately on first-ever install (no existing active SW).
      // For upgrades, stay in waiting until the next clean launch or explicit SKIP_WAITING message.
      if (!self.registration || !self.registration.active) {
        await self.skipWaiting();
      }
    })()
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys.map((key) => {
          // Only remove outdated shell caches; NEVER purge cet4-audio-v1
          if (key.startsWith("cet4-shell-") && key !== SHELL_CACHE) {
            return caches.delete(key);
          }
          return Promise.resolve();
        })
      );
      await self.clients.claim();
    })()
  );
});

self.addEventListener("message", (event) => {
  if (event && event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

function parseByteRange(rangeHeader, totalLength) {
  if (!rangeHeader || !rangeHeader.startsWith("bytes=")) return null;
  const spec = rangeHeader.slice(6).split(",")[0].trim();
  const parts = spec.split("-");
  if (parts.length !== 2) return null;

  let start;
  let end;
  if (parts[0] === "") {
    const suffix = parseInt(parts[1], 10);
    if (!Number.isFinite(suffix) || suffix <= 0) return null;
    start = Math.max(0, totalLength - suffix);
    end = totalLength - 1;
  } else {
    start = parseInt(parts[0], 10);
    end = parts[1] === "" ? totalLength - 1 : parseInt(parts[1], 10);
    if (!Number.isFinite(start) || !Number.isFinite(end)) return null;
  }

  if (start < 0 || start >= totalLength || end < start) {
    return { invalid: true };
  }
  end = Math.min(end, totalLength - 1);
  return { start, end };
}

async function buildRangeResponse(fullResponse, rangeHeader) {
  const buf = await fullResponse.arrayBuffer();
  const total = buf.byteLength;
  const parsed = parseByteRange(rangeHeader, total);
  if (!parsed) {
    return new Response(buf, {
      status: 200,
      headers: {
        "Content-Type": fullResponse.headers.get("Content-Type") || "audio/mpeg",
        "Content-Length": String(total),
        "Accept-Ranges": "bytes"
      }
    });
  }
  if (parsed.invalid) {
    return new Response(null, {
      status: 416,
      headers: {
        "Content-Range": "bytes */" + total
      }
    });
  }
  const sliced = buf.slice(parsed.start, parsed.end + 1);
  return new Response(sliced, {
    status: 206,
    statusText: "Partial Content",
    headers: {
      "Content-Type": fullResponse.headers.get("Content-Type") || "audio/mpeg",
      "Content-Range": "bytes " + parsed.start + "-" + parsed.end + "/" + total,
      "Content-Length": String(sliced.byteLength),
      "Accept-Ranges": "bytes"
    }
  });
}

async function handleAudioRequest(request, cleanUrl) {
  const cache = await caches.open(AUDIO_CACHE);
  const rangeHeader = request.headers.get("range");
  let cached = await cache.match(cleanUrl);

  if (!cached) {
    try {
      // Fetch full 200 OK without Range header because Cache.put() rejects 206 Partial Content
      const netResp = await fetchWithTimeout(cleanUrl, AUDIO_NET_TIMEOUT_MS, {
        mode: "same-origin",
        credentials: "same-origin",
        redirect: "follow"
      });
      if (netResp && netResp.status === 200) {
        const clean = await cleanResponse(netResp);
        await cache.put(cleanUrl, clean.clone());
        cached = clean;
      } else if (netResp) {
        return netResp;
      }
    } catch (err) {
      return new Response("Offline audio not cached", { status: 503, statusText: "Service Unavailable" });
    }
  }

  if (!cached) {
    return new Response("Audio unavailable", { status: 404 });
  }

  if (rangeHeader) {
    return buildRangeResponse(cached.clone(), rangeHeader);
  }
  return cached;
}

function buildOfflineFallbackPage() {
  const html =
    '<!DOCTYPE html><html lang="zh-CN"><head><meta charset="UTF-8" />' +
    '<meta name="viewport" content="width=device-width,initial-scale=1.0" />' +
    "<title>四级复习 · 离线恢复</title>" +
    "<style>body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#f4efe6;color:#221f1a;font-family:-apple-system,BlinkMacSystemFont,'PingFang SC',sans-serif;padding:24px;box-sizing:border-box}" +
    ".box{max-width:340px;width:100%;background:#fffdf9;border:1px solid #e5dccd;border-radius:16px;padding:20px;text-align:center;box-shadow:0 6px 20px rgba(0,0,0,.06)}" +
    "h1{margin:0 0 8px;font-size:1.08rem}p{margin:0 0 16px;font-size:.88rem;color:#585046;line-height:1.5}" +
    "button{width:100%;padding:11px 14px;border-radius:10px;border:0;background:#2b5946;color:#fff;font-size:.95rem;font-weight:600;cursor:pointer}</style>" +
    '</head><body><div class="box"><h1>当前暂无可用离线页面缓存</h1>' +
    "<p>请确认网络已连接后点击下方按钮重新加载（你的学习记录和离线音频均安全保留）。</p>" +
    '<button onclick="location.reload()">🔄 重新加载</button></div></body></html>';
  return new Response(html, {
    status: 503,
    statusText: "Service Unavailable",
    headers: { "Content-Type": "text/html; charset=utf-8" }
  });
}

async function matchFromShellCaches(request, cleanUrl, isNavigate) {
  const cache = await caches.open(SHELL_CACHE);
  let hit = await cache.match(cleanUrl);
  if (hit) return hit;
  hit = await cache.match(request, { ignoreSearch: true });
  if (hit) return hit;

  if (isNavigate) {
    hit = await cache.match("./index.html", { ignoreSearch: true });
    if (hit) return hit;
    hit = await cache.match("./", { ignoreSearch: true });
    if (hit) return hit;
  }

  // Last-resort lookup across any lingering shell caches before hitting slow network
  try {
    const keys = await caches.keys();
    for (const key of keys) {
      if (key.startsWith("cet4-shell-") && key !== SHELL_CACHE) {
        const oldCache = await caches.open(key);
        hit = await oldCache.match(cleanUrl);
        if (!hit && isNavigate) {
          hit = await oldCache.match("./index.html", { ignoreSearch: true });
        }
        if (hit) return hit;
      }
    }
  } catch (e) {}

  return null;
}

async function handleShellRequest(request, url) {
  const cleanUrl = url.origin + url.pathname;
  const isNavigate = request.mode === "navigate";
  const isBypassMeta = url.pathname.endsWith("/build-meta.json") && url.searchParams.has("t");

  // Manual "check for updates" probe MUST hit network directly with real AbortController timeout
  if (isBypassMeta) {
    try {
      const metaResp = await fetchWithTimeout(request.url, META_NET_TIMEOUT_MS, {
        mode: "same-origin",
        credentials: "same-origin",
        cache: "no-store",
        redirect: "follow"
      });
      return metaResp;
    } catch (err) {
      return new Response("Offline", { status: 503, statusText: "Offline" });
    }
  }

  // Cache-First for ALL immutable versioned shell & data files -> 0ms instant startup!
  const cached = await matchFromShellCaches(request, cleanUrl, isNavigate);
  if (cached) {
    if (isNavigate && cached.redirected) {
      return cleanResponse(cached.clone());
    }
    return cached;
  }

  // Cache miss fallback: fetch from network with real timeout & persist into SHELL_CACHE
  try {
    const netResp = await fetchWithTimeout(cleanUrl, SHELL_FALLBACK_TIMEOUT_MS, {
      mode: "same-origin",
      credentials: "same-origin",
      cache: "no-cache",
      redirect: "follow"
    });
    if (netResp && netResp.ok && netResp.status === 200) {
      const clean = await cleanResponse(netResp);
      try {
        const cache = await caches.open(SHELL_CACHE);
        await cache.put(cleanUrl, clean.clone());
        if (isNavigate && (url.pathname.endsWith("/") || url.pathname.endsWith("/index.html"))) {
          await cache.put("./index.html", clean.clone());
          await cache.put("./", clean.clone());
        }
      } catch (e) {}
      return clean;
    }
    throw new Error("HTTP " + (netResp ? netResp.status : "unknown"));
  } catch (err) {
    if (isNavigate) {
      return buildOfflineFallbackPage();
    }
    return new Response("Offline", { status: 503, statusText: "Offline" });
  }
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (!req || req.method !== "GET") return;

  let url;
  try {
    url = new URL(req.url);
  } catch (e) {
    return;
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") return;
  if (url.origin !== self.location.origin) return;

  // Never intercept /qr helper endpoint or explicit prefetch bypass requests
  if (url.pathname === "/qr") return;
  if (req.headers.get("x-bypass-sw-cache") === "1" || url.searchParams.get("prefetch") === "1") return;

  if (/\/audio\/.+\.mp3$/i.test(url.pathname)) {
    const cleanUrl = url.origin + url.pathname;
    event.respondWith(handleAudioRequest(req, cleanUrl));
    return;
  }

  event.respondWith(handleShellRequest(req, url));
});
