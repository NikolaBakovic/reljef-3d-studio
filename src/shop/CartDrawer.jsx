import React, { useEffect, useState } from 'react';
import { Gift, Plus, ShoppingBag, Sparkles, Trash2, Truck, X, Zap } from 'lucide-react';
import {
  FREE_SHIPPING_THRESHOLD_RSD,
  GIFT_BOX_EXTRA_RSD,
  PAIR_DISCOUNT_RSD,
  PRIORITY_48H_EXTRA_RSD,
  calculateCartTotals,
  calculateOrderPrice,
  formatRsd,
  getFrameById,
} from '../engine/shopConfig.js';
import { cyrillicToLatin } from '../engine/transliterate.js';

const CHECKOUT_DRAFT_KEY = 'maketa_checkout_draft_v1';

function readCheckoutDraft() {
  try {
    return JSON.parse(localStorage.getItem(CHECKOUT_DRAFT_KEY) || 'null') || {};
  } catch {
    return {};
  }
}

export default function CartDrawer({
  isOpen,
  onClose,
  items,
  onRemoveItem,
  onClearCart,
  onOrderComplete,
  onNavigate,
}) {
  const [customer, setCustomer] = useState(() => {
    const d = readCheckoutDraft();
    return d.customer || { name: '', email: '', phone: '' };
  });
  const [shipping, setShipping] = useState(() => {
    const d = readCheckoutDraft();
    return d.shipping || { city: '', address: '', postalCode: '' };
  });
  const [giftBox, setGiftBox] = useState(false);
  const [priority48h, setPriority48h] = useState(false);
  const [dedicationText, setDedicationText] = useState('');
  const [newsletterOptIn, setNewsletterOptIn] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    try {
      localStorage.setItem(CHECKOUT_DRAFT_KEY, JSON.stringify({ customer, shipping }));
    } catch {
      // ignore storage quota errors
    }
  }, [customer, shipping]);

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

  const totals = calculateCartTotals(items, { giftBox, priority48h });
  const {
    baseSubtotalRsd,
    pairDiscountRsd,
    giftBoxRsd,
    priorityRsd,
    subtotalRsd,
    shippingRsd,
    totalRsd,
  } = totals;
  const remainingForFree =
    shippingRsd === 0 ? 0 : Math.max(0, FREE_SHIPPING_THRESHOLD_RSD - subtotalRsd);

  async function handleCheckout(e) {
    e.preventDefault();
    setError('');
    if (!items.length) return;
    setSubmitting(true);
    try {
      const payload = {
        items: items.map((it) => ({
          id: it.id,
          locationTitle: cyrillicToLatin(it.locationTitle),
          lat: it.lat,
          lon: it.lon,
          sizeMeters: it.sizeMeters,
          bearingDeg: it.bearingDeg || 0,
          printSizeMm: it.printSizeMm,
          renderStyle: it.renderStyle,
          filamentId: it.filamentId,
          detailTier: it.detailTier,
          frameId: it.frameId || 'black',
          dedication: it.dedication || '',
          note: it.note,
          priceRsd: calculateOrderPrice({ printSizeMm: it.printSizeMm, frameId: it.frameId }).subtotalRsd,
        })),
        customer,
        shipping,
        addons: {
          giftBox,
          priority48h,
          dedicationText: dedicationText.trim(),
        },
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
              Tvoja korpa ({items.length})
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
              Korpa je prazna. Pronađi svoju lokaciju u konfiguratoru i besplatno pogledaj 3D model.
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
                  <span>Imaš <strong>besplatnu dostavu</strong> širom Srbije.</span>
                ) : (
                  <span>
                    Još <strong>{formatRsd(remainingForFree)}</strong> do besplatne dostave u Srbiji.
                  </span>
                )}
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 14, marginBottom: 22 }}>
                {items.map((item) => {
                  const itemFrame = getFrameById(item.frameId);
                  const itemPriceRsd = calculateOrderPrice({
                    printSizeMm: item.printSizeMm,
                    frameId: item.frameId,
                  }).subtotalRsd;
                  return (
                  <div key={item.id} className="cart-item-card">
                    <img
                      src={item.thumbnailUrl}
                      alt={cyrillicToLatin(item.locationTitle)}
                      className="cart-item-thumb"
                    />
                    <div className="cart-item-info">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 6 }}>
                        <strong style={{ fontSize: 14, minWidth: 0 }}>{cyrillicToLatin(item.locationTitle)}</strong>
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
                        {item.printSizeMm / 10} × {item.printSizeMm / 10} cm · Mat bela maketa · {itemFrame.name}
                        {Number(item.bearingDeg)
                          ? ` · ${Number(item.bearingDeg) > 0 ? `+${item.bearingDeg}` : item.bearingDeg}°`
                          : ''}
                      </div>
                      {item.dedication && (
                        <div style={{ fontSize: 11.5, color: 'var(--shop-ink-soft)', marginTop: 4 }}>
                          Posveta: „{item.dedication}”
                        </div>
                      )}
                      {item.note && (
                        <div style={{ fontSize: 11.5, color: 'var(--shop-terracotta)', marginTop: 4 }}>
                          Napomena: {item.note}
                        </div>
                      )}
                      <div className="mono" style={{ fontWeight: 600, fontSize: 13, marginTop: 6 }}>
                        {formatRsd(itemPriceRsd)}
                      </div>
                    </div>
                  </div>
                  );
                })}
              </div>

              {/* Upsell #1: Priča u paru (-2.000 RSD) */}
              {items.length === 1 ? (
                <div className="cart-upsell-card">
                  <div className="cart-upsell-head">
                    <Sparkles size={15} style={{ flexShrink: 0, color: 'var(--shop-terracotta)' }} />
                    <strong>Dodaj 2. lokaciju i uštedi {formatRsd(PAIR_DISCOUNT_RSD)}!</strong>
                  </div>
                  <p className="cart-upsell-desc">
                    Npr. gde ste se upoznali + gde živite. Popust i besplatna dostava se aktiviraju automatski.
                  </p>
                  <button
                    type="button"
                    className="sbtn sbtn-outline sbtn-sm"
                    style={{ width: '100%' }}
                    onClick={() => {
                      onClose();
                      if (onNavigate) onNavigate('/konfigurator');
                    }}
                  >
                    <Plus size={14} />
                    Dodaj drugu lokaciju (-{formatRsd(PAIR_DISCOUNT_RSD)})
                  </button>
                </div>
              ) : (
                <div className="cart-discount-badge">
                  ✓ Otključan popust „Priča u paru”: <strong>-{formatRsd(pairDiscountRsd)}</strong>
                </div>
              )}

              {/* Upsell #2: 1-Click Order Bumps */}
              <div className="cart-bumps-wrap">
                <div className="mono" style={{ fontSize: 11, color: 'var(--shop-muted)', textTransform: 'uppercase' }}>
                  Dodatne opcije (1 klik)
                </div>

                <label className={`cart-bump-card ${giftBox ? 'active' : ''}`}>
                  <input
                    type="checkbox"
                    checked={giftBox}
                    onChange={(e) => setGiftBox(e.target.checked)}
                  />
                  <div className="cart-bump-body">
                    <div className="cart-bump-title">
                      <Gift size={14} style={{ flexShrink: 0 }} />
                      <span>Tvrda crna magnetna poklon kutija + ukrasna traka</span>
                      <span className="mono cart-bump-price">+{formatRsd(GIFT_BOX_EXTRA_RSD)}</span>
                    </div>
                    <div className="cart-bump-desc">
                      Gratis kartica sa posvetom ide unutar kutije. Stiže spremno za poklanjanje bez dodatnog uvijanja.
                    </div>
                  </div>
                </label>

                {giftBox && (
                  <input
                    type="text"
                    className="shop-input"
                    maxLength={220}
                    placeholder="Tekst posvete za poklon karticu..."
                    value={dedicationText}
                    onChange={(e) => setDedicationText(e.target.value)}
                  />
                )}

                <label className={`cart-bump-card ${priority48h ? 'active' : ''}`}>
                  <input
                    type="checkbox"
                    checked={priority48h}
                    onChange={(e) => setPriority48h(e.target.checked)}
                  />
                  <div className="cart-bump-body">
                    <div className="cart-bump-title">
                      <Zap size={14} style={{ flexShrink: 0 }} />
                      <span>Prioritetna izrada za 48 h</span>
                      <span className="mono cart-bump-price">+{formatRsd(PRIORITY_48H_EXTRA_RSD)}</span>
                    </div>
                    <div className="cart-bump-desc">
                      Tvoja maketa ide prva na štampač, idealno kad je poklon hitan.
                    </div>
                  </div>
                </label>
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
                  placeholder="Email adresa (opciono, za potvrdu)"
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
                    inputMode="numeric"
                    pattern="[0-9]*"
                    autoComplete="postal-code"
                    placeholder="Pošt. br. (opc.)"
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
                  <span>Šaljite mi mejlom nove gradove i popuste</span>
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
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, color: 'var(--shop-ink-soft)', marginBottom: 3 }}>
              <span>Makete</span>
              <span className="mono">{formatRsd(baseSubtotalRsd)}</span>
            </div>
            {pairDiscountRsd > 0 && (
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, color: '#1c5c3c', fontWeight: 600, marginBottom: 3 }}>
                <span>Popust „Priča u paru”</span>
                <span className="mono">-{formatRsd(pairDiscountRsd)}</span>
              </div>
            )}
            {giftBoxRsd > 0 && (
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, color: 'var(--shop-ink-soft)', marginBottom: 3 }}>
                <span>Poklon kutija + traka</span>
                <span className="mono">+{formatRsd(giftBoxRsd)}</span>
              </div>
            )}
            {priorityRsd > 0 && (
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, color: 'var(--shop-ink-soft)', marginBottom: 3 }}>
                <span>Prioritetna izrada 48 h</span>
                <span className="mono">+{formatRsd(priorityRsd)}</span>
              </div>
            )}
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, marginBottom: 6 }}>
              <span>Dostava</span>
              <span className="mono">{shippingRsd === 0 ? 'Besplatna' : formatRsd(shippingRsd)}</span>
            </div>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                fontSize: 17,
                fontWeight: 600,
                marginBottom: 10,
                paddingTop: 6,
                borderTop: '1px solid var(--shop-line)',
              }}
            >
              <span>Ukupno pouzećem</span>
              <span className="mono">{formatRsd(totalRsd)}</span>
            </div>
            <div style={{ fontSize: 11.5, color: 'var(--shop-ink-soft)', marginBottom: 10 }}>
              0 RSD unapred · Garancija tačnosti mape i bezbedne dostave · Plaćaš gotovinom kuriru kad paket stigne.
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
