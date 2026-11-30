// Утилита регистрации Service Worker и управления установкой PWA

let deferredInstallPrompt: any = null;

export function registerServiceWorker() {
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      const base = import.meta.env.BASE_URL.endsWith('/')
        ? import.meta.env.BASE_URL
        : `${import.meta.env.BASE_URL}/`;

      const swUrl = `${base}sw.js`;

      navigator.serviceWorker
        .register(swUrl)
        .then((registration) => {
          console.log('[PWA] Service Worker успешно зарегистрирован:', registration.scope);

          registration.onupdatefound = () => {
            const installingWorker = registration.installing;
            if (installingWorker) {
              installingWorker.onstatechange = () => {
                if (installingWorker.state === 'installed') {
                  if (navigator.serviceWorker.controller) {
                    console.log('[PWA] Доступна новая версия приложения.');
                  } else {
                    console.log('[PWA] Приложение кэшировано для работы офлайн.');
                  }
                }
              };
            }
          };
        })
        .catch((error) => {
          console.error('[PWA] Ошибка регистрации Service Worker:', error);
        });
    });

    // Слушатель события готовности к установке (beforeinstallprompt)
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredInstallPrompt = e;
      console.log('[PWA] Событие beforeinstallprompt зафиксировано');
      window.dispatchEvent(new CustomEvent('pwa-install-available'));
    });

    window.addEventListener('appinstalled', () => {
      console.log('[PWA] Приложение успешно установлено на устройство!');
      deferredInstallPrompt = null;
      window.dispatchEvent(new CustomEvent('pwa-installed'));
    });
  }
}

export function promptInstallPwa(): Promise<boolean> {
  if (!deferredInstallPrompt) {
    console.warn('[PWA] Запрос на установку недоступен');
    return Promise.resolve(false);
  }

  deferredInstallPrompt.prompt();
  return deferredInstallPrompt.userChoice.then((choiceResult: { outcome: string }) => {
    if (choiceResult.outcome === 'accepted') {
      console.log('[PWA] Пользователь согласился установить PWA');
      deferredInstallPrompt = null;
      return true;
    } else {
      console.log('[PWA] Пользователь отклонил установку PWA');
      return false;
    }
  });
}

export function isPwaInstallAvailable(): boolean {
  return deferredInstallPrompt !== null;
}
