/**
 * Node.js HTTPS Reverse-Proxy Server (ЛР-7 РИП)
 * 
 * Назначение:
 * 1. Обслуживание фронтенда PWA (статические файлы из папки dist/) по защищенному протоколу HTTPS.
 * 2. Реверс-проксирование API запросов (/api) к локальному бэкенду NestJS (порт 3000).
 * 3. Реверс-проксирование медиа-запросов (/chemistry1, /minio) к объектному хранилищу MinIO S3 (порт 9000).
 * 4. Предоставление доступа по локальной сети (Wi-Fi) для смартфонов и других устройств по IP адресу.
 */

const https = require('https');
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const httpProxy = require('http-proxy');

const HTTPS_PORT = process.env.PORT || 8443;
const HTTP_PORT = process.env.HTTP_PORT || 8080;
const BACKEND_TARGET = process.env.BACKEND_URL || 'http://localhost:3000';
const MINIO_TARGET = process.env.MINIO_URL || 'http://127.0.0.1:9000';
const DIST_DIR = path.join(__dirname, 'dist');
const CERTS_DIR = path.join(__dirname, 'certs');

// Загрузка или создание SSL сертификатов
function getSslCredentials() {
  const keyPath = path.join(CERTS_DIR, 'key.pem');
  const certPath = path.join(CERTS_DIR, 'cert.pem');

  if (!fs.existsSync(keyPath) || !fs.existsSync(certPath)) {
    console.error('❌ SSL-сертификаты не найдены в папке ./certs. Сгенерируйте их командой: npm run cert:gen');
    process.exit(1);
  }

  return {
    key: fs.readFileSync(keyPath),
    cert: fs.readFileSync(certPath),
  };
}

// Определение локальных IP-адресов в Wi-Fi / LAN сети
function getLocalIpAddresses() {
  const ips = [];
  const interfaces = os.networkInterfaces();
  for (const name of Object.keys(interfaces)) {
    for (const net of interfaces[name]) {
      if (net.family === 'IPv4' && !net.internal) {
        ips.push({ name, address: net.address });
      }
    }
  }
  return ips;
}

// Таблица MIME-типов
const MIME_TYPES = {
  '.html': 'text/html; charset=UTF-8',
  '.js': 'application/javascript; charset=UTF-8',
  '.css': 'text/css; charset=UTF-8',
  '.json': 'application/json; charset=UTF-8',
  '.webmanifest': 'application/manifest+json; charset=UTF-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
};

// Создание обратного прокси
const proxy = httpProxy.createProxyServer({
  changeOrigin: true,
  secure: false,
  xfwd: true,
});

proxy.on('error', (err, req, res) => {
  console.warn(`[Proxy Error] ${req.method} ${req.url}:`, err.message);
  if (!res.headersSent) {
    res.writeHead(502, { 'Content-Type': 'application/json; charset=UTF-8' });
    res.end(JSON.stringify({
      error: 'Bad Gateway',
      message: 'Целевой сервис недоступен (NestJS на 3000 или MinIO на 9000). Проверьте запуск бэкенда.',
      details: err.message,
    }));
  }
});

