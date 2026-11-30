import React, { useState, useEffect } from 'react';
import { InfoCircle } from 'react-bootstrap-icons';
import { promptInstallPwa, isPwaInstallAvailable } from '../utils/pwa';

interface TopHeaderProps {
  currentView: 'feed' | 'tile' | 'details' | 'add' | 'auth';
  onOpenAbout: () => void;
  onBackToGrid: () => void;
  isAuthenticated: boolean;
  username?: string;
}

export const TopHeader: React.FC<TopHeaderProps> = ({
  currentView,
  onOpenAbout,
  onBackToGrid,
  isAuthenticated,
  username,
}) => {
  const [canInstall, setCanInstall] = useState(isPwaInstallAvailable());

  useEffect(() => {
    const handleAvailable = () => setCanInstall(true);
    const handleInstalled = () => setCanInstall(false);

    window.addEventListener('pwa-install-available', handleAvailable);
    window.addEventListener('pwa-installed', handleInstalled);

    return () => {
      window.removeEventListener('pwa-install-available', handleAvailable);
      window.removeEventListener('pwa-installed', handleInstalled);
    };
  }, []);

  const handleInstallClick = async () => {
    const installed = await promptInstallPwa();
    if (installed) {
      setCanInstall(false);
    }
  };

  return (
    <header
      className="d-flex justify-content-between align-items-center px-3 py-2 border-bottom"
      style={{
        backgroundColor: 'var(--nav-bg)',
        borderColor: 'var(--border-color)',
        minHeight: '48px',
        zIndex: 10,
        gap: '8px',
      }}
    >
      <div className="d-flex align-items-center gap-2" style={{ minWidth: 0, flex: 1 }}>
        <span
          className="fw-bold text-truncate"
          style={{ fontSize: '13px', color: 'var(--text-dark)' }}
          title="Определение массовой доли примесей"
        >
          🧪 ХимЛаб
        </span>
        {canInstall && (
          <button
            type="button"
            className="pwa-install-badge"
            onClick={handleInstallClick}
            title="Установить приложение PWA на устройство"
          >
            📲 Установить
          </button>
        )}
      </div>

      <div className="d-flex align-items-center gap-2 flex-shrink-0">
        {isAuthenticated ? (
          <span
            style={{
              backgroundColor: '#2e7d32',
              color: '#ffffff',
              fontSize: '11px',
              fontWeight: 500,
              padding: '3px 8px',
              borderRadius: 'var(--radius-global)',
              display: 'inline-block',
            }}
          >
            {username || 'Лаборант'}
          </span>
        ) : (
          <span
            style={{
              backgroundColor: 'var(--primary)',
              color: '#ffffff',
              fontSize: '11px',
              fontWeight: 500,
              padding: '3px 8px',
              borderRadius: 'var(--radius-global)',
              display: 'inline-block',
            }}
          >
            Гость
          </span>
        )}

        {currentView === 'details' || currentView === 'add' || currentView === 'auth' ? (
          <button
            type="button"
            className="header-btn"
            onClick={onBackToGrid}
          >
            Назад
          </button>
        ) : (
          <button
            type="button"
            className="header-btn"
            onClick={onOpenAbout}
            title="Паспорт образца"
          >
            <InfoCircle size={13} />
            Паспорт
          </button>
        )}
      </div>
    </header>
  );
};
