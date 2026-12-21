/* ============================================================================
 * sw.js —— 四级美音复习与听写手机端 PWA Service Worker
 * 双缓存桶分离架构：
 *   1. cet4-shell-v{HASH} : HTML / CSS / JS / PNG / build-meta (Network-First 3s 超时兜底)
 *   2. cet4-audio-v1      : audio/*.mp3 (Cache-First + Range 206 切片，版本升级永不清空)
 * ============================================================================ */
"use strict";

const BUILD_VERSION = "cf93e632";
const SHELL_CACHE = "cet4-shell-v" + BUILD_VERSION;
const AUDIO_CACHE = "cet4-audio-v1";
const NETWORK_TIMEOUT_MS = 3000;

const FALLBACK_SHELL_URLS = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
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
  "./mobile/js/app.js",
  "./mobile/icons/icon-192.png",
  "./mobile/icons/icon-512.png",
  "./mobile/icons/icon-maskable-512.png",
  "./mobile/icons/icon.svg"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(SHELL_CACHE);
      let urlsToPrecache = FALLBACK_SHELL_URLS.slice();
      try {
        const metaResp = await fetch("./build-meta.json?t=" + Date.now(), { cache: "no-store" });
        if (metaResp && metaResp.ok) {
          const meta = await metaResp.clone().json();
          await cache.put("./build-meta.json", metaResp);
          const merged = new Set(urlsToPrecache);
          if (Array.isArray(meta.shellFiles)) {
            meta.shellFiles.forEach((u) => merged.add(u));
          }
          if (Array.isArray(meta.dataFiles)) {
            meta.dataFiles.forEach((u) => merged.add(u));
          }
          urlsToPrecache = Array.from(merged);
        }
      } catch (e) {
        // Fallback to static list when offline during install
      }

      await Promise.allSettled(
        urlsToPrecache.map(async (u) => {
          try {
            const req = new Request(u, { cache: "reload" });
            const resp = await fetch(req);
            if (resp && resp.ok) {
              await cache.put(u, resp);
            }
          } catch (e) {
            // Skip single asset errors so install can complete
          }
        })
      );
      await self.skipWaiting();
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
      const fullReq = new Request(cleanUrl, { mode: "same-origin" });
      const netResp = await fetch(fullReq);
      if (netResp && netResp.status === 200) {
        await cache.put(cleanUrl, netResp.clone());
        cached = netResp;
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

function fetchWithTimeout(request, timeoutMs) {
  return new Promise((resolve, reject) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      reject(new Error("Network timeout"));
    }, timeoutMs);

    fetch(request).then(
      (resp) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve(resp);
      },
      (err) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

async function handleShellRequest(request, url) {
  const cache = await caches.open(SHELL_CACHE);
  const cleanUrl = url.origin + url.pathname;
  const isBypassMeta = url.pathname.endsWith("/build-meta.json") && url.searchParams.has("t");

  try {
    const fetchReq = request.mode === "navigate"
      ? request
      : new Request(request.url, { mode: "same-origin", credentials: "same-origin", cache: "no-cache" });
    const netResp = await fetchWithTimeout(fetchReq, NETWORK_TIMEOUT_MS);
    if (netResp && netResp.ok) {
      if (!isBypassMeta) {
        try {
          await cache.put(cleanUrl, netResp.clone());
        } catch (e) {}
      }
      return netResp;
    }
    if (isBypassMeta) return netResp;
    throw new Error("HTTP " + (netResp ? netResp.status : "unknown"));
  } catch (err) {
    const cachedExact = await cache.match(request);
    if (cachedExact) return cachedExact;
    const cachedClean = await cache.match(cleanUrl);
    if (cachedClean) return cachedClean;
    if (request.mode === "navigate") {
      const indexResp = await cache.match("./index.html", { ignoreSearch: true });
      if (indexResp) return indexResp;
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
