const CACHE_NAME = "enmusubi-app-v1";

// Service Workerの適用範囲からベースパスを取得
// 例: "/enmusubi/"
const BASE_PATH = new URL(self.registration.scope).pathname.replace(/\/$/, "");

// アプリのURLを組み立てる
const APP_URL = `${BASE_PATH}/`;
const OFFLINE_URL = `${BASE_PATH}/offline.html`;

// インストール時に保存するファイル
const PRECACHE_URLS = [
  APP_URL,
  OFFLINE_URL,
];

// Service Workerのインストール
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(PRECACHE_URLS);
    })
  );
});

// 古いキャッシュの削除
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      );
    })
  );
});

// 通信の制御
self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);

  // GET以外・外部通信・API通信は対象外
  if (
    request.method !== "GET" ||
    url.origin !== self.location.origin ||
    url.pathname.startsWith(`${BASE_PATH}/api/`)
  ) {
    return;
  }

  // ページへのアクセス
  if (request.mode === "navigate") {
    event.respondWith(
      (async () => {
        const cached = await caches.match(request);

        if (cached) {
          return cached;
        }

        try {
          return await fetch(request);
        } catch {
          return caches.match(OFFLINE_URL);
        }
      })()
    );
    return;
  }

  // Next.jsの静的ファイル
  if (url.pathname.startsWith(`${BASE_PATH}/_next/static/`)) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;

        return fetch(request).then((response) => {
          if (response.ok) {
            const copy = response.clone();

            caches.open(CACHE_NAME).then((cache) => {
              cache.put(request, copy);
            });
          }

          return response;
        });
      })
    );
  }
});
