import React, { useState } from 'react';
import { ArrowRight, ChevronDown, Sparkles } from 'lucide-react';
import { CURATED_LOCATIONS, FAQ_ITEMS, SHOP_SIZES, formatRsd } from '../engine/shopConfig.js';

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
                <span>DOMAĆI BREND · BEOGRADSKA RADIONICA</span>
              </div>
              <h1 className="shop-hero-h1">
                Grad koji nosiš u sebi, <em>izvajan u milimetar.</em>
              </h1>
              <p className="shop-hero-lead">
                Izaberi bilo koju tačku na planeti — od tvog kvarta u Beogradu do ulica Pariza i Rima. Generišemo 3
                studijska rendera tvoje lokacije, ručno proveravamo svaki krov i most pre 3D štampe, i šaljemo
                uramljen reljef pravo na tvoju adresu.
              </p>

              <div className="shop-hero-cta">
                <button className="sbtn sbtn-primary" onClick={() => onNavigate('/konfigurator')}>
                  Napravi svoj reljef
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
                  <div className="shop-spec-val">Mat Beli PLA</div>
                  <div className="shop-spec-label">Jednobojni reljef + crni ram</div>
                </div>
                <div>
                  <div className="shop-spec-val">18 / 24 cm</div>
                  <div className="shop-spec-label">Dva formata iz jednog komada</div>
                </div>
                <div>
                  <div className="shop-spec-val">od {formatRsd(SHOP_SIZES[0].baseRsd)}</div>
                  <div className="shop-spec-label">Ručno uramljeno u Srbiji</div>
                </div>
              </div>
            </div>

            <div className="shop-hero-frame">
              <img
                src="/renders/hero-beograd.png"
                alt="RELJEF 3D reljefna mapa Beograda i Kalemegdana na stolu"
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
              <div className="shop-strip-title">Domaća izrada u Beogradu</div>
              <div className="shop-strip-desc">
                Projektovanje, precizna mat PLA štampa i ručno uramljivanje bez posrednika.
              </div>
            </div>
            <div className="shop-strip-item">
              <div className="shop-strip-title">3 studijska pregleda pre kupovine</div>
              <div className="shop-strip-desc">
                Vidiš tačan render iz tri ugla i možeš napisati napomenu našem timu pre štampe.
              </div>
            </div>
            <div className="shop-strip-item">
              <div className="shop-strip-title">Reka od papira, ne od plastike</div>
              <div className="shop-strip-desc">
                Korito glatko spušteno do plavog galerijskog papira ispod reljefa — bez grubih slojeva.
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
                  <div className="curated-meta">
                    {loc.lat.toFixed(4)}° N · {loc.lon.toFixed(4)}° E · {loc.sizeMeters} × {loc.sizeMeters} M
                  </div>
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

      {/* 4. Standard Production Philosophy */}
      <section className="shop-section" id="detalji">
        <div className="shop-container">
          <div className="shop-section-head">
            <div>
              <div className="shop-kicker">JEDNOSTAVNA I ČISTA ESTETIKA</div>
              <h2 className="shop-h2">Izaberi lokaciju i format — ostalo je naš standard</h2>
            </div>
            <p className="shop-sub">
              Svaki model izrađujemo u bezvremenskoj mat beloj PLA nijansi sa spuštenim plavim koritom reke i crnim
              galerijskim ramom, bez nepotrebnih komplikacija.
            </p>
          </div>

          <div className="compare-grid">
            <div className="compare-card">
              <img src="/renders/beograd-hram.png" alt="Mat beli PLA 3D reljef u crnom ramu" className="compare-img" />
              <div className="mono" style={{ fontSize: 11, color: 'var(--shop-terracotta)', marginBottom: 6 }}>
                MAT BELI PLA · CRNI RAM
              </div>
              <h3 className="serif" style={{ fontSize: 26, margin: '0 0 8px' }}>
                Minimalistički reljef sa plavim koritom
              </h3>
              <p className="shop-sub" style={{ fontSize: 13.5 }}>
                Jednobojni mat beli PLA naglašava svetlost i senke svake ulice, dok spušteno korito reke otkriva
                svetloplavi galerijski papir u dnu rama.
              </p>
              <ul className="compare-list">
                <li>• Jednobojni mat beli PLA bez plastičnog sjaja</li>
                <li>• Prava spuštena reka sa plavim papirom u dnu rama</li>
                <li>• Crni galerijski ram uključen u cenu</li>
              </ul>
            </div>

            <div className="compare-card">
              <img src="/renders/pariz-ajfel.png" alt="3 studijska pregleda pre štampe" className="compare-img" />
              <div className="mono" style={{ fontSize: 11, color: 'var(--shop-terracotta)', marginBottom: 6 }}>
                3 STUDIJSKA PREGLEDA PRE ŠTAMPE
              </div>
              <h3 className="serif" style={{ fontSize: 26, margin: '0 0 8px' }}>
                Vidiš model pre nego što krene izrada
              </h3>
              <p className="shop-sub" style={{ fontSize: 13.5 }}>
                Odaberi bilo koje mesto na svetu i odmah generiši 3 studijska rendera iz ključnih uglova pre nego što
                dodaš reljef u korpu.
              </p>
              <ul className="compare-list">
                <li>• Izbor bilo koje adrese, kvarta ili grada na svetu</li>
                <li>• Automatska priprema proporcija za izabrani format</li>
                <li>• Besplatno podešavanje napomenom našem timu</li>
              </ul>
            </div>

            <div className="compare-card">
              <img
                src="/renders/hero-beograd.png"
                alt="Štampa iz jednog komada u Beogradu"
                className="compare-img"
              />
              <div className="mono" style={{ fontSize: 11, color: 'var(--shop-terracotta)', marginBottom: 6 }}>
                ŠTAMPA IZ 1 KOMADA · BEOGRAD
              </div>
              <h3 className="serif" style={{ fontSize: 26, margin: '0 0 8px' }}>
                Ručna provera svakog modela
              </h3>
              <p className="shop-sub" style={{ fontSize: 13.5 }}>
                Oba formata štampamo iz jednog komada na 0.4 mm dizni sa čistim arhitektonskim masama i pregledamo
                ručno u našoj beogradskoj radionici.
              </p>
              <ul className="compare-list">
                <li>• Bez šavova i lepljenja više pločica</li>
                <li>• Precizna 0.4 mm izrada za oštre i čiste oblike</li>
                <li>• Brza i sigurna isporuka širom Srbije</li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Standardized Sizes & 0.4 mm Print Reality */}
      <section className="shop-section">
        <div className="shop-container">
          <div className="shop-section-head">
            <div>
              <div className="shop-kicker">TEHNIČKA SPECIFIKACIJA · STANDARDIZOVANI FORMATI</div>
              <h2 className="shop-h2">Dva formata iz jednog komada</h2>
            </div>
          </div>

          <div className="spec-table-grid">
            <div className="spec-box">
              <div className="mono" style={{ fontSize: 11, color: 'var(--shop-terracotta)', marginBottom: 8 }}>
                DIMENZIJE MODELA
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
                  <div style={{ textAlign: 'right' }}>
                    <div className="mono" style={{ fontWeight: 600 }}>
                      {formatRsd(s.baseRsd)}
                    </div>
                    <div style={{ fontSize: 11.5, color: 'var(--shop-muted)' }}>{s.leadDays}</div>
                  </div>
                </div>
              ))}
            </div>

            <div className="spec-box">
              <div className="mono" style={{ fontSize: 11, color: 'var(--shop-terracotta)', marginBottom: 8 }}>
                1:1 REALNOST ŠTAMPE · 0.4 MM MAT PLA
              </div>
              <h3 className="serif" style={{ fontSize: 28, margin: '0 0 12px' }}>
                Render pokazuje tačno ono što štampač fizički izrađuje
              </h3>
              <p style={{ fontSize: 13.5, lineHeight: 1.55, color: 'var(--shop-ink-soft)', margin: '0 0 16px' }}>
                Ne crtamo lažne mikro-prozore koji bi se na plastici istopili — svi modeli se izrađuju sa{' '}
                <strong>0.4 mm</strong> diznom u mat belom PLA filamentu, pa render unapred pokazuje čistu
                minimalističku formu, crni ram i svetloplavu podlogu za reke.
              </p>

              <div style={{ border: '1px solid var(--shop-line)', background: 'var(--shop-bg)', marginBottom: 16 }}>
                <img
                  src="/renders/compare-04mm.png"
                  alt="0.4 mm mat beli PLA — čiste arhitektonske mase bez lažnih detalja"
                  style={{ width: '100%', maxHeight: 240, objectFit: 'cover', display: 'block' }}
                />
                <div style={{ padding: '12px 14px' }}>
                  <div className="mono" style={{ fontSize: 11, fontWeight: 600 }}>
                    STANDARD · 0.4 MM MAT BELI PLA (Uključeno)
                  </div>
                  <div style={{ fontSize: 12.5, color: 'var(--shop-ink-soft)', marginTop: 4 }}>
                    Čiste glatke fasade, crni ram i plava papirna podloga za reke — identično pregledu.
                  </div>
                </div>
              </div>

              <div>
                <button className="sbtn sbtn-primary" onClick={() => onNavigate('/konfigurator')}>
                  <Sparkles size={14} />
                  Otvori konfigurator i generiši 3 pregleda
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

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
