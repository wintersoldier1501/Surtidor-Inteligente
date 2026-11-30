import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import initialData from './data/initialData.json';
import Navbar from './components/Navbar';
import RestockDashboard from './components/RestockDashboard';
import CatalogView from './components/CatalogView';
import WorkshopView from './components/WorkshopView';
import ExcelImporter from './components/ExcelImporter';
import ImageModal from './components/ImageModal';
import LabelPrinterModal from './components/LabelPrinterModal';
import { subscribeToLiveProducts, pushProductsToCloud } from './firebase';

const STORAGE_KEY = 'accesorizate_products_v1';
const ESTRELLA_THRESHOLD_KEY = 'accesorizate_estrella_threshold_v1';

export function detectCategory(nombre) {
  const nombreUpper = (nombre || '').toUpperCase();
  if (
    nombreUpper.includes('ARETE') ||
    nombreUpper.includes('HUGGIE') ||
    nombreUpper.includes('ARRACADA') ||
    nombreUpper.includes('STUD') ||
    nombreUpper.includes('HOOP') ||
    nombreUpper.includes('BROQUEL') ||
    nombreUpper.includes('EARCUFF') ||
    nombreUpper.includes('PIERCING')
  ) {
    return 'Aretes';
  }
  if (
    nombreUpper.includes('COLLAR') ||
    nombreUpper.includes('CADENA') ||
    nombreUpper.includes('GARGANTILLA') ||
    nombreUpper.includes('CHOKER') ||
    nombreUpper.includes('ROSARIO')
  ) {
    return 'Collares';
  }
  if (
    nombreUpper.includes('PULSERA') ||
    nombreUpper.includes('BRAZALETE') ||
    nombreUpper.includes('ESCLAVA') ||
    nombreUpper.includes('TOBILLERA') ||
    nombreUpper.includes('SEMANARIO')
  ) {
    return 'Pulseras';
  }
  if (nombreUpper.includes('ANILLO') || nombreUpper.includes('SELLO') || nombreUpper.includes('SOLITARIO') || nombreUpper.includes('CHUNKY')) {
    if (!nombreUpper.includes('ARETE') && !nombreUpper.includes('HOOP') && !nombreUpper.includes('COLLAR') && !nombreUpper.includes('PULSERA')) {
      return 'Anillos';
    }
  }
  if (nombreUpper.includes('DIJE') || nombreUpper.includes('MEDALLA') || nombreUpper.includes('CRUZ')) return 'Dijes';
  if (nombreUpper.includes('CHARM')) return 'Charms';
  return 'Otros';
}