// Отправка статических файлов с поддержкой SPA Fallback и PWA заголовков
function serveStaticFile(req, res, distPath) {
  let relativePath = req.url.split('?')[0];
  if (relativePath === '/' || relativePath === '') {
    relativePath = '/index.html';
  }

  let filePath = path.join(distPath, relativePath);

  // Защита от Directory Traversal
  if (!filePath.startsWith(distPath)) {
    res.writeHead(403);
    res.end('Access Denied');
    return;
  }

  // Проверяем наличие файла
  fs.stat(filePath, (err, stats) => {
    if (err || !stats.isFile()) {
      // SPA Fallback: возвращаем index.html для любых клиентских путей (например, /tile, /feed, /add, /auth)
      filePath = path.join(distPath, 'index.html');
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';

    const headers = {
      'Content-Type': contentType,
    };

    // Заголовки для Service Worker и Manifest PWA
    if (ext === '.webmanifest' || filePath.endsWith('sw.js')) {
      headers['Service-Worker-Allowed'] = '/';
      headers['Cache-Control'] = 'no-cache, no-store, must-revalidate';
    } else if (ext === '.html') {
      headers['Cache-Control'] = 'no-cache';
    } else {
      headers['Cache-Control'] = 'public, max-age=31536000';
    }

    fs.readFile(filePath, (readErr, content) => {
      if (readErr) {
        res.writeHead(404, { 'Content-Type': 'text/plain' });
        res.end('Not Found');
        return;
      }
      res.writeHead(200, headers);
      res.end(content);
    });
  });
}

// Главный диспетчер запросов
function handleRequest(req, res) {
  const url = req.url;

  // 1. Проксирование REST API к NestJS бэкенду (порт 3000)
  if (url.startsWith('/api')) {
    proxy.web(req, res, { target: BACKEND_TARGET });
    return;
  }

  // 2. Проксирование к MinIO S3 хранилищу (порт 9000)
  if (url.startsWith('/chemistry1')) {
    proxy.web(req, res, { target: MINIO_TARGET });
    return;
  }

  if (url.startsWith('/minio')) {
    req.url = url.replace(/^\/minio/, '');
    proxy.web(req, res, { target: MINIO_TARGET });
    return;
  }

  // 3. Отдача статики фронтенда из папки dist/
  serveStaticFile(req, res, DIST_DIR);
}

// Инициализация HTTPS сервера
const sslCredentials = getSslCredentials();
const httpsServer = https.createServer(sslCredentials, handleRequest);

// Поддержка WebSocket для HMR или событий
httpsServer.on('upgrade', (req, socket, head) => {
  if (req.url.startsWith('/api')) {
    proxy.ws(req, socket, head, { target: BACKEND_TARGET });
  }
});

httpsServer.listen(HTTPS_PORT, '0.0.0.0', () => {
  const ips = getLocalIpAddresses();
  const wifiIp = ips.find(({ name, address }) =>
    /wi[ -]?fi|wlan|wireless|беспровод|^wl[px]/i.test(name) && !address.startsWith('169.254.'),
  );
  const primaryIp = wifiIp?.address || ips.find(i => i.address.startsWith('192.168.'))?.address || ips[0]?.address || '127.0.0.1';

  console.log('\n================================================================');
  console.log('🔒 HTTPS REVERSE-PROXY СЕРВЕР ЗАПУЩЕН (Лабораторная работа №7)');
  console.log('================================================================');
  console.log(`💻 Локально (Ноутбук):    https://localhost:${HTTPS_PORT}/`);
  console.log(`📱 С телефона (Wi-Fi):    https://${primaryIp}:${HTTPS_PORT}/`);
  console.log('----------------------------------------------------------------');
  console.log('🔄 Маршрутизация прокси:');
  console.log(`   /api/*        --> ${BACKEND_TARGET} (NestJS REST API + Auth)`);
  console.log(`   /chemistry1/* --> ${MINIO_TARGET} (MinIO S3 хранилище медиа)`);
  console.log(`   /*            --> ${DIST_DIR} (PWA фронтенд + Service Worker)`);
  console.log('----------------------------------------------------------------');
  console.log('📋 Инструкция для подключения со смартфона:');
  console.log('   1. Убедитесь, что телефон и ноутбук подключены к одной Wi-Fi сети.');
  console.log(`   2. Откройте в браузере телефона: https://${primaryIp}:${HTTPS_PORT}/`);
  console.log('   3. Для установки PWA браузер телефона должен доверять HTTPS-сертификату.');
  console.log('   4. Если браузер поддерживает установку, используйте «Добавить на главный экран».');
  console.log('================================================================\n');
});

// Дополнительный HTTP сервер для автоматического редиректа на HTTPS
const httpServer = http.createServer((req, res) => {
  const host = req.headers.host ? req.headers.host.split(':')[0] : 'localhost';
  const targetUrl = `https://${host}:${HTTPS_PORT}${req.url}`;
  res.writeHead(301, { Location: targetUrl });
  res.end(`Redirecting to ${targetUrl}`);
});

httpServer.listen(HTTP_PORT, '0.0.0.0', () => {
  console.log(`ℹ️ HTTP-редирект на HTTPS доступен на порту ${HTTP_PORT}`);
});
