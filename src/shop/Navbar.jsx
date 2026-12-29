import React, { useEffect, useState } from 'react';
import { Menu, ShoppingBag, X } from 'lucide-react';

export default function Navbar({ route, onNavigate, cartCount, onOpenCart }) {
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    setMenuOpen(false);
  }, [route]);

  useEffect(() => {
    if (!menuOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [menuOpen]);

  const navigateAndClose = (path) => {
    setMenuOpen(false);
    onNavigate(path);
  };

  const scrollToSection = (sectionId) => {
    setMenuOpen(false);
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
    <>
      <header className="shop-nav">
        <div className="shop-nav-inner">
          <button className="shop-brand" onClick={() => navigateAndClose('/')}>
            <span className="shop-brand-word">MAKETA</span>
            <span className="shop-brand-city">Radionica u Srbiji</span>
          </button>

          <nav className="shop-nav-links">
            <button className="shop-nav-link" onClick={() => scrollToSection('kolekcija')}>
              Kolekcija
            </button>
            <button
              className={`shop-nav-link ${route === '/konfigurator' ? 'active' : ''}`}
              onClick={() => navigateAndClose('/konfigurator')}
            >
              Konfigurator
            </button>
            <button className="shop-nav-link" onClick={() => scrollToSection('detalji')}>
              Formati i izrada
            </button>
            <button className="shop-nav-link" onClick={() => scrollToSection('faq')}>
              Pitanja
            </button>
            <button
              className={`shop-nav-link ${route === '/investitori' ? 'active' : ''}`}
              onClick={() => navigateAndClose('/investitori')}
            >
              Za investitore
            </button>
            <button
              className={`shop-nav-link ${route === '/o-nama' ? 'active' : ''}`}
              onClick={() => navigateAndClose('/o-nama')}
            >
              O nama
            </button>
          </nav>

          <div className="shop-nav-actions">
            <button
              className="sbtn sbtn-outline sbtn-sm shop-cart-btn"
              onClick={onOpenCart}
              aria-label={`Korpa (${cartCount})`}
            >
              <ShoppingBag size={15} />
              <span className="shop-cart-label mono">Korpa</span>
              <span className="shop-cart-count mono">{cartCount}</span>
            </button>
            <button
              className="sbtn sbtn-primary sbtn-sm shop-nav-cta-desktop"
              onClick={() => navigateAndClose('/konfigurator')}
            >
              Besplatan 3D pregled
            </button>
            <button
              className="shop-menu-btn"
              type="button"
              aria-label={menuOpen ? 'Zatvori meni' : 'Otvori meni'}
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((v) => !v)}
            >
              {menuOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>
      </header>

      {menuOpen && (
        <div className="shop-mobile-drawer-backdrop" onClick={() => setMenuOpen(false)}>
          <nav
            className="shop-mobile-drawer"
            aria-label="Mobilna navigacija"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="shop-mobile-drawer-head">
              <span className="shop-brand-word">MAKETA</span>
              <button
                type="button"
                className="shop-menu-btn"
                aria-label="Zatvori meni"
                onClick={() => setMenuOpen(false)}
              >
                <X size={20} />
              </button>
            </div>

            <div className="shop-mobile-drawer-links">
              <button className="shop-mobile-link" onClick={() => scrollToSection('kolekcija')}>
                Kolekcija
              </button>
              <button
                className={`shop-mobile-link ${route === '/konfigurator' ? 'active' : ''}`}
                onClick={() => navigateAndClose('/konfigurator')}
              >
                Konfigurator
              </button>
              <button className="shop-mobile-link" onClick={() => scrollToSection('detalji')}>
                Formati i izrada
              </button>
              <button className="shop-mobile-link" onClick={() => scrollToSection('faq')}>
                Pitanja
              </button>
              <button
                className={`shop-mobile-link ${route === '/investitori' ? 'active' : ''}`}
                onClick={() => navigateAndClose('/investitori')}
              >
                Za investitore
              </button>
              <button
                className={`shop-mobile-link ${route === '/o-nama' ? 'active' : ''}`}
                onClick={() => navigateAndClose('/o-nama')}
              >
                O nama
              </button>
              <button
                className={`shop-mobile-link ${route === '/dostava' ? 'active' : ''}`}
                onClick={() => navigateAndClose('/dostava')}
              >
                Dostava i pakovanje
              </button>
              <button
                className={`shop-mobile-link ${route === '/kontakt' ? 'active' : ''}`}
                onClick={() => navigateAndClose('/kontakt')}
              >
                Kontakt
              </button>
            </div>

            <div className="shop-mobile-drawer-foot">
              <button
                className="sbtn sbtn-primary"
                style={{ width: '100%' }}
                onClick={() => navigateAndClose('/konfigurator')}
              >
                Besplatan 3D pregled
              </button>
              <div className="shop-mobile-drawer-note mono">
                0 RSD unapred · Plaćanje pouzećem kuriru
              </div>
            </div>
          </nav>
        </div>
      )}
    </>
  );
}
