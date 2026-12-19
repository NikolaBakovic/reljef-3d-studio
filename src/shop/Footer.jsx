import React from 'react';

export default function Footer({ onNavigate }) {
  return (
    <footer className="shop-footer">
      <div className="shop-container">
        <div className="shop-footer-grid">
          <div>
            <div style={{ fontFamily: 'var(--font-serif)', fontSize: 32, letterSpacing: '0.08em', marginBottom: 10 }}>
              RELJEF
            </div>
            <p style={{ color: '#b7afa3', fontSize: 13.5, lineHeight: 1.65, maxWidth: 340, margin: '0 0 14px' }}>
              Domaći arhitektonski studio u Beogradu. Svaki reljef projektujemo iz realnih topografskih podataka,
              ručno proveravamo pre štampe i uramljujemo u Srbiji.
            </p>
            <div className="mono" style={{ fontSize: 11, color: '#8d867a' }}>
              44.8125° N · 20.4612° E · RUČNA IZRADA U SRBIJI
            </div>
          </div>

          <div>
            <div className="mono" style={{ fontSize: 11, color: '#8d867a', marginBottom: 12, textTransform: 'uppercase' }}>
              Poručivanje
            </div>
            <button className="footer-link" onClick={() => onNavigate('/konfigurator')}>
              Konfigurator lokacije
            </button>
            <button className="footer-link" onClick={() => onNavigate('/dostava')}>
              Isporuka i pakovanje
            </button>
            <button className="footer-link" onClick={() => onNavigate('/uslovi')}>
              Uslovi i reklamacije
            </button>
          </div>

          <div>
            <div className="mono" style={{ fontSize: 11, color: '#8d867a', marginBottom: 12, textTransform: 'uppercase' }}>
              Radionica
            </div>
            <button className="footer-link" onClick={() => onNavigate('/o-nama')}>
              O nama i proizvodnji
            </button>
            <button className="footer-link" onClick={() => onNavigate('/kontakt')}>
              Kontakt i posebni zahtevi
            </button>
            <button className="footer-link" onClick={() => onNavigate('/studio')}>
              Pro Studio (STL alat)
            </button>
          </div>

          <div>
            <div className="mono" style={{ fontSize: 11, color: '#8d867a', marginBottom: 12, textTransform: 'uppercase' }}>
              Plaćanje & Podrška
            </div>
            <div style={{ fontSize: 13, color: '#b7afa3', lineHeight: 1.65 }}>
              Visa · Mastercard · Apple Pay preko DodoPayments sigurnog procesora.
              <br />
              studio@reljef3d.rs · Beograd
            </div>
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 12,
            paddingTop: 22,
            fontSize: 12,
            color: '#8d867a',
          }}
        >
          <span>© {new Date().getFullYear()} RELJEF Studio Beograd · Sva prava zadržana</span>
          <span className="mono">MAT BELI PLA · 18 / 24 CM · DODO PAYMENTS</span>
        </div>
      </div>
    </footer>
  );
}
