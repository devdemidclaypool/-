const CACHE_NAME = 'shag-v-istoriyu-v1';
const PRECACHE_URLS = [
  "./",
  "./index.html",
  "./manifest.json",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./assets/images/ima_070901afb92b.jpg",
  "./assets/images/ima_09d895b868f2.jpg",
  "./assets/images/ima_0d59b665247f.jpg",
  "./assets/images/ima_0e083167ce5b.svg",
  "./assets/images/ima_10c3f895964e.svg",
  "./assets/images/ima_13f702c06520.svg",
  "./assets/images/ima_1440b15912f0.png",
  "./assets/images/ima_18b9f5a00419.png",
  "./assets/images/ima_1f213b785c68.jpg",
  "./assets/images/ima_26e6902a8c40.png",
  "./assets/images/ima_2f55c9785893.jpg",
  "./assets/images/ima_3d43a467083f.jpg",
  "./assets/images/ima_45eea0e6ef3f.png",
  "./assets/images/ima_50e8450e408b.jpg",
  "./assets/images/ima_66b2e7a3ff86.jpg",
  "./assets/images/ima_6938a5b83831.png",
  "./assets/images/ima_7569af8b443c.svg",
  "./assets/images/ima_7eec02031dd3.jpg",
  "./assets/images/ima_834d7fafc240.png",
  "./assets/images/ima_858c8b61a0d8.svg",
  "./assets/images/ima_945219b14f46.png",
  "./assets/images/ima_9495a3db1f1a.svg",
  "./assets/images/ima_9e3ff0e3ffa1.png",
  "./assets/images/ima_a2a7ed35e8c9.png",
  "./assets/images/ima_a399595e7a9d.svg",
  "./assets/images/ima_b932e5a4eb5a.png",
  "./assets/images/ima_c23c55e549a7.jpg",
  "./assets/images/ima_c5072272db59.svg",
  "./assets/images/ima_c91bc54823ba.svg",
  "./assets/images/ima_e806fb350061.jpg",
  "./assets/images/ima_e90fa8d8a097.png",
  "./assets/images/ima_f194167d5701.svg",
  "./assets/images/ima_f40893578107.png",
  "./assets/images/ima_f5edd4b4f7b3.png",
  "./assets/audio/aud_1bfa01193ab5.mp3",
  "./assets/audio/aud_36ccad5f3e2a.mp3",
  "./assets/audio/aud_380d76455379.mp3",
  "./assets/audio/aud_4482cc4c5755.mp3",
  "./assets/audio/aud_45e7b5b5dbbc.mp3",
  "./assets/audio/aud_89fa45ebf9d4.mp3",
  "./assets/audio/aud_8ff0f8005bd9.mp3",
  "./assets/audio/aud_9e197e9bc9ad.mp3",
  "./assets/audio/aud_a0b75f791dcf.mp3",
  "./assets/audio/aud_b8da47936c5e.mp3",
  "./assets/audio/aud_ce45112cdf06.mp3"
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.all(
        PRECACHE_URLS.map((url) =>
          cache.add(url).catch((err) => console.warn('[SW] Не удалось закэшировать:', url, err))
        )
      )
    ).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

async function handleRangeRequest(request, cachedResponse) {
  const rangeHeader = request.headers.get('range');
  if (!rangeHeader) return cachedResponse;

  const buffer = await cachedResponse.clone().arrayBuffer();
  const match = /^bytes=(\d+)-(\d*)$/i.exec(rangeHeader);
  if (!match) return cachedResponse;

  const start = Number(match[1]);
  const end = match[2] ? Number(match[2]) : buffer.byteLength - 1;
  if (start >= buffer.byteLength) {
    return new Response(null, {
      status: 416,
      headers: { 'Content-Range': `bytes */${buffer.byteLength}` },
    });
  }

  const sliced = buffer.slice(start, end + 1);
  return new Response(sliced, {
    status: 206,
    statusText: 'Partial Content',
    headers: {
      'Content-Type': cachedResponse.headers.get('Content-Type') || 'audio/mpeg',
      'Content-Range': `bytes ${start}-${end}/${buffer.byteLength}`,
      'Content-Length': String(sliced.byteLength),
      'Accept-Ranges': 'bytes',
    },
  });
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (!url.protocol.startsWith('http')) return;

  // Тяжёлые .docx документы качаем только при наличии сети
  if (url.pathname.includes('/assets/docs/')) return;

  // Для HTML-страницы: сначала сеть, при отсутствии интернета — кэш
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put('./index.html', copy));
          }
          return response;
        })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }

  // Для картинок, аудио, стилей и шрифтов: сначала кэш, затем сеть
  event.respondWith(
    caches.match(request).then(async (cached) => {
      if (cached) {
        return request.headers.has('range') ? handleRangeRequest(request, cached) : cached;
      }
      try {
        const networkResponse = await fetch(request);
        if (networkResponse.ok && url.origin === self.location.origin) {
          const copy = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
        }
        return networkResponse;
      } catch (err) {
        return new Response('', { status: 503, statusText: 'Offline' });
      }
    })
  );
});
