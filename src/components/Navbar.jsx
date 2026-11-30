import React from 'react';
import { Package, Hammer, Upload, Warehouse, Tag, Cloud, RefreshCw, AlertCircle } from 'lucide-react';

export default function Navbar({ activeTab, setActiveTab, stats, syncStatus = 'synced' }) {
  return (
    <header className="no-print" style={{ background: '#000000', borderBottom: '1px solid var(--border-color)', position: 'sticky', top: 0, zIndex: 100 }}>
      <div style={{ maxWidth: '1400px', margin: '0 auto', padding: '14px 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '20px', flexWrap: 'wrap' }}>
        
        {/* Brand Logo */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flexShrink: 0 }}>
          <div
            style={{
              width: '46px',
              height: '46px',
              borderRadius: '12px',
              background: '#ffffff',
              border: '2px solid var(--gold-primary)',
              boxShadow: '0 0 14px rgba(52, 211, 153, 0.4)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '4px',
              overflow: 'hidden'
            }}
          >
            <img
              src="./logo.png"
              alt="Accesorizate Logo"
              style={{ width: '100%', height: '100%', objectFit: 'contain' }}
            />
          </div>
          <div>
            <h1 style={{ fontSize: '1.2rem', color: '#fff', letterSpacing: '1px', lineHeight: 1.1 }}>ACCESORIZATE</h1>
            <span style={{ fontSize: '0.72rem', color: 'var(--gold-primary)', fontWeight: '600', letterSpacing: '0.5px' }}>Logística & Taller</span>
          </div>
        </div>

        {/* Navigation Tabs */}
        <nav style={{ display: 'flex', gap: '6px', background: '#0d0d0d', padding: '5px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-color)', flexShrink: 0, flexWrap: 'wrap' }}>
          <button
            className={`btn ${activeTab === 'surtidor' ? 'btn-gold' : 'btn-outline'}`}
            onClick={() => setActiveTab('surtidor')}
            style={{ border: activeTab === 'surtidor' ? 'none' : 'transparent', padding: '8px 14px', fontSize: '0.85rem' }}
          >
            <Warehouse size={16} />
            <span>Surtidor entre Almacenes</span>
            {stats.surtirCount > 0 && (
              <span style={{ background: activeTab === 'surtidor' ? '#000000' : 'var(--warning)', color: activeTab === 'surtidor' ? '#fff' : '#000000', padding: '2px 6px', borderRadius: '10px', fontSize: '0.7rem', fontWeight: 'bold' }}>
                {stats.surtirCount}
              </span>
            )}
          </button>

          <button
            className={`btn ${activeTab === 'catalogo' ? 'btn-gold' : 'btn-outline'}`}
            onClick={() => setActiveTab('catalogo')}
            style={{ border: activeTab === 'catalogo' ? 'none' : 'transparent', padding: '8px 14px', fontSize: '0.85rem' }}
          >
            <Package size={16} />
            <span>Catálogo Maestro</span>
            <span style={{ background: '#1f1f1f', color: 'var(--text-muted)', padding: '2px 6px', borderRadius: '10px', fontSize: '0.7rem' }}>
              {stats.totalProducts}
            </span>
          </button>

          <button
            className={`btn ${activeTab === 'taller' ? 'btn-gold' : 'btn-outline'}`}
            onClick={() => setActiveTab('taller')}
            style={{ border: activeTab === 'taller' ? 'none' : 'transparent', padding: '8px 14px', fontSize: '0.85rem' }}
          >
            <Hammer size={16} />
            <span>Taller</span>
            <span style={{ background: 'var(--purple-bg)', color: '#c084fc', padding: '2px 6px', borderRadius: '10px', fontSize: '0.7rem', fontWeight: 'bold' }}>
              {stats.tallerCount}
            </span>
          </button>

          <button
            className={`btn ${activeTab === 'etiquetas' ? 'btn-gold' : 'btn-outline'}`}
            onClick={() => setActiveTab('etiquetas')}
            style={{ border: activeTab === 'etiquetas' ? 'none' : 'transparent', padding: '8px 14px', fontSize: '0.85rem' }}
          >
            <Tag size={16} />
            <span>Etiquetas</span>
          </button>

          <button
            className={`btn ${activeTab === 'importar' ? 'btn-gold' : 'btn-outline'}`}
            onClick={() => setActiveTab('importar')}
            style={{ border: activeTab === 'importar' ? 'none' : 'transparent', padding: '8px 14px', fontSize: '0.85rem' }}
          >
            <Upload size={16} />
            <span>Cargar Excel</span>
          </button>
        </nav>

        {/* Info Badges & Live Cloud Sync Indicator */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flexShrink: 0, marginLeft: 'auto' }}>
          <div
            title={
              syncStatus === 'synced'
                ? 'Sincronizado en tiempo real con Firebase Cloud'
                : syncStatus === 'saving'
                ? 'Guardando cambios en la nube...'
                : syncStatus === 'error'
                ? 'Sin conexión a la nube (guardado localmente)'
                : 'Conectando con la nube...'
            }
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '5px 10px',
              borderRadius: '20px',
              fontSize: '0.72rem',
              fontWeight: '600',
              background: syncStatus === 'error' ? 'rgba(239, 68, 68, 0.12)' : 'rgba(52, 211, 153, 0.1)',
              border: `1px solid ${syncStatus === 'error' ? 'rgba(239, 68, 68, 0.3)' : 'rgba(52, 211, 153, 0.25)'}`,
              color: syncStatus === 'error' ? '#f87171' : '#34d399'
            }}
          >
            {syncStatus === 'saving' || syncStatus === 'connecting' ? (
              <RefreshCw size={13} className="spin" />
            ) : syncStatus === 'error' ? (
              <AlertCircle size={13} />
            ) : (
              <Cloud size={13} />
            )}
            <span>
              {syncStatus === 'saving'
                ? 'Guardando...'
                : syncStatus === 'connecting'
                ? 'Conectando...'
                : syncStatus === 'error'
                ? 'Modo Local'
                : 'En línea'}
            </span>
          </div>

          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', textAlign: 'right', lineHeight: '1.4' }}>
            <div>Sucursal Matriz: <strong style={{ color: '#fff' }}>Vista Hermosa</strong></div>
            <div>Destino Surtido: <strong style={{ color: 'var(--gold-primary)' }}>Paseo Durango</strong></div>
          </div>
        </div>

      </div>
    </header>
  );
}
