import React, { useState, useEffect } from 'react';
import { X, Check, Image as ImageIcon, Trash2 } from 'lucide-react';

// Compress uploaded image via HTML5 Canvas so Base64 stays lightweight (~20-35 KB) for localStorage & Firebase
function compressImageFile(file, maxDim = 420, quality = 0.82) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('No se pudo leer la imagen.'));
    reader.onload = (evt) => {
      const img = new Image();
      img.onerror = () => reject(new Error('Formato de imagen inválido.'));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = evt.target.result;
    };
    reader.readAsDataURL(file);
  });
}

export default function ImageModal({ product, onClose, onSaveImage }) {
  const [imageUrl, setImageUrl] = useState('');
  const [preview, setPreview] = useState('');
  const [compressing, setCompressing] = useState(false);

  useEffect(() => {
    if (product) {
      setImageUrl(product.imagen || '');
      setPreview(product.imagen || '');
    }
  }, [product]);

  if (!product) return null;

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setCompressing(true);
    try {
      const compressedDataUrl = await compressImageFile(file);
      setPreview(compressedDataUrl);
      setImageUrl(compressedDataUrl);
    } catch (err) {
      console.error('Error comprimiendo imagen:', err);
    } finally {
      setCompressing(false);
      e.target.value = '';
    }
  };

  const handleUrlChange = (e) => {
    const val = e.target.value;
    setImageUrl(val);
    setPreview(val);
  };

  const handleClearImage = () => {
    setImageUrl('');
    setPreview('');
  };

  const handleSave = () => {
    onSaveImage(product.sku, imageUrl.trim());
    onClose();
  };

  return (
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        background: 'rgba(0, 0, 0, 0.78)',
        backdropFilter: 'blur(4px)',
        zIndex: 1000,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '20px'
      }}
      onClick={onClose}
    >
      <div
        className="glass-card animate-fade-in"
        style={{
          maxWidth: '520px',
          width: '100%',
          background: '#121212',
          border: '1px solid var(--border-color)',
          padding: '24px',
          position: 'relative'
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close Button */}
        <button
          onClick={onClose}
          style={{
            position: 'absolute',
            top: '16px',
            right: '16px',
            background: 'none',
            border: 'none',
            color: 'var(--text-muted)',
            cursor: 'pointer'
          }}
        >
          <X size={24} />
        </button>

        <h3 style={{ fontSize: '1.25rem', color: '#fff', marginBottom: '4px' }}>Fotografía del Producto</h3>
        <p style={{ color: 'var(--gold-primary)', fontFamily: 'monospace', fontWeight: 'bold', fontSize: '0.95rem', marginBottom: '16px' }}>
          {product.sku} - {product.nombre}
        </p>

        {/* Image Preview Box */}
        <div
          style={{
            width: '100%',
            height: '240px',
            borderRadius: 'var(--radius-md)',
            background: '#09090b',
            border: '1px solid var(--border-color)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            overflow: 'hidden',
            marginBottom: '20px',
            position: 'relative'
          }}
        >
          {compressing ? (
            <p style={{ color: 'var(--gold-primary)', fontSize: '0.9rem' }}>Optimizando imagen...</p>
          ) : preview ? (
            <img src={preview} alt={product.nombre} style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
          ) : (
            <div style={{ textAlign: 'center', color: 'var(--text-muted)' }}>
              <ImageIcon size={48} style={{ opacity: 0.4, marginBottom: '8px' }} />
              <p style={{ fontSize: '0.85rem' }}>Sin fotografía asignada</p>
            </div>
          )}
        </div>

        {/* Input Methods */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', marginBottom: '24px' }}>
          
          {/* File Upload */}
          <div>
            <label style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: '600', display: 'block', marginBottom: '6px' }}>
              SUBIR FOTO DESDE TU DISPOSITIVO (Compresión automática HD ligera):
            </label>
            <input
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className="input-field"
              style={{ cursor: 'pointer' }}
            />
          </div>

          {/* URL Input */}
          <div>
            <label style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: '600', display: 'block', marginBottom: '6px' }}>
              O PEGAR ENLACE / URL DE IMAGEN:
            </label>
            <input
              type="url"
              className="input-field"
              placeholder="https://..."
              value={imageUrl.startsWith('data:') ? '' : imageUrl}
              onChange={handleUrlChange}
            />
          </div>

        </div>

        {/* Footer Actions */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
          <div>
            {preview && (
              <button className="btn btn-danger" onClick={handleClearImage} style={{ padding: '8px 12px', fontSize: '0.8rem' }}>
                <Trash2 size={14} /> Quitar Foto
              </button>
            )}
          </div>
          <div style={{ display: 'flex', gap: '10px' }}>
            <button className="btn btn-outline" onClick={onClose}>Cancelar</button>
            <button className="btn btn-gold" onClick={handleSave} disabled={compressing}>
              <Check size={18} /> Guardar Imagen
            </button>
          </div>
        </div>

      </div>
    </div>
  );
}
