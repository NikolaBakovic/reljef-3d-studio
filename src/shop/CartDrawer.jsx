import React, { useState } from 'react';
import { ShoppingBag, Trash2, Truck, X } from 'lucide-react';
import {
  FREE_SHIPPING_THRESHOLD_RSD,
  STANDARD_SHIPPING_RSD,
  formatRsd,
} from '../engine/shopConfig.js';

export default function CartDrawer({ isOpen, onClose, items, onRemoveItem, onClearCart, onOrderComplete }) {
  const [customer, setCustomer] = useState({ name: '', email: '', phone: '' });
  const [shipping, setShipping] = useState({ city: '', address: '', postalCode: '' });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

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
          <button className="sbtn sbtn-outline sbtn-sm" onClick={onClose} style={{ padding: '6px 10px' }}>
            <X size={16} />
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
                  <div
                    key={item.id}
                    style={{
                      border: '1px solid var(--shop-line)',
                      background: 'var(--shop-card)',
                      padding: 12,
                      display: 'grid',
                      gridTemplateColumns: '92px 1fr',
                      gap: 12,
                    }}
                  >
                    <img
                      src={item.thumbnailUrl}
                      alt={item.locationTitle}
                      style={{ width: 92, height: 69, objectFit: 'cover', border: '1px solid var(--shop-line)' }}
                    />
                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                        <strong style={{ fontSize: 14 }}>{item.locationTitle}</strong>
                        <button
                          onClick={() => onRemoveItem(item.id)}
                          title="Ukloni"
                          style={{
                            background: 'none',
                            border: 'none',
                            cursor: 'pointer',
                            color: 'var(--shop-muted)',
                            padding: 2,
                          }}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                      <div className="mono" style={{ fontSize: 11, color: 'var(--shop-ink-soft)', marginTop: 4 }}>
                        {item.printSizeMm / 10} × {item.printSizeMm / 10} cm · Mat bela maketa · Crni ram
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
                  placeholder="Ime i prezime *"
                  value={customer.name}
                  onChange={(e) => setCustomer({ ...customer, name: e.target.value })}
                />
                <input
                  className="shop-input"
                  type="email"
                  required
                  placeholder="Email adresa *"
                  value={customer.email}
                  onChange={(e) => setCustomer({ ...customer, email: e.target.value })}
                />
                <input
                  className="shop-input"
                  required
                  placeholder="Broj telefona (za kurira) *"
                  value={customer.phone}
                  onChange={(e) => setCustomer({ ...customer, phone: e.target.value })}
                />
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 120px', gap: 8 }}>
                  <input
                    className="shop-input"
                    required
                    placeholder="Grad / Opština *"
                    value={shipping.city}
                    onChange={(e) => setShipping({ ...shipping, city: e.target.value })}
                  />
                  <input
                    className="shop-input"
                    required
                    placeholder="Poštanski br."
                    value={shipping.postalCode}
                    onChange={(e) => setShipping({ ...shipping, postalCode: e.target.value })}
                  />
                </div>
                <input
                  className="shop-input"
                  required
                  placeholder="Ulica i broj *"
                  value={shipping.address}
                  onChange={(e) => setShipping({ ...shipping, address: e.target.value })}
                />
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
              {submitting ? 'Šaljem porudžbinu...' : 'Potvrdi porudžbinu (Pouzećem)'}
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}
