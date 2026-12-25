import React, { useState } from 'react';
import { ArrowRight, ChevronDown, Sparkles } from 'lucide-react';
import { CURATED_LOCATIONS, FAQ_ITEMS, SHOP_SIZES, formatRsd } from '../engine/shopConfig.js';
import NewsletterSignup from './NewsletterSignup.jsx';

export default function HomePage({ onNavigate, onSelectLocation }) {
  const [openFaq, setOpenFaq] = useState(0);

  return (
    <div>
      {/* 1. Editorial Hero */}
      <section className="shop-hero">
        <div className="shop-container">
          <div className="shop-hero-grid">
            <div>
              <div className="shop-kicker">
                <span>DOMAĆI BREND · RUČNA IZRADA U SRBIJI</span>
              </div>
              <h1 className="shop-hero-h1">
                Grad koji nosiš u sebi, <em>izvajan u milimetar.</em>
              </h1>
              <p className="shop-hero-lead">
                Izaberi bilo koju tačku na planeti — od svog kvarta u Srbiji do ulica Pariza i Rima. Generišemo 5
                pregleda iz različitih uglova i animaciju gradnje, a zatim ručno izrađujemo uramljenu maketu u našoj
                radionici u Srbiji.
              </p>

              <div className="shop-hero-cta">
                <button className="sbtn sbtn-primary" onClick={() => onNavigate('/konfigurator')}>
                  Napravi svoju maketu
                  <ArrowRight size={15} />
                </button>
                <button
                  className="sbtn sbtn-outline"
                  onClick={() => document.getElementById('kolekcija')?.scrollIntoView({ behavior: 'smooth' })}
                >
                  Odabrani gradovi
                </button>
              </div>

              <div className="shop-hero-specs">
                <div>
                  <div className="shop-spec-val">Mat bela maketa</div>
                  <div className="shop-spec-label">Crni ram i plava reka</div>
                </div>
                <div>
                  <div className="shop-spec-val">18 / 24 cm</div>
                  <div className="shop-spec-label">Dva formata iz jednog komada</div>
                </div>
                <div>
                  <div className="shop-spec-val">od {formatRsd(SHOP_SIZES[0].baseRsd)}</div>
                  <div className="shop-spec-label">Ručna izrada u Srbiji</div>
                </div>
              </div>
            </div>

            <div className="shop-hero-frame">
              <img
                src="/renders/hero-beograd.png"
                alt="MAKETA — 3D arhitektonska maketa Beograda i Kalemegdana"
              />
              <div className="shop-frame-caption">
                <span>BEOGRAD · KALEMEGDAN & UŠĆE</span>
                <span>24 × 24 CM · 1 : 3.950</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Provenance Strip */}
      <section className="shop-strip">
        <div className="shop-container">
          <div className="shop-strip-grid">
            <div className="shop-strip-item">
              <div className="shop-strip-title">Domaća izrada u Srbiji</div>
              <div className="shop-strip-desc">
                Ručna provera svakog modela, čista mat završnica i uramljivanje bez posrednika.
              </div>
            </div>
            <div className="shop-strip-item">
              <div className="shop-strip-title">5 uglova + animacija gradnje</div>
              <div className="shop-strip-desc">
                Vidiš lokaciju iz svih ključnih uglova i pustiš 360° animaciju pre poručivanja.
              </div>
            </div>
            <div className="shop-strip-item">
              <div className="shop-strip-title">Reka od plavog papira</div>
              <div className="shop-strip-desc">
                Korito glatko spušteno do svetloplavog galerijskog papira u dnu rama.
              </div>
            </div>
            <div className="shop-strip-item">
              <div className="shop-strip-title">Isporuka za 3–5 dana</div>
              <div className="shop-strip-desc">
                Besplatna dostava brzom poštom širom Srbije za porudžbine preko 10.000 RSD.
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Curated 7 Showcase Cities */}
      <section className="shop-section" id="kolekcija">
        <div className="shop-container">
          <div className="shop-section-head">
            <div>
              <div className="shop-kicker">ODABRANE LOKACIJE · 07 IZDANJA</div>
              <h2 className="shop-h2">Proverene kompozicije spremne za prilagođavanje</h2>
            </div>
            <p className="shop-sub">
              Svaka lokacija ispod je ručno testirana i podešena za optimalan odnos ulica, zgrada i reka. Klikni da je
              otvoriš u konfiguratoru ili odaberi bilo koju drugu tačku na svetu.
            </p>
          </div>

          <div className="curated-grid">
            {CURATED_LOCATIONS.map((loc, idx) => (
              <article key={loc.id} className={`curated-card ${idx === 0 ? 'featured' : ''}`}>
                <div className="curated-img-wrap">
                  <img src={loc.renderImage} alt={`${loc.city} — ${loc.name}`} loading="lazy" />
                  <span className="curated-tag">{loc.tag}</span>
                </div>
                <div className="curated-body">
                  <h3 className="curated-title">
                    {loc.city} — {loc.name}
                  </h3>
                  <p className="curated-desc">{loc.description}</p>
                  <div className="curated-foot">
                    <span className="curated-price">Od {formatRsd(SHOP_SIZES[0].baseRsd)}</span>
                    <button className="sbtn sbtn-outline sbtn-sm" onClick={() => onSelectLocation(loc)}>
                      Prilagodi lokaciju →
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 4. Streamlined Process & Two Formats */}
      <section className="shop-section" id="detalji">
        <div className="shop-container">
          <div className="shop-section-head">
            <div>
              <div className="shop-kicker">JEDNOSTAVAN PROCES · DVA FORMATA</div>
              <h2 className="shop-h2">Od tvoje lokacije do gotovog rama</h2>
            </div>
          </div>

          <div className="compare-grid">
            <div className="compare-card">
              <img src="/renders/beograd-hram.png" alt="Izbor lokacije i formata" className="compare-img" />
              <div className="mono" style={{ fontSize: 11, color: 'var(--shop-terracotta)', marginBottom: 6 }}>
                01 · IZABERI MESTO
              </div>
              <h3 className="serif" style={{ fontSize: 26, margin: '0 0 8px' }}>
                Bilo koji grad ili adresa
              </h3>
              <p className="shop-sub" style={{ fontSize: 13.5 }}>
                Pronađi svoju ulicu, kvart ili omiljeni grad na mapi i izaberi format 18 × 18 cm ili 24 × 24 cm.
              </p>
            </div>

            <div className="compare-card">
              <img src="/renders/pariz-ajfel.png" alt="5 uglova i 360 animacija gradnje" className="compare-img" />
              <div className="mono" style={{ fontSize: 11, color: 'var(--shop-terracotta)', marginBottom: 6 }}>
                02 · 5 UGLOVA I ANIMACIJA
              </div>
              <h3 className="serif" style={{ fontSize: 26, margin: '0 0 8px' }}>
                Vidi svaki detalj pre poručivanja
              </h3>
              <p className="shop-sub" style={{ fontSize: 13.5 }}>
                Pregledaj maketu iz 5 različitih uglova i pusti 360° animaciju gradnje, uz polje za napomenu našem
                timu.
              </p>
            </div>

            <div className="compare-card">
              <img src="/renders/hero-beograd.png" alt="Ručna izrada u Srbiji" className="compare-img" />
              <div className="mono" style={{ fontSize: 11, color: 'var(--shop-terracotta)', marginBottom: 6 }}>
                03 · RUČNA IZRADA U SRBIJI
              </div>
              <h3 className="serif" style={{ fontSize: 26, margin: '0 0 8px' }}>
                Gotov ram na tvojoj adresi
              </h3>
              <p className="shop-sub" style={{ fontSize: 13.5 }}>
                Mat bela maketa iz jednog komada, svetloplavi papir za reke i crni ram spreman za zid ili sto.
              </p>
            </div>
          </div>

          <div className="spec-table-grid" style={{ marginTop: 32 }}>
            <div className="spec-box">
              <div className="mono" style={{ fontSize: 11, color: 'var(--shop-terracotta)', marginBottom: 8 }}>
                DOSTUPNI FORMATI
              </div>
              <h3 className="serif" style={{ fontSize: 28, margin: '0 0 18px' }}>
                Manji ili veći format
              </h3>
              {SHOP_SIZES.map((s) => (
                <div className="spec-row" key={s.mm}>
                  <div>
                    <strong>
                      {s.code} · {s.label}
                    </strong>
                    <div style={{ fontSize: 12, color: 'var(--shop-muted)', marginTop: 2 }}>{s.tileNote}</div>
                  </div>
                  <div className="spec-row-price">
                    <div className="mono" style={{ fontWeight: 600 }}>
                      {formatRsd(s.baseRsd)}
                    </div>
                    <div style={{ fontSize: 11.5, color: 'var(--shop-muted)' }}>{s.leadDays}</div>
                  </div>
                </div>
              ))}
            </div>

            <div className="spec-box" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
              <div>
                <img
                  src="/renders/compare-04mm.png"
                  alt="Mat bela maketa u crnom ramu"
                  style={{ width: '100%', maxHeight: 200, objectFit: 'cover', display: 'block', border: '1px solid var(--shop-line)', marginBottom: 14 }}
                />
                <p style={{ fontSize: 14, lineHeight: 1.6, color: 'var(--shop-ink-soft)', margin: '0 0 16px' }}>
                  Mat bela maketa, crni ram i svetloplava papirna podloga za reke — sve je već uključeno u cenu, bez
                  dodatnih troškova.
                </p>
              </div>
              <div>
                <button className="sbtn sbtn-primary shop-mobile-full" onClick={() => onNavigate('/konfigurator')}>
                  <Sparkles size={14} />
                  Otvori konfigurator
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Newsletter Signup Band */}
      <NewsletterSignup variant="section" source="homepage" />

      {/* 6. FAQ Accordion */}
      <section className="shop-section" id="faq" style={{ borderBottom: 'none' }}>
        <div className="shop-container">
          <div className="shop-section-head">
            <div>
              <div className="shop-kicker">PITANJA & ODGOVORI</div>
              <h2 className="shop-h2">Sve što kupci pitaju pre poručivanja</h2>
            </div>
          </div>

          <div className="faq-list">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div className="faq-item" key={item.q}>
                  <button className="faq-q" onClick={() => setOpenFaq(isOpen ? -1 : idx)}>
                    <span>{item.q}</span>
                    <ChevronDown
                      size={18}
                      style={{
                        flexShrink: 0,
                        transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                        transition: 'transform 0.2s ease',
                      }}
                    />
                  </button>
                  {isOpen && <div className="faq-a">{item.a}</div>}
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
