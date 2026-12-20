import React from 'react';
import { ShoppingBag } from 'lucide-react';

export default function Navbar({ route, onNavigate, cartCount, onOpenCart }) {
  const scrollToSection = (sectionId) => {
    if (route !== '/') {
      onNavigate('/');
      setTimeout(() => {
        document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
      }, 80);
    } else {
      document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <header className="shop-nav">
      <div className="shop-nav-inner">
        <button className="shop-brand" onClick={() => onNavigate('/')}>
          <span className="shop-brand-word">MAKETA</span>
          <span className="shop-brand-city">Ručna izrada · Srbija</span>
        </button>

        <nav className="shop-nav-links">
          <button className="shop-nav-link" onClick={() => scrollToSection('kolekcija')}>
            Kolekcija
          </button>
          <button
            className={`shop-nav-link ${route === '/konfigurator' ? 'active' : ''}`}
            onClick={() => onNavigate('/konfigurator')}
          >
            Konfigurator
          </button>
          <button className="shop-nav-link" onClick={() => scrollToSection('detalji')}>
            Izrada i formati
          </button>
          <button className="shop-nav-link" onClick={() => scrollToSection('faq')}>
            Česta pitanja
          </button>
          <button
            className={`shop-nav-link ${route === '/o-nama' ? 'active' : ''}`}
            onClick={() => onNavigate('/o-nama')}
          >
            O nama
          </button>
        </nav>

        <div className="shop-nav-actions">
          <button className="sbtn sbtn-outline sbtn-sm" onClick={onOpenCart}>
            <ShoppingBag size={14} />
            <span className="mono">Korpa ({cartCount})</span>
          </button>
          <button className="sbtn sbtn-primary sbtn-sm" onClick={() => onNavigate('/konfigurator')}>
            Napravi svoju maketu
          </button>
        </div>
      </div>
    </header>
  );
}
