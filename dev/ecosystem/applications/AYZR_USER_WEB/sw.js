/* AYZR User Web Service Worker — offline fallback آمن: لا تخزين لبيانات الحساب الخاصة */
'use strict';
const SHELL = ['index.html', 'manifest.webmanifest', 'icon.svg'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open('ayzr-shell-v1').then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  // API: الشبكة فقط — بلا كاش لبيانات الحساب (أمن)
  if (url.searchParams.get('api') || e.request.headers.get('Authorization')) return;
  if (e.request.method !== 'GET') return;
  e.respondWith(
    fetch(e.request).then((r) => {
      if (r.ok && SHELL.includes(url.pathname.split('/').pop())) {
        const cp = r.clone(); caches.open('ayzr-shell-v1').then((c) => c.put(e.request, cp));
      }
      return r;
    }).catch(() => caches.match(e.request).then((m) => m || caches.match('index.html')))
  );
});
