import React, { useEffect } from 'react';
import { Download, Mail, X } from 'lucide-react';

export default function RenderModal({ renderData, locationTitle, onClose, onDownloadPng, onGoToEmail }) {
  useEffect(() => {
    if (!renderData) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [renderData, onClose]);

  if (!renderData) return null;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <div style={{ fontSize: 11, letterSpacing: '0.14em', textTransform: 'uppercase', color: '#8a8378' }}>
              Studio Render · {renderData.width} × {renderData.height} px
            </div>
            <div style={{ fontSize: 17, fontWeight: 700, marginTop: 2 }}>{locationTitle || '3D Model'}</div>
          </div>
          <button className="btn btn-secondary btn-sm modal-close-btn" onClick={onClose} aria-label="Zatvori">
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          <img className="render-preview-img" src={renderData.dataUrl} alt="Studio Render" />
        </div>

        <div className="modal-footer">
          <span style={{ fontSize: 12.5, color: '#6b655c' }}>
            Ovaj render je spreman za preuzimanje i automatski će biti priložen uz mejl sa 3D STL fajlom.
          </span>
          <div className="modal-actions">
            <button className="btn btn-secondary" onClick={onDownloadPng}>
              <Download size={15} />
              Preuzmi PNG
            </button>
            <button className="btn btn-accent" onClick={onGoToEmail}>
              <Mail size={15} />
              Pošalji 3D STL na Mejl
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
