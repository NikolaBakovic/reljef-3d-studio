import React from 'react';
import NewsletterSignup from './NewsletterSignup.jsx';

export default function Footer({ onNavigate }) {
  return (
    <footer className="shop-footer">
      <div className="shop-container">
        <div className="shop-footer-grid">
          <div>
            <div style={{ fontFamily: 'var(--font-serif)', fontSize: 32, letterSpacing: '0.08em', marginBottom: 10 }}>
              MAKETA
            </div>
            <p style={{ color: '#b7afa3', fontSize: 13.5, lineHeight: 1.65, maxWidth: 340, margin: '0 0 14px' }}>
              Domaća radionica u Srbiji. Svaku maketu pravimo po pravim mapama i visinama terena,
              ručno proveravamo pre štampe i uramljujemo kod nas.
            </p>
            <div className="mono" style={{ fontSize: 11, color: '#8d867a' }}>
              DOMAĆI BREND · RUČNA IZRADA U SRBIJI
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
            <button className="footer-link" onClick={() => onNavigate('/investitori')}>
              Za investitore (B2B)
            </button>
            <button className="footer-link" onClick={() => onNavigate('/kontakt')}>
              Kontakt i posebni zahtevi
            </button>
          </div>

          <div>
            <div className="mono" style={{ fontSize: 11, color: '#8d867a', marginBottom: 12, textTransform: 'uppercase' }}>
              Plaćanje i podrška
            </div>
            <div style={{ fontSize: 13, color: '#b7afa3', lineHeight: 1.65 }}>
              Plaćanje pouzećem kuriru pri preuzimanju širom Srbije.
              <br />
              <a href="mailto:nikolabakovic30@gmail.com" className="footer-mail-link">
                nikolabakovic30@gmail.com
              </a>{' '}
              · Srbija
            </div>
            <NewsletterSignup variant="footer" source="footer" />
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
          <span>© {new Date().getFullYear()} MAKETA · Sva prava zadržana</span>
          <span className="mono">MAT BELA MAKETA · 18 / 24 CM · 0 RSD UNAPRED</span>
        </div>
      </div>
    </footer>
  );
}
