/* AutoRent KZ — сервис-воркер (PWA).
 *
 * Стратегия кэширования:
 *  - навигация (открытие страниц): network-first с откатом на закэшированный
 *    index.html — приложение открывается даже без сети;
 *  - /assets/** (хэшированные бандлы Vite): cache-first — файлы неизменяемы
 *    на протяжении жизни релиза, хэш в имени гарантирует актуальность;
 *  - иконки, манифест, favicon: stale-while-revalidate — быстро из кэша,
 *    фоном обновляются;
 *  - /api/** и всё остальное: минуем кэш (данные бронирований и профиля
 *    всегда свежие, авторизация через заголовки не трогаем).
 */

const CACHE = 'autorrent-v1'
const OFFLINE_URL = '/index.html'

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.add(new Request(OFFLINE_URL, { cache: 'reload' })))
      .then(() => self.skipWaiting())
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)))
      )
      .then(() => self.clients.claim())
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return

  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return
  if (url.pathname.startsWith('/api/')) return

  // SPA-навигация: сеть первична, офлайн — последний закэшированный index.html.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone()
          caches.open(CACHE).then((cache) => cache.put(OFFLINE_URL, copy))
          return response
        })
        .catch(() => caches.match(OFFLINE_URL))
    )
    return
  }

  // Хэшированные ассеты Vite: cache-first.
  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ||
          fetch(request).then((response) => {
            if (response.ok) {
              const copy = response.clone()
              caches.open(CACHE).then((cache) => cache.put(request, copy))
            }
            return response
          })
      )
    )
    return
  }

  // Иконки, манифест, favicon: из кэша сразу, свежая копия — в фоне.
  if (
    url.pathname.startsWith('/icons/') ||
    url.pathname === '/manifest.webmanifest' ||
    url.pathname === '/favicon.svg' ||
    url.pathname === '/favicon.ico'
  ) {
    event.respondWith(
      caches.match(request).then((cached) => {
        const refresh = fetch(request)
          .then((response) => {
            if (response.ok) {
              const copy = response.clone()
              caches.open(CACHE).then((cache) => cache.put(request, copy))
            }
            return response
          })
          .catch(() => cached)
        return cached || refresh
      })
    )
  }
})
