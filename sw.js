/* ══════════════════════════════════════════════════════════════
   yesno planner v2.2.1 — service worker (앱 셸 최신 유지 · 오프라인 캐시)
   - 같은 출처의 앱 셸만 캐시 (폰트 CDN · Supabase 요청은 건드리지 않음)
   - 앱 셸 핵심 파일(index.html · app.js · styles.css · sync.js · manifest.json · ./):
       Network-First — cache: 'no-cache'로 HTTP 캐시를 건너뛰고 네트워크에서 최신본을 받아
       캐시를 갱신한 뒤 반환. 오프라인/실패 시에만 캐시 반환
   - 아이콘 등 정적 자산: Cache-First + 백그라운드 갱신 (stale-while-revalidate)
   - install: skipWaiting · activate: 이전 time-planner-shell-* 캐시 삭제 + clients.claim
   ══════════════════════════════════════════════════════════════ */
const CACHE_NAME = 'time-planner-shell-v2.2.1';
const CACHE_PREFIX = 'time-planner-shell-';
const SHELL = [
  './',
  './index.html',
  './styles.css',
  './app.js',
  './sync.js',
  './manifest.json',
  './icons/icon.svg',
  './icons/favicon.svg',
  './icons/favicon-16.png',
  './icons/favicon-32.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
  './icons/maskable-512.png'
];
// 앱 셸 핵심 파일(스코프 기준 상대 경로) — 항상 네트워크 우선으로 최신 버전 확인
const CORE = new Set(['', 'index.html', 'app.js', 'styles.css', 'sync.js', 'manifest.json']);

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache =>
      Promise.all(SHELL.map(u => {
        // HTTP 캐시를 건너뛰고 서버의 최신 파일로 설치 캐시를 채운다
        const req = new Request(u, { cache: 'no-cache' });
        return fetch(req).then(res => {
          if (res && res.ok) return cache.put(u, res);
          return null;
        }).catch(() => null); // 오프라인 등 실패 항목은 다음 요청에서 채워진다
      }))
    ).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys.filter(k => k.indexOf(CACHE_PREFIX) === 0 && k !== CACHE_NAME).map(k => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', event => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
});

// 브라우저 HTTP 캐시를 건너뛰고 서버에 최신 파일을 확인한다
function fetchFresh(req) {
  try { return fetch(req, { cache: 'no-cache' }); } catch (e) { return fetch(req); }
}

// Network-First: 네트워크 최신본 → 실패(오프라인·오류) 시에만 캐시
async function networkFirst(req, cacheKey) {
  const cache = await caches.open(CACHE_NAME);
  try {
    const res = await fetchFresh(req);
    if (res && res.ok) {
      if (res.type === 'basic' || res.type === 'default') {
        cache.put(cacheKey, res.clone()).catch(() => {});
      }
      return res;
    }
    const cached = await cache.match(cacheKey);
    return cached || res;
  } catch (e) {
    const cached = await cache.match(cacheKey);
    if (cached) return cached;
    throw e;
  }
}

// Cache-First + 백그라운드 갱신: 아이콘 같은 정적 자산용
async function cacheFirst(req) {
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(req);
  const network = fetchFresh(req).then(res => {
    if (res && res.ok && (res.type === 'basic' || res.type === 'default')) {
      cache.put(req, res.clone()).catch(() => {});
    }
    return res;
  });
  if (cached) {
    network.catch(() => {});
    return cached;
  }
  return network.catch(() => cached || Response.error());
}

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  let url;
  try { url = new URL(req.url); } catch (e) { return; }
  if (url.origin !== self.location.origin) return; // CDN fonts, Supabase 등은 네트워크로 그대로

  const scopePath = new URL(self.registration.scope).pathname;
  const rel = url.pathname.indexOf(scopePath) === 0 ? url.pathname.slice(scopePath.length) : null;

  if (req.mode === 'navigate') {
    // 페이지 이동: Network-First (실패 시 캐시된 index.html → 루트)
    event.respondWith(
      networkFirst(req, './index.html')
        .catch(() => caches.match('./index.html').then(r => r || caches.match('./')))
    );
    return;
  }

  if (rel !== null && CORE.has(rel)) {
    // 앱 셸 핵심 파일: Network-First — 업데이트가 즉시 반영되도록
    event.respondWith(networkFirst(req, './' + rel));
    return;
  }

  // 아이콘·기타 정적 자산: Cache-First + 백그라운드 갱신
  event.respondWith(cacheFirst(req));
});