export default function App() {
  const [activeTab, setActiveTab] = useState('surtidor'); // 'surtidor', 'catalogo', 'taller', 'etiquetas', 'importar'
  const [syncStatus, setSyncStatus] = useState('connecting'); // 'connecting', 'synced', 'saving', 'error'
  const [estrellaThreshold, setEstrellaThreshold] = useState(() => {
    const saved = localStorage.getItem(ESTRELLA_THRESHOLD_KEY);
    return saved !== null ? Number(saved) : 8; // Por defecto <= 8 piezas en Paseo (cubre casos con 5 pzas como AX1741)
  });

  const [products, setProducts] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      }
    } catch (e) {
      console.error('Error loading saved data:', e);
    }
    return initialData;
  });

  const [selectedProductForImage, setSelectedProductForImage] = useState(null);
  const cloudSyncTimeoutRef = useRef(null);

  // Persist estrellaThreshold preference
  const handleChangeEstrellaThreshold = useCallback((val) => {
    const num = Number(val);
    setEstrellaThreshold(num);
    try {
      localStorage.setItem(ESTRELLA_THRESHOLD_KEY, String(num));
    } catch (e) {
      console.warn('Error saving threshold:', e);
    }
  }, []);

  // Debounced cloud save ONLY triggered on explicit user actions (never overwrites cloud on cold page load)
  const scheduleCloudPush = useCallback((nextProducts) => {
    setSyncStatus('saving');
    if (cloudSyncTimeoutRef.current) {
      clearTimeout(cloudSyncTimeoutRef.current);
    }
    cloudSyncTimeoutRef.current = setTimeout(() => {
      pushProductsToCloud(nextProducts, setSyncStatus);
    }, 350);
  }, []);

  // Subscribe to Firebase Realtime updates from other devices (Remote is authoritative for explicit boolean values)
  useEffect(() => {
    const unsubscribe = subscribeToLiveProducts(
      (remoteProducts) => {
        if (remoteProducts && Array.isArray(remoteProducts) && remoteProducts.length > 0) {
          setProducts(prevProducts => {
            const localMap = new Map(prevProducts.map(p => [String(p.sku || '').trim().toUpperCase(), p]));
            return remoteProducts.filter(Boolean).map(remoteItem => {
              const skuNorm = String(remoteItem.sku || '').trim().toUpperCase();
              const localItem = localMap.get(skuNorm);
              return {
                ...remoteItem,
                sku: remoteItem.sku || skuNorm,
                categoria: remoteItem.categoria && remoteItem.categoria !== 'Otros'
                  ? remoteItem.categoria
                  : detectCategory(remoteItem.nombre),
                // Nullish coalescing (??) allows turning flags OFF (false) across devices!
                desactivado: Boolean(remoteItem.desactivado ?? localItem?.desactivado ?? false),
                noSurtirPaseo: Boolean(remoteItem.noSurtirPaseo ?? localItem?.noSurtirPaseo ?? false),
                esEstrella: Boolean(remoteItem.esEstrella ?? localItem?.esEstrella ?? false),
                estadoTaller: remoteItem.estadoTaller ?? localItem?.estadoTaller ?? 'disponible',
                notaTaller: remoteItem.notaTaller ?? localItem?.notaTaller ?? '',
                esTaller: Boolean(remoteItem.esTaller ?? localItem?.esTaller ?? false),
                imagen: remoteItem.imagen ?? localItem?.imagen ?? ''
              };
            });
          });
        }
      },
      setSyncStatus
    );

    return () => {
      if (typeof unsubscribe === 'function') unsubscribe();
      if (cloudSyncTimeoutRef.current) clearTimeout(cloudSyncTimeoutRef.current);
    };
  }, []);

  // Persist products to localStorage whenever state updates
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(products));
    } catch (e) {
      console.warn('Aviso al guardar caché local (posible límite de cuota):', e);
    }
  }, [products]);

  // Helper to mutate products & push cleanly once to Firebase
  const mutateProducts = useCallback((updaterFn) => {
    setProducts(prev => {
      const next = updaterFn(prev);
      scheduleCloudPush(next);
      return next;
    });
  }, [scheduleCloudPush]);

  // Handler: Update stocks from almacenes.xlsx (Synchronous exact counts)
  const handleUpdateStock = (newStockMap) => {
    const existingMap = new Map(products.map(p => [String(p.sku || '').trim().toUpperCase(), p]));
    let updatedCount = 0;
    let createdCount = 0;

    Object.keys(newStockMap).forEach(rawSku => {
      const skuKey = String(rawSku || '').trim().toUpperCase();
      if (!skuKey) return;
      const itemData = newStockMap[rawSku];

      if (existingMap.has(skuKey)) {
        const current = existingMap.get(skuKey);
        const newNombre = itemData.nombre || current.nombre;
        existingMap.set(skuKey, {
          ...current,
          nombre: newNombre,
          categoria: detectCategory(newNombre),
          precioPublico: itemData.precioPublico > 0 ? itemData.precioPublico : current.precioPublico,
          precioMayoreo: itemData.precioMayoreo > 0 ? itemData.precioMayoreo : current.precioMayoreo,
          stockGeneral: itemData.stockGeneral,
          stockVistaHermosa: itemData.stockVistaHermosa,
          stockPaseo: itemData.stockPaseo
        });
        updatedCount++;
      } else {
        existingMap.set(skuKey, {
          sku: skuKey,
          nombre: itemData.nombre || skuKey,
          categoria: detectCategory(itemData.nombre),
          precioPublico: itemData.precioPublico || 0,
          precioMayoreo: itemData.precioMayoreo || 0,
          stockGeneral: itemData.stockGeneral || 0,
          stockVistaHermosa: itemData.stockVistaHermosa || 0,
          stockPaseo: itemData.stockPaseo || 0,
          esTaller: false,
          desactivado: false,
          noSurtirPaseo: false,
          esEstrella: false,
          estadoTaller: 'disponible',
          notaTaller: '',
          imagen: ''
        });
        createdCount++;
      }
    });

    const nextProducts = Array.from(existingMap.values());
    setProducts(nextProducts);
    scheduleCloudPush(nextProducts);

    return { updated: updatedCount, created: createdCount };
  };

  // Handler: Update workshop tags from piezas de taller.xlsx (Synchronous exact count)
  const handleUpdateTallerSkus = (tallerSkusSet) => {
    const normalizedSet = new Set(Array.from(tallerSkusSet).map(s => String(s || '').trim().toUpperCase()));
    let taggedCount = 0;

    const nextProducts = products.map(p => {
      const skuUpper = String(p.sku || '').trim().toUpperCase();
      if (normalizedSet.has(skuUpper)) {
        taggedCount++;
        return { ...p, esTaller: true };
      }
      return p;
    });

    setProducts(nextProducts);
    scheduleCloudPush(nextProducts);

    return taggedCount;
  };

  // Handler: Toggle single Taller status
  const handleToggleTaller = useCallback((sku) => {
    mutateProducts(prev => prev.map(p => (p.sku === sku ? { ...p, esTaller: !p.esTaller } : p)));
  }, [mutateProducts]);

  // Handler: Save product image
  const handleSaveImage = useCallback((sku, imageUrl) => {
    mutateProducts(prev => prev.map(p => (p.sku === sku ? { ...p, imagen: imageUrl } : p)));
  }, [mutateProducts]);

  // Handler: Update workshop availability & notes
  const handleUpdateWorkshopStatus = useCallback((sku, status, nota = '') => {
    mutateProducts(prev => prev.map(p => (p.sku === sku ? { ...p, estadoTaller: status, notaTaller: nota } : p)));
  }, [mutateProducts]);

  // Handler: Delete single product from catalog
  const handleDeleteProduct = useCallback((sku) => {
    mutateProducts(prev => prev.filter(p => p.sku !== sku));
  }, [mutateProducts]);

  // Handler: Toggle No Surtir a Paseo Durango
  const handleToggleNoSurtirPaseo = useCallback((sku) => {
    mutateProducts(prev => prev.map(p => (p.sku === sku ? { ...p, noSurtirPaseo: !p.noSurtirPaseo } : p)));
  }, [mutateProducts]);

  // Handler: Toggle General Product Active/Deactivated Status
  const handleToggleDesactivado = useCallback((sku) => {
    mutateProducts(prev => prev.map(p => (p.sku === sku ? { ...p, desactivado: !p.desactivado } : p)));
  }, [mutateProducts]);

  // Handler: Toggle Producto Estrella / Prioridad Top Status
  const handleToggleEstrella = useCallback((sku) => {
    mutateProducts(prev => prev.map(p => (p.sku === sku ? { ...p, esEstrella: !p.esEstrella } : p)));
  }, [mutateProducts]);

  // Helper function to resolve best photo match according to Sergio's business rules
  const getBestPhotoForSku = (skuUpper, onlineMap) => {
    if (onlineMap[skuUpper]) return onlineMap[skuUpper];

    const parts = skuUpper.split('-');
    if (parts.length > 1) {
      const baseSku = parts[0];
      const suffix = parts[1];
      const isColorSuffix = ['G', 'P', 'R', 'N', 'B', 'DORADO', 'PLATA', 'ROSA', 'NEGRO', 'BLANCO'].includes(suffix);

      if (!isColorSuffix && onlineMap[baseSku]) {
        return onlineMap[baseSku];
      }
    }

    return null;
  };

  // Handler: Sync photos directly from live Firestore database & online web catalog
  const handleSyncCatalogPhotos = async () => {
    try {
      const onlineMap = {};

      let pageToken = '';
      const baseUrl = 'https://firestore.googleapis.com/v1/projects/catalogos-accesorizate/databases/(default)/documents/products?pageSize=300';

      while (true) {
        const url = baseUrl + (pageToken ? `&pageToken=${pageToken}` : '');
        const res = await fetch(url);
        if (!res.ok) break;
        const data = await res.json();
        const docs = data.documents || [];

        docs.forEach(doc => {
          const fields = doc.fields || {};
          const code = (fields.code?.stringValue || fields.sku?.stringValue || '').trim().toUpperCase();
          const img = fields.image?.stringValue || fields.imagen?.stringValue || fields.images?.arrayValue?.values?.[0]?.stringValue || '';
          if (code && img) {
            const fullUrl = img.startsWith('http') ? img : `https://catalogos-accesorios.web.app/${img}`;
            onlineMap[code] = fullUrl;
          }
        });

        pageToken = data.nextPageToken || '';
        if (!pageToken) break;
      }

      if (window.PRODUCTS_DATA && Array.isArray(window.PRODUCTS_DATA)) {
        window.PRODUCTS_DATA.forEach(item => {
          const code = String(item.code || '').trim().toUpperCase();
          const img = item.image;
          if (code && img && !onlineMap[code]) {
            const url = img.startsWith('http') ? img : `https://catalogos-accesorios.web.app/${img}`;
            onlineMap[code] = url;
          }
        });
      }

      let newPhotosCount = 0;
      const nextProducts = products.map(p => {
        const skuUpper = String(p.sku || '').trim().toUpperCase();
        const targetUrl = getBestPhotoForSku(skuUpper, onlineMap);
        if (targetUrl && (!p.imagen || p.imagen !== targetUrl)) {
          newPhotosCount++;
          return { ...p, imagen: targetUrl };
        }
        return p;
      });

      if (newPhotosCount > 0) {
        setProducts(nextProducts);
        scheduleCloudPush(nextProducts);
      }

      return { count: newPhotosCount };
    } catch (e) {
      console.error('Error syncing photos from Firestore:', e);
      return { count: 0, error: 'Ocurrió un error al sincronizar con el catálogo en vivo.' };
    }
  };

  // Accurate real-time statistics for Navbar (excludes deactivated and noSurtirPaseo items)
  const stats = useMemo(() => {
    const totalProducts = products.length;
    const tallerCount = products.filter(p => p.esTaller && !p.desactivado).length;
    const surtirCount = products.filter(p => {
      if (p.desactivado || p.noSurtirPaseo) return false;
      if (p.esTaller && p.stockGeneral <= 0 && (p.estadoTaller === 'sin_material' || p.estadoTaller === 'desactivado')) {
        return false;
      }
      if (p.esEstrella) {
        if (estrellaThreshold >= 999) return p.stockGeneral > 0 || p.stockPaseo <= 4;
        return p.stockPaseo <= estrellaThreshold;
      }
      return p.stockPaseo <= 0;
    }).length;

    return { totalProducts, tallerCount, surtirCount };
  }, [products, estrellaThreshold]);

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      
      {/* Top Navbar */}
      <Navbar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        stats={stats}
        syncStatus={syncStatus}
      />

      {/* Main View Container */}
      <main style={{ flex: 1, paddingBottom: '60px' }}>
        {activeTab === 'surtidor' && (
          <RestockDashboard
            products={products}
            estrellaThreshold={estrellaThreshold}
            onChangeEstrellaThreshold={handleChangeEstrellaThreshold}
            onOpenImageModal={(prod) => setSelectedProductForImage(prod)}
            onSyncCatalogPhotos={handleSyncCatalogPhotos}
            onToggleNoSurtirPaseo={handleToggleNoSurtirPaseo}
            onToggleDesactivado={handleToggleDesactivado}
            onToggleEstrella={handleToggleEstrella}
          />
        )}

        {activeTab === 'catalogo' && (
          <CatalogView
            products={products}
            onToggleTaller={handleToggleTaller}
            onOpenImageModal={(prod) => setSelectedProductForImage(prod)}
            onSyncCatalogPhotos={handleSyncCatalogPhotos}
            onDeleteProduct={handleDeleteProduct}
            onToggleNoSurtirPaseo={handleToggleNoSurtirPaseo}
            onToggleDesactivado={handleToggleDesactivado}
            onToggleEstrella={handleToggleEstrella}
          />
        )}

        {activeTab === 'taller' && (
          <WorkshopView
            products={products}
            onOpenImageModal={(prod) => setSelectedProductForImage(prod)}
            onUpdateWorkshopStatus={handleUpdateWorkshopStatus}
            onSyncCatalogPhotos={handleSyncCatalogPhotos}
          />
        )}

        {activeTab === 'importar' && (
          <ExcelImporter
            products={products}
            onUpdateStock={handleUpdateStock}
            onUpdateTallerSkus={handleUpdateTallerSkus}
            onSyncCatalogPhotos={handleSyncCatalogPhotos}
          />
        )}

        {activeTab === 'etiquetas' && (
          <LabelPrinterModal
            isOpen={true}
            onClose={() => setActiveTab('surtidor')}
            initialProducts={[]}
            allProducts={products}
          />
        )}
      </main>

      {/* Image Upload/View Modal */}
      {selectedProductForImage && (
        <ImageModal
          product={selectedProductForImage}
          onClose={() => setSelectedProductForImage(null)}
          onSaveImage={handleSaveImage}
        />
      )}

      {/* Simple Footer */}
      <footer className="no-print" style={{ textAlign: 'center', padding: '20px', borderTop: '1px solid var(--border-color)', color: 'var(--text-muted)', fontSize: '0.8rem' }}>
        Accesorizate Joyería • Vista Hermosa & Paseo Durango • Sistema de Surtido Inteligente v2.0
      </footer>

    </div>
  );
}
