import React, { useRef } from 'react';
import {
  Dumbbell,
  Download,
  Upload,
  Smartphone,
  WifiOff,
  Cloud,
  RefreshCw,
  LogIn,
  LogOut,
} from 'lucide-react';

function Header({
  workoutsCount,
  onExport,
  onImportFile,
  canInstall,
  onInstall,
  isOnline,
  user,
  isCloudConfigured,
  syncStatus,
  onOpenAuth,
  onSignOut,
}) {
  const fileInputRef = useRef(null);

  const handleFileChange = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    onImportFile(file);
    event.target.value = '';
  };

  return (
    <header className="app-header">
      <div className="brand-group">
        <div className="brand-icon" aria-hidden="true">
          <Dumbbell size={24} />
        </div>
        <div>
          <div className="brand-title-row">
            <h1 className="brand-title">Gym Tracker</h1>
            {!isOnline ? (
              <span className="status-pill-offline" title="Sem conexão — dados salvos localmente">
                <WifiOff size={12} aria-hidden="true" />
                Offline
              </span>
            ) : user ? (
              <span
                className={`status-pill-cloud ${syncStatus === 'error' ? 'is-error' : ''}`}
                title={`Sincronizado com a conta ${user.email}`}
              >
                {syncStatus === 'syncing' ? (
                  <RefreshCw size={12} className="spin-icon" aria-hidden="true" />
                ) : (
                  <Cloud size={12} aria-hidden="true" />
                )}
                {syncStatus === 'syncing'
                  ? 'Sincronizando'
                  : syncStatus === 'error'
                    ? 'Erro Sync'
                    : 'Nuvem'}
              </span>
            ) : (
              <span className="status-pill-local" title="Dados salvos apenas neste dispositivo">
                Local
              </span>
            )}
          </div>
          <p className="brand-subtitle">Mensure sua evolução, cargas e recordes pessoais</p>
        </div>
      </div>

      <div className="header-actions">
        {canInstall && (
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={onInstall}
          >
            <Smartphone size={16} aria-hidden="true" />
            Instalar App
          </button>
        )}

        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={onExport}
          disabled={workoutsCount === 0}
          title={workoutsCount === 0 ? 'Adicione treinos antes de exportar' : 'Exportar backup em JSON'}
        >
          <Download size={16} aria-hidden="true" />
          <span className="btn-label-desktop">Exportar</span>
        </button>

        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => fileInputRef.current?.click()}
          title="Importar backup em JSON"
        >
          <Upload size={16} aria-hidden="true" />
          <span className="btn-label-desktop">Importar</span>
        </button>

        {isCloudConfigured &&
          (user ? (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={onSignOut}
              title={`Sair (${user.email})`}
            >
              <LogOut size={16} aria-hidden="true" />
              <span className="btn-label-desktop">Sair</span>
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={onOpenAuth}
              title="Entrar ou criar conta para sincronizar"
            >
              <LogIn size={16} aria-hidden="true" />
              Entrar
            </button>
          ))}

        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          className="sr-only"
          aria-label="Importar arquivo JSON de treinos"
          onChange={handleFileChange}
        />
      </div>
    </header>
  );
}

export default Header;
