// Апп-ыг утсанд суулгах боломжтой болгох энгийн service worker (кэш хийхгүй)
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', () => {});
