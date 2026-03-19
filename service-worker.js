// Service Worker 缓存名称
const CACHE_NAME = 'filter-app-v1';
const ASSETS_CACHE = 'filter-assets-v1';

// 需要缓存的文件列表
const urlsToCache = [
  './',
  './index.html',
  './manifest.json'
];

// 安装事件：缓存资源
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => {
      return cache.addAll(urlsToCache);
    }).catch(err => {
      console.log('缓存安装失败:', err);
    })
  );
  // 立即激活新的 Service Worker
  self.skipWaiting();
});

// 激活事件：清理旧缓存
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(cacheNames => {
      return Promise.all(
        cacheNames.map(cacheName => {
          if (cacheName !== CACHE_NAME && cacheName !== ASSETS_CACHE) {
            return caches.delete(cacheName);
          }
        })
      );
    })
  );
  return self.clients.claim();
});

// 拦截请求：优先返回缓存，失败则请求网络
self.addEventListener('fetch', event => {
  // 只处理 GET 请求
  if (event.request.method !== 'GET') {
    return;
  }

  const { request } = event;
  const url = new URL(request.url);

  // 不缓存跨域请求
  if (url.origin !== location.origin) {
    return;
  }

  event.respondWith(
    caches.match(request)
      .then(response => {
        // 如果缓存中有资源，直接返回
        if (response) {
          return response;
        }

        // 否则从网络获取
        return fetch(request)
          .then(response => {
            // 只缓存成功的相同源请求
            if (!response || response.status !== 200 || response.type === 'error') {
              return response;
            }

            // 克隆响应
            const responseToCache = response.clone();
            const cacheName = request.url.includes('.html') || request.url.endsWith('/') 
              ? CACHE_NAME 
              : ASSETS_CACHE;

            caches.open(cacheName).then(cache => {
              cache.put(request, responseToCache);
            });

            return response;
          })
          .catch(err => {
            // 网络请求失败，返回离线页面或缓存
            console.log('网络请求失败:', err);
            return caches.match(request);
          });
      })
  );
});

// 消息处理：支持版本更新检查
self.addEventListener('message', event => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});
