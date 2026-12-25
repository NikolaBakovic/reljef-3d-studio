import React, { useEffect, useState } from 'react';
import { ShoppingBag, Trash2, Truck, X } from 'lucide-react';
import {
  FREE_SHIPPING_THRESHOLD_RSD,
  STANDARD_SHIPPING_RSD,
  formatRsd,
} from '../engine/shopConfig.js';

export default function CartDrawer({ isOpen, onClose, items, onRemoveItem, onClearCart, onOrderComplete }) {
  const [customer, setCustomer] = useState({ name: '', email: '', phone: '' });
  const [shipping, setShipping] = useState({ city: '', address: '', postalCode: '' });
  const [newsletterOptIn, setNewsletterOptIn] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const subtotalRsd = items.reduce((s, it) => s + (it.priceRsd || 0), 0);
  const shippingRsd =
    subtotalRsd === 0 || subtotalRsd >= FREE_SHIPPING_THRESHOLD_RSD ? 0 : STANDARD_SHIPPING_RSD;
  const totalRsd = subtotalRsd + shippingRsd;
  const remainingForFree = Math.max(0, FREE_SHIPPING_THRESHOLD_RSD - subtotalRsd);

  async function handleCheckout(e) {
    e.preventDefault();
    setError('');
    if (!items.length) return;
    setSubmitting(true);
    try {
      const payload = {
        items: items.map((it) => ({
          id: it.id,
          locationTitle: it.locationTitle,
          lat: it.lat,
          lon: it.lon,
          sizeMeters: it.sizeMeters,
          bearingDeg: it.bearingDeg || 0,
          printSizeMm: it.printSizeMm,
          renderStyle: it.renderStyle,
          filamentId: it.filamentId,
          detailTier: it.detailTier,
          frameId: it.frameId,
          note: it.note,
          priceRsd: it.priceRsd,
        })),
        customer,
        shipping,
        newsletterOptIn,
        paymentMethod: 'cod',
      };

      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Greška pri slanju porudžbine.');

      try {
        sessionStorage.setItem('maketa_last_order', JSON.stringify(data));
      } catch {
        // ignore storage errors
      }

      onClearCart();
      onClose();
      onOrderComplete(data);
    } catch (err) {
      setError(err.message || 'Slanje porudžbine trenutno nije dostupno.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="drawer-backdrop" onClick={onClose}>
      <aside className="drawer-panel" onClick={(e) => e.stopPropagation()}>
        <div className="drawer-head">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <ShoppingBag size={18} />
            <span className="serif" style={{ fontSize: 24 }}>
              Vaša korpa ({items.length})
            </span>
          </div>
          <button
            type="button"
            className="sbtn sbtn-outline sbtn-sm drawer-close-btn"
            aria-label="Zatvori korpu"
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </div>

        <div className="drawer-body">
          {items.length === 0 ? (
            <div style={{ padding: '48px 12px', textAlign: 'center', color: 'var(--shop-muted)' }}>
              Korpa je trenutno prazna. Generišite svoju 3D maketu u konfiguratoru i dodajte je ovde.
            </div>
          ) : (
            <>
              <div
                style={{
                  padding: '10px 12px',
                  background: 'var(--shop-surface)',
                  border: '1px solid var(--shop-line)',
                  fontSize: 12.5,
                  marginBottom: 16,
                }}
              >
                {remainingForFree === 0 ? (
                  <span>Ostvarili ste <strong>besplatnu dostavu</strong> širom Srbije.</span>
                ) : (
                  <span>
                    Još <strong>{formatRsd(remainingForFree)}</strong> do besplatne dostave u Srbiji.
                  </span>
                )}
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 14, marginBottom: 22 }}>
                {items.map((item) => (
                  <div key={item.id} className="cart-item-card">
                    <img
                      src={item.thumbnailUrl}
                      alt={item.locationTitle}
                      className="cart-item-thumb"
                    />
                    <div className="cart-item-info">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 6 }}>
                        <strong style={{ fontSize: 14, minWidth: 0 }}>{item.locationTitle}</strong>
                        <button
                          type="button"
                          className="cart-item-remove"
                          onClick={() => onRemoveItem(item.id)}
                          aria-label="Ukloni stavku"
                          title="Ukloni"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                      <div className="mono" style={{ fontSize: 11, color: 'var(--shop-ink-soft)', marginTop: 4 }}>
                        {item.printSizeMm / 10} × {item.printSizeMm / 10} cm · Mat bela maketa · Crni ram
                        {Number(item.bearingDeg)
                          ? ` · ${Number(item.bearingDeg) > 0 ? `+${item.bearingDeg}` : item.bearingDeg}°`
                          : ''}
                      </div>
                      {item.note && (
                        <div style={{ fontSize: 11.5, color: 'var(--shop-terracotta)', marginTop: 4 }}>
                          Napomena: {item.note}
                        </div>
                      )}
                      <div className="mono" style={{ fontWeight: 600, fontSize: 13, marginTop: 6 }}>
                        {formatRsd(item.priceRsd)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <form id="maketa-order-form" onSubmit={handleCheckout} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div className="mono" style={{ fontSize: 11, color: 'var(--shop-muted)', textTransform: 'uppercase' }}>
                  Podaci za dostavu (Plaćanje pouzećem)
                </div>
                <input
                  className="shop-input"
                  required
                  autoComplete="name"
                  placeholder="Ime i prezime *"
                  value={customer.name}
                  onChange={(e) => setCustomer({ ...customer, name: e.target.value })}
                />
                <input
                  className="shop-input"
                  type="email"
                  autoComplete="email"
                  autoCapitalize="none"
                  required
                  placeholder="Email adresa *"
                  value={customer.email}
                  onChange={(e) => setCustomer({ ...customer, email: e.target.value })}
                />
                <input
                  className="shop-input"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  required
                  placeholder="Broj telefona (za kurira) *"
                  value={customer.phone}
                  onChange={(e) => setCustomer({ ...customer, phone: e.target.value })}
                />
                <div className="cart-city-grid">
                  <input
                    className="shop-input"
                    required
                    autoComplete="address-level2"
                    placeholder="Grad / Opština *"
                    value={shipping.city}
                    onChange={(e) => setShipping({ ...shipping, city: e.target.value })}
                  />
                  <input
                    className="shop-input"
                    required
                    inputMode="numeric"
                    pattern="[0-9]*"
                    autoComplete="postal-code"
                    placeholder="Pošt. br. *"
                    value={shipping.postalCode}
                    onChange={(e) => setShipping({ ...shipping, postalCode: e.target.value })}
                  />
                </div>
                <input
                  className="shop-input"
                  required
                  autoComplete="street-address"
                  placeholder="Ulica i broj *"
                  value={shipping.address}
                  onChange={(e) => setShipping({ ...shipping, address: e.target.value })}
                />
                <label className="cart-optin-label">
                  <input
                    type="checkbox"
                    checked={newsletterOptIn}
                    onChange={(e) => setNewsletterOptIn(e.target.checked)}
                  />
                  <span>Obavesti me mejlom o novim gradovima i akcijama (newsletter)</span>
                </label>
                {error && (
                  <div style={{ padding: 10, background: '#f9e3e1', color: '#9c2c23', fontSize: 12.5 }}>{error}</div>
                )}
              </form>
            </>
          )}
        </div>

        {items.length > 0 && (
          <div className="drawer-foot">
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 4 }}>
              <span>Dostava</span>
              <span className="mono">{shippingRsd === 0 ? 'Besplatna' : formatRsd(shippingRsd)}</span>
            </div>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                fontSize: 17,
                fontWeight: 600,
                marginBottom: 14,
              }}
            >
              <span>Ukupno</span>
              <span className="mono">{formatRsd(totalRsd)}</span>
            </div>
            <div style={{ fontSize: 12, color: 'var(--shop-ink-soft)', marginBottom: 10 }}>
              Plaćanje pouzećem — gotovinom kuriru prilikom preuzimanja paketa.
            </div>
            <button
              type="submit"
              form="maketa-order-form"
              className="sbtn sbtn-primary"
              style={{ width: '100%' }}
              disabled={submitting}
            >
              <Truck size={15} />
              {submitting ? 'Pripremam i šaljem porudžbinu...' : 'Potvrdi porudžbinu (Pouzećem)'}
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}
