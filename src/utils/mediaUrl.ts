import { DEFAULT_IMAGE, DEFAULT_VIDEO, BASE_URL } from '../constants/assets';
import fallbackImage from '../assets/default-image.svg?inline';

export function applySampleImageFallback(image: HTMLImageElement): void {
  if (image.src !== fallbackImage) image.src = fallbackImage;
}

/**
 * Проверяет, запущено ли приложение на GitHub Pages (статический хостинг без бэкенда)
 */
export function isGitHubPagesHost(): boolean {
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname;
  return host.includes('github.io') || host.includes('pages.dev') || import.meta.env.VITE_MOCK_ONLY === 'true';
}

/**
 * Преобразует URL медиафайлов из MinIO S3 (порт 9000)
 * в относительный путь через прокси React / Vite / Node.js HTTPS сервер,
 * либо подставляет локальный ассет при развертывании на GitHub Pages.
 */
export function resolveImageUrl(url?: string | null): string {
  if (!url || url.trim() === '') {
    return DEFAULT_IMAGE;
  }

  // Если это blob-ссылка от локально созданного файла в браузере (PWA/Mock режим)
  if (url.startsWith('blob:') || url.startsWith('data:')) {
    return url;
  }

  // Если приложение на GitHub Pages, а URL указывает на локальный MinIO — переключаем на локальный дефолт
  if (isGitHubPagesHost() && (url.includes(':9000') || url.includes('/chemistry1/'))) {
    return DEFAULT_IMAGE;
  }

  // Если ссылка ведет напрямую на MinIO S3 (порт 9000), заменяем хост на проксируемый путь
  if (url.startsWith('http://127.0.0.1:9000/') || url.startsWith('http://localhost:9000/')) {
    return url.replace(/^http:\/\/(127\.0\.0\.1|localhost):9000/, '');
  }

  // Для относительных путей (/media/...) учитываем базовый путь GitHub Pages (/Chemistry_WAD_Frontend/)
  if (url.startsWith('/media/') || url.startsWith('media/')) {
    const clean = url.replace(/^\//, '');
    return `${BASE_URL}${clean}`;
  }

  if (url.startsWith('/default.') || url.startsWith('default.')) {
    const clean = url.replace(/^\//, '');
    return `${BASE_URL}${clean}`;
  }

  return url;
}

export function resolveVideoUrl(url?: string | null): string {
  if (!url || url.trim() === '') {
    return DEFAULT_VIDEO;
  }

  if (url.startsWith('blob:') || url.startsWith('data:')) {
    return url;
  }

  if (isGitHubPagesHost() && (url.includes(':9000') || url.includes('/chemistry1/'))) {
    return DEFAULT_VIDEO;
  }

  if (url.startsWith('http://127.0.0.1:9000/') || url.startsWith('http://localhost:9000/')) {
    return url.replace(/^http:\/\/(127\.0\.0\.1|localhost):9000/, '');
  }

  if (url.startsWith('/media/') || url.startsWith('media/')) {
    const clean = url.replace(/^\//, '');
    return `${BASE_URL}${clean}`;
  }

  if (url.startsWith('/default.') || url.startsWith('default.')) {
    const clean = url.replace(/^\//, '');
    return `${BASE_URL}${clean}`;
  }

  return url;
}
